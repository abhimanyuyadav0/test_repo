import File from '../models/file.model.js';
import { User } from '../../../shared/models/index.js';
import { getFileTypeCategory } from '../../../shared/utils/fileUpload.js';
import { deleteFromCloudinary } from '../../../shared/config/cloudinary.js';

/**
 * Upload single file
 */
export const uploadFile = async (req, res) => {
  try {
    // Check if user is authenticated
    if (!req.user || !req.user.userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    // Check for multer errors
    if (req.fileValidationError) {
      return res.status(400).json({
        success: false,
        message: req.fileValidationError,
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded. Please ensure the file field is named "file" and the request uses multipart/form-data.',
      });
    }

    const user = await User.findById(req.user.userId);
    const fileType = getFileTypeCategory(req.file.mimetype);
    
    // CloudinaryStorage response structure:
    // - req.file.path = secure_url (full Cloudinary URL)
    // - req.file.filename = public_id (may or may not include folder)
    // - req.file.originalname = original filename
    // - req.file.size = file size in bytes
    // - req.file.mimetype = MIME type
    const cloudinaryUrl = req.file.path || req.file.secure_url || req.file.url;
    const cloudinaryPublicId = req.file.filename || req.file.public_id;
    const fileSize = req.file.size || req.file.bytes || 0;
    
    // Construct full public_id with folder path for deletion
    // If public_id already includes folder (has slashes), use it as-is
    // Otherwise, construct it: master-files/{userId}/{fileType}/{public_id}
    const fullPublicId = cloudinaryPublicId.includes('/') 
      ? cloudinaryPublicId 
      : `master-files/${req.user.userId}/${fileType}/${cloudinaryPublicId}`;

    const fileDoc = await File.create({
      originalName: req.file.originalname,
      filename: cloudinaryPublicId, // Store Cloudinary public_id (without folder)
      mimetype: req.file.mimetype,
      size: fileSize,
      path: fullPublicId, // Store full public_id with folder for deletion
      url: cloudinaryUrl, // Store Cloudinary secure URL
      fileType: fileType,
      userId: req.user.userId,
      company: user.company,
    });

    res.status(201).json({
      success: true,
      message: 'File uploaded successfully',
      data: {
        id: fileDoc._id,
        originalName: fileDoc.originalName,
        filename: fileDoc.filename,
        mimetype: fileDoc.mimetype,
        size: fileDoc.size,
        url: fileDoc.url,
        fileType: fileDoc.fileType,
        uploadedAt: fileDoc.uploadedAt,
      },
    });
  } catch (error) {
    console.error('File upload error:', error.message);
    res.status(500).json({
      success: false,
      message: process.env.NODE_ENV === 'production' ? 'Error uploading file' : error.message,
      error: process.env.NODE_ENV === 'production' ? undefined : error.message,
    });
  }
};

/**
 * Upload multiple files
 */
export const uploadMultipleFiles = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No files uploaded',
      });
    }

    const user = await User.findById(req.user.userId);
    const uploadedFiles = [];

    for (const file of req.files) {
      const fileType = getFileTypeCategory(file.mimetype);
      
      // Cloudinary response structure
      const cloudinaryUrl = file.path || file.secure_url || file.url;
      const cloudinaryPublicId = file.filename || file.public_id;
      const fileSize = file.size || file.bytes || 0;
      
      // Construct full public_id with folder path for deletion
      const fullPublicId = cloudinaryPublicId.includes('/') 
        ? cloudinaryPublicId 
        : `master-files/${req.user.userId}/${fileType}/${cloudinaryPublicId}`;

      const fileDoc = await File.create({
        originalName: file.originalname,
        filename: cloudinaryPublicId, // Store Cloudinary public_id
        mimetype: file.mimetype,
        size: fileSize,
        path: fullPublicId, // Store full public_id with folder for deletion
        url: cloudinaryUrl, // Store Cloudinary secure URL
        fileType: fileType,
        userId: req.user.userId,
        company: user.company,
      });

      uploadedFiles.push({
        id: fileDoc._id,
        originalName: fileDoc.originalName,
        filename: fileDoc.filename,
        mimetype: fileDoc.mimetype,
        size: fileDoc.size,
        url: fileDoc.url,
        fileType: fileDoc.fileType,
        uploadedAt: fileDoc.uploadedAt,
      });
    }

    res.status(201).json({
      success: true,
      message: `${uploadedFiles.length} files uploaded successfully`,
      data: uploadedFiles,
    });
  } catch (error) {
    console.error('Multiple files upload error:', error);
    res.status(500).json({
      success: false,
      message: 'Error uploading files',
      error: error.message,
    });
  }
};

/**
 * Get user's files with pagination and filtering
 */
export const getUserFiles = async (req, res) => {
  try {
    // Check if user is authenticated
    if (!req.user || !req.user.userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { fileType, folder, page = 1, limit = 10, search } = req.query;
    const query = { userId: req.user.userId };

    if (fileType) query.fileType = fileType;
    if (folder) query.folder = folder;

    if (search) {
      query.$or = [
        { originalName: { $regex: search, $options: 'i' } },
        { tags: { $in: [new RegExp(search, 'i')] } },
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [files, total] = await Promise.all([
      File.find(query)
        .sort({ uploadedAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      File.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        files,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error('Get user files error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching files',
      error: error.message,
    });
  }
};

/**
 * Get user's audio files only
 */
export const getAudioFiles = async (req, res) => {
  try {
    // Check if user is authenticated
    if (!req.user || !req.user.userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { page = 1, limit = 100, search } = req.query;
    
    // Build query - must be audio files (by fileType OR mimetype)
    const query = { 
      userId: req.user.userId,
      $or: [
        { fileType: 'audio' },
        { mimetype: { $regex: /^audio\//i } }
      ]
    };

    // Add search if provided
    if (search) {
      query.$and = [
        {
          $or: [
            { originalName: { $regex: search, $options: 'i' } },
            { tags: { $in: [new RegExp(search, 'i')] } },
          ],
        },
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [files, total] = await Promise.all([
      File.find(query)
        .sort({ uploadedAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      File.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        files,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error('Get audio files error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching audio files',
      error: error.message,
    });
  }
};

/**
 * Get file by ID
 */
export const getFileById = async (req, res) => {
  try {
    const { id } = req.params;

    const file = await File.findOne({ _id: id, userId: req.user.userId });

    if (!file) {
      return res.status(404).json({
        success: false,
        message: 'File not found',
      });
    }

    res.json({
      success: true,
      data: file,
    });
  } catch (error) {
    console.error('Get file by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching file',
      error: error.message,
    });
  }
};

/**
 * Delete file
 */
export const deleteFile = async (req, res) => {
  try {
    const { id } = req.params;

    const file = await File.findOne({ _id: id, userId: req.user.userId });

    if (!file) {
      return res.status(404).json({
        success: false,
        message: 'File not found',
      });
    }

    // Delete from Cloudinary
    try {
      // file.path contains the full public_id (with folder path)
      const publicId = file.path;
      await deleteFromCloudinary(publicId);
    } catch (cloudinaryError) {
      console.error('Error deleting from Cloudinary:', cloudinaryError);
      // Continue with database deletion even if Cloudinary deletion fails
    }

    // Delete from database
    await File.findByIdAndDelete(id);

    res.json({
      success: true,
      message: 'File deleted successfully',
    });
  } catch (error) {
    console.error('Delete file error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting file',
      error: error.message,
    });
  }
};

/**
 * Get file statistics
 */
export const getFileStats = async (req, res) => {
  try {
    const stats = await File.aggregate([
      { $match: { userId: req.user.userId } },
      {
        $group: {
          _id: '$fileType',
          count: { $sum: 1 },
          totalSize: { $sum: '$size' },
        },
      },
    ]);

    const totalFiles = await File.countDocuments({ userId: req.user.userId });
    const totalSizeResult = await File.aggregate([
      { $match: { userId: req.user.userId } },
      { $group: { _id: null, totalSize: { $sum: '$size' } } },
    ]);

    res.json({
      success: true,
      data: {
        stats,
        totalFiles,
        totalSize: totalSizeResult[0]?.totalSize || 0,
      },
    });
  } catch (error) {
    console.error('Get file stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching file statistics',
      error: error.message,
    });
  }
};

