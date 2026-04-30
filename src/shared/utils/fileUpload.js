import multer from 'multer';
import { cloudinaryStorage } from '../config/cloudinary.js';

// Helper function to determine file type category
export const getFileTypeCategory = (mimetype) => {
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
};

// Helper function to get file type with subfolder organization (kept for backward compatibility)
export const getFileType = (mimetype) => {
  if (mimetype.startsWith('image/')) {
    const format = mimetype.split('/')[1];
    return `images/${format}`;
  }
  if (mimetype.startsWith('video/')) {
    const format = mimetype.split('/')[1];
    return `videos/${format}`;
  }
  if (mimetype.startsWith('audio/')) {
    const format = mimetype.split('/')[1];
    return `audio/${format}`;
  }
  if (mimetype.includes('pdf')) return 'documents/pdf';
  if (mimetype.includes('word') || mimetype.includes('docx') || mimetype.includes('doc'))
    return 'documents/word';
  if (
    mimetype.includes('excel') ||
    mimetype.includes('xlsx') ||
    mimetype.includes('xls') ||
    mimetype.includes('csv')
  )
    return 'documents/excel';
  if (mimetype.includes('text') || mimetype.includes('txt') || mimetype.includes('rtf'))
    return 'documents/text';
  if (mimetype.includes('powerpoint') || mimetype.includes('pptx') || mimetype.includes('ppt'))
    return 'documents/powerpoint';
  if (mimetype.includes('zip')) return 'archives/zip';
  if (mimetype.includes('rar')) return 'archives/rar';
  if (mimetype.includes('7z')) return 'archives/7z';
  if (mimetype.includes('tar') || mimetype.includes('gz') || mimetype.includes('bz2'))
    return 'archives/tar';
  if (mimetype.includes('json') || mimetype.includes('xml') || mimetype.includes('html'))
    return 'documents/code';
  return 'other';
};

// Use Cloudinary storage instead of disk storage
const storage = cloudinaryStorage;

// Allowed MIME types
const allowedMimes = [
  // Documents
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'text/csv',
  'text/rtf',
  'text/html',
  'text/xml',
  'application/json',
  // Images
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  'image/bmp',
  'image/tiff',
  // Videos
  'video/mp4',
  'video/avi',
  'video/mov',
  'video/wmv',
  'video/flv',
  'video/webm',
  'video/mkv',
  // Audio
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
  'audio/mp4',
  'audio/aac',
  'audio/flac',
  // Archives
  'application/zip',
  'application/x-rar-compressed',
  'application/x-7z-compressed',
  'application/x-tar',
  'application/gzip',
  'application/x-bzip2',
];

// Configure multer
export const upload = multer({
  storage: storage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
  fileFilter: function (req, file, cb) {
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      // Store error in request for later handling
      req.fileValidationError = `Invalid file type: ${file.mimetype}. Allowed types include: images (jpeg, png, gif, webp), documents (pdf, doc, xls, ppt), videos (mp4, avi, mov), audio (mp3, wav), and archives (zip, rar, 7z).`;
      cb(new Error(req.fileValidationError), false);
    }
  },
});

// Error handling middleware for multer
export const handleMulterError = (err, req, res, next) => {
  // Handle string errors (Cloudinary sometimes throws string errors)
  const errorMessage = typeof err === 'string' ? err : (err?.message || String(err) || 'File upload error');
  
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'File too large. Maximum size is 50MB',
      });
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({
        success: false,
        message: 'Too many files. Maximum is 10 files',
      });
    }
    return res.status(400).json({
      success: false,
      message: `Upload error: ${errorMessage}`,
    });
  }
  
  if (err) {
    // Check for Cloudinary-specific errors
    const errorStr = String(err).toLowerCase();
    if (errorStr.includes('api_key') || errorStr.includes('cloudinary') || errorStr.includes('authentication required') || errorStr.includes('credentials')) {
      return res.status(400).json({
        success: false,
        message: errorMessage.includes('api_key') 
          ? 'Cloudinary API key is missing. Please configure CLOUDINARY_API_KEY in your .env file'
          : errorMessage,
      });
    }
    
    return res.status(400).json({
      success: false,
      message: errorMessage,
    });
  }
  next();
};

