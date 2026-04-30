import CloudDockFolder from '../models/cloudDockFolder.model.js';

/**
 * Create folder
 */
export const createFolder = async (req, res) => {
  try {
    const { name, parentId } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Folder name is required',
      });
    }

    const folder = await CloudDockFolder.create({
      name: name.trim(),
      parentId: parentId || null,
      userId: req.user.userId,
    });

    res.status(201).json({
      success: true,
      message: 'Folder created',
      data: {
        id: folder._id,
        name: folder.name,
        parentId: folder.parentId,
        createdAt: folder.createdAt,
      },
    });
  } catch (error) {
    console.error('Cloud-dock createFolder error:', error);
    res.status(500).json({ success: false, message: 'Failed to create folder' });
  }
};

/**
 * List folders
 * Query: parentId, view=trash for trash
 */
export const getFolders = async (req, res) => {
  try {
    const { parentId, view } = req.query;
    const query = { userId: req.user.userId };

    if (view === 'trash') {
      query.deletedAt = { $ne: null };
      if (parentId === 'null' || parentId === '') query.parentId = null;
      else if (parentId) query.parentId = parentId;
    } else {
      query.$or = [{ deletedAt: null }, { deletedAt: { $exists: false } }];
      if (parentId === 'null' || parentId === '') {
        query.parentId = null;
      } else if (parentId) {
        query.parentId = parentId;
      }
    }

    const folders = await CloudDockFolder.find(query)
      .sort({ name: 1 })
      .lean();

    res.json({
      success: true,
      data: folders.map((f) => ({
        id: f._id,
        name: f.name,
        parentId: f.parentId,
        deletedAt: f.deletedAt,
        createdAt: f.createdAt,
      })),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to get folders' });
  }
};

/**
 * Rename folder
 */
export const renameFolder = async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Folder name is required',
      });
    }

    const folder = await CloudDockFolder.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.userId },
      { name: name.trim() },
      { new: true }
    );

    if (!folder) {
      return res.status(404).json({ success: false, message: 'Folder not found' });
    }

    res.json({
      success: true,
      message: 'Folder renamed',
      data: {
        id: folder._id,
        name: folder.name,
        parentId: folder.parentId,
        createdAt: folder.createdAt,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Rename failed' });
  }
};

/**
 * Delete folder (soft delete - moves to Trash)
 */
export const deleteFolder = async (req, res) => {
  try {
    const folder = await CloudDockFolder.findOne({
      _id: req.params.id,
      userId: req.user.userId,
    });

    if (!folder) {
      return res.status(404).json({ success: false, message: 'Folder not found' });
    }

    await CloudDockFolder.findByIdAndUpdate(req.params.id, { deletedAt: new Date() });
    res.json({ success: true, message: 'Folder moved to Trash' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Delete failed' });
  }
};

/**
 * Restore folder from Trash
 */
export const restoreFolder = async (req, res) => {
  try {
    const folder = await CloudDockFolder.findOne({
      _id: req.params.id,
      userId: req.user.userId,
    });

    if (!folder) {
      return res.status(404).json({ success: false, message: 'Folder not found' });
    }

    await CloudDockFolder.findByIdAndUpdate(req.params.id, { deletedAt: null });
    res.json({ success: true, message: 'Folder restored' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Restore failed' });
  }
};
