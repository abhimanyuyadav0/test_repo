import { v2 as cloudinary } from 'cloudinary';
import { CloudinaryStorage } from 'multer-storage-cloudinary';

// Helper function to determine file type category
function getFileTypeCategory(mimetype) {
  if (mimetype.startsWith('image/')) return 'image';
  if (mimetype.startsWith('video/')) return 'video';
  if (mimetype.startsWith('audio/')) return 'audio';
  if (
    mimetype.includes('pdf') ||
    mimetype.includes('word') ||
    mimetype.includes('excel') ||
    mimetype.includes('text') ||
    mimetype.includes('csv') ||
    mimetype.includes('powerpoint')
  ) {
    return 'document';
  }
  if (mimetype.includes('zip') || mimetype.includes('rar') || mimetype.includes('7z')) {
    return 'archive';
  }
  return 'other';
}

// Configure Cloudinary with explicit values
const cloudinaryConfig = {
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
};

cloudinary.config(cloudinaryConfig);

export { cloudinary };

/** Build params for Cloudinary - used by both master and cloud-dock */
function buildCloudinaryParams(req, file, folderPrefix = 'master-files') {
  if (!req.user || !req.user.userId) throw new Error('Authentication required');
  const hasCloudName = !!process.env.CLOUDINARY_CLOUD_NAME;
  const hasApiKey = !!process.env.CLOUDINARY_API_KEY;
  const hasApiSecret = !!process.env.CLOUDINARY_API_SECRET;
  if (!hasCloudName || !hasApiKey || !hasApiSecret) {
    throw new Error('Cloudinary credentials not configured');
  }
  const userId = req.user.userId.toString();
  const fileType = getFileTypeCategory(file.mimetype);
  const folder = `${folderPrefix}/${userId}/${fileType}`;
  const fileExtension = file.originalname.split('.').pop();
  const uniqueFilename = `${Date.now()}-${Math.round(Math.random() * 1e9)}${fileExtension ? '.' + fileExtension : ''}`;
  return {
    folder,
    public_id: uniqueFilename.replace(/\.[^/.]+$/, ''),
    resource_type: 'auto',
    transformation: fileType === 'image' ? [{ quality: 'auto' }, { fetch_format: 'auto' }] : [],
  };
}

// Create CloudinaryStorage with explicit config to ensure it uses the configured instance
export const cloudinaryStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: async (req, file) => {
    try {
      const params = buildCloudinaryParams(req, file, 'master-files');
      
      // Verify Cloudinary config is still available when params is called
      let currentConfig = cloudinary.config();
      
      // If config is missing, reconfigure using environment variables
      if (!currentConfig.cloud_name || !currentConfig.api_key || !currentConfig.api_secret) {
        // Reconfigure Cloudinary from environment variables
        cloudinary.config({
          cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
          api_key: process.env.CLOUDINARY_API_KEY,
          api_secret: process.env.CLOUDINARY_API_SECRET,
        });
        
        // Verify after reconfiguration
        currentConfig = cloudinary.config();
        
        if (!currentConfig.cloud_name || !currentConfig.api_key || !currentConfig.api_secret) {
          console.error('[CloudinaryStorage] Cloudinary configuration is missing');
          throw new Error('Cloudinary configuration is missing');
        }
      }
      
      return params;
    } catch (error) {
      console.error('[CloudinaryStorage] Error:', error.message);
      throw error;
    }
  },
});

/** Cloud-dock specific storage - uses cloud-dock-files/ prefix */
export const cloudDockCloudinaryStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: async (req, file) => {
    try {
      return buildCloudinaryParams(req, file, 'cloud-dock-files');
    } catch (error) {
      console.error('[CloudDockStorage] Error:', error.message);
      throw error;
    }
  },
});

// Helper function to delete file from Cloudinary
export const deleteFromCloudinary = async (publicId) => {
  try {
    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: 'auto',
    });
    return result;
  } catch (error) {
    console.error('Error deleting file from Cloudinary:', error);
    throw error;
  }
};

// Helper function to get Cloudinary URL from public_id
export const getCloudinaryUrl = (publicId, options = {}) => {
  return cloudinary.url(publicId, {
    secure: true,
    ...options,
  });
};

