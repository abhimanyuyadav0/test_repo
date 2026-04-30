import CloudDockFile from '../models/cloudDockFile.model.js';
import ShareToUser from '../models/shareToUser.model.js';
import { getFileTypeCategory } from '../../../shared/utils/fileUpload.js';
import { deleteFromCloudinary } from '../../../shared/config/cloudinary.js';

/**
 * Upload single file
 */
export const uploadFile = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded',
      });
    }

    const fileType = getFileTypeCategory(req.file.mimetype);
    const cloudinaryUrl = req.file.path || req.file.secure_url || req.file.url;
    const cloudinaryPublicId = req.file.filename || req.file.public_id;
    const fullPublicId = cloudinaryPublicId.includes('/')
      ? cloudinaryPublicId
      : `cloud-dock-files/${req.user.userId}/${fileType}/${cloudinaryPublicId}`;

    const folderId = req.body.folderId || null;

    const fileDoc = await CloudDockFile.create({
      originalName: req.file.originalname,
      filename: cloudinaryPublicId,
      mimetype: req.file.mimetype,
      size: req.file.size || req.file.bytes || 0,
      path: fullPublicId,
      url: cloudinaryUrl,
      fileType,
      userId: req.user.userId,
      folderId: folderId || undefined,
    });

    res.status(201).json({
      success: true,
      message: 'File uploaded',
      data: {
        id: fileDoc._id,
        originalName: fileDoc.originalName,
        filename: fileDoc.filename,
        mimetype: fileDoc.mimetype,
        size: fileDoc.size,
        url: fileDoc.url,
        fileType: fileDoc.fileType,
        folderId: fileDoc.folderId,
        starred: fileDoc.starred,
        uploadedAt: fileDoc.uploadedAt,
      },
    });
  } catch (error) {
    console.error('Cloud-dock upload error:', error);
    res.status(500).json({
      success: false,
      message: 'Upload failed',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get user's files
 * Query: folderId, view (recent|starred|trash), page, limit, search
 */
export const getFiles = async (req, res) => {
  try {
    const { folderId, view, page = 1, limit = 50, search } = req.query;
    const query = { userId: req.user.userId };

    if (view === 'trash') {
      query.deletedAt = { $ne: null };
    } else {
      query.$or = [{ deletedAt: null }, { deletedAt: { $exists: false } }];
      if (view === 'starred') query.starred = true;
      if (!view || view === 'my-drive' || view === 'all') {
        if (view !== 'all') {
          if (folderId === 'null' || folderId === '') query.folderId = null;
          else if (folderId) query.folderId = folderId;
        }
      }
    }

    if (search) {
      query.originalName = { $regex: search, $options: 'i' };
    }

    const sortOpt = view === 'recent' ? { uploadedAt: -1 } : view === 'trash' ? { deletedAt: -1 } : { uploadedAt: -1 };
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [files, total] = await Promise.all([
      CloudDockFile.find(query).sort(sortOpt).skip(skip).limit(parseInt(limit)).lean(),
      CloudDockFile.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        files: files.map((f) => ({
          id: f._id,
          originalName: f.originalName,
          mimetype: f.mimetype,
          size: f.size,
          url: f.url,
          fileType: f.fileType,
          folderId: f.folderId,
          starred: !!f.starred,
          deletedAt: f.deletedAt,
          uploadedAt: f.uploadedAt,
        })),
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error('Cloud-dock getFiles error:', error);
    res.status(500).json({ success: false, message: 'Failed to get files' });
  }
};

/**
 * Get file by ID (owner or shared with user)
 */
export const getFileById = async (req, res) => {
  try {
    let file = await CloudDockFile.findOne({
      _id: req.params.id,
      userId: req.user.userId,
    }).lean();

    if (!file) {
      const shared = await ShareToUser.findOne({
        fileId: req.params.id,
        sharedWithUserId: req.user.userId,
      }).lean();
      if (shared) {
        file = await CloudDockFile.findById(req.params.id).lean();
      }
    }

    if (!file) {
      return res.status(404).json({ success: false, message: 'File not found' });
    }

    res.json({
      success: true,
      data: {
        id: file._id,
        originalName: file.originalName,
        mimetype: file.mimetype,
        size: file.size,
        url: file.url,
        fileType: file.fileType,
        folderId: file.folderId,
        starred: !!file.starred,
        uploadedAt: file.uploadedAt,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to get file' });
  }
};

/**
 * Delete file (soft delete - moves to Trash)
 */
export const deleteFile = async (req, res) => {
  try {
    const file = await CloudDockFile.findOne({
      _id: req.params.id,
      userId: req.user.userId,
    });

    if (!file) {
      return res.status(404).json({ success: false, message: 'File not found' });
    }

    await CloudDockFile.findByIdAndUpdate(req.params.id, { deletedAt: new Date() });
    res.json({ success: true, message: 'File moved to Trash' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Delete failed' });
  }
};

/**
 * Restore file from Trash
 */
export const restoreFile = async (req, res) => {
  try {
    const file = await CloudDockFile.findOne({
      _id: req.params.id,
      userId: req.user.userId,
    });

    if (!file) {
      return res.status(404).json({ success: false, message: 'File not found' });
    }

    await CloudDockFile.findByIdAndUpdate(req.params.id, { deletedAt: null });
    res.json({ success: true, message: 'File restored' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Restore failed' });
  }
};

/**
 * Permanently delete file from Trash
 */
export const permanentDeleteFile = async (req, res) => {
  try {
    const file = await CloudDockFile.findOne({
      _id: req.params.id,
      userId: req.user.userId,
    });

    if (!file) {
      return res.status(404).json({ success: false, message: 'File not found' });
    }

    try {
      await deleteFromCloudinary(file.path);
    } catch (e) {
      console.error('Cloudinary delete error:', e);
    }

    await CloudDockFile.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'File permanently deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Delete failed' });
  }
};

/**
 * Toggle file starred
 */
export const toggleStarFile = async (req, res) => {
  try {
    const file = await CloudDockFile.findOne({
      _id: req.params.id,
      userId: req.user.userId,
    });

    if (!file) {
      return res.status(404).json({ success: false, message: 'File not found' });
    }

    const starred = !file.starred;
    await CloudDockFile.findByIdAndUpdate(req.params.id, { starred });
    res.json({ success: true, data: { starred } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Toggle star failed' });
  }
};
