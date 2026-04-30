import crypto from 'crypto';
import CloudDockFile from '../models/cloudDockFile.model.js';
import ShareLink from '../models/shareLink.model.js';
import ShareToUser from '../models/shareToUser.model.js';
import { User } from '../../../shared/models/index.js';

function generateToken() {
  return crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '').slice(0, 8);
}

/**
 * Get file share settings (people with access, general access)
 */
export const getFileShareSettings = async (req, res) => {
  try {
    const { fileId } = req.params;

    const file = await CloudDockFile.findOne({
      _id: fileId,
      userId: req.user.userId,
    }).lean();

    if (!file) {
      return res.status(404).json({ success: false, message: 'File not found' });
    }

    const owner = await User.findById(file.userId).select('name email').lean();
    const shareLink = await ShareLink.findOne({ fileId }).lean();
    const shareToUsers = await ShareToUser.find({ fileId })
      .populate('sharedWithUserId', 'name email')
      .lean();

    res.json({
      success: true,
      data: {
        file: { id: file._id, originalName: file.originalName },
        owner: owner ? { id: owner._id, name: owner.name, email: owner.email } : null,
        peopleWithAccess: shareToUsers.map((s) => ({
          id: s._id,
          userId: s.sharedWithUserId?._id,
          name: s.sharedWithUserId?.name,
          email: s.sharedWithUserId?.email,
          permission: s.permission,
        })),
        generalAccess: shareLink?.linkAccess ?? 'restricted',
        shareToken: shareLink?.token ?? null,
        shareUrl: shareLink?.token ? `${req.protocol}://${req.get('host')}/api/cloud-dock/shared/${shareLink.token}` : null,
        linkPermission: shareLink?.permission ?? 'view',
      },
    });
  } catch (error) {
    console.error('Cloud-dock getFileShareSettings error:', error);
    res.status(500).json({ success: false, message: 'Failed to get share settings' });
  }
};

/**
 * Update general access (restricted | anyone_with_link)
 */
export const updateShareLink = async (req, res) => {
  try {
    const { fileId } = req.params;
    const { linkAccess = 'restricted', permission = 'view' } = req.body;

    const file = await CloudDockFile.findOne({
      _id: fileId,
      userId: req.user.userId,
    });

    if (!file) {
      return res.status(404).json({ success: false, message: 'File not found' });
    }

    let shareLink = await ShareLink.findOne({ fileId });

    if (!shareLink) {
      shareLink = await ShareLink.create({
        fileId: file._id,
        linkAccess: 'restricted',
      });
    }

    if (linkAccess === 'anyone_with_link') {
      if (!shareLink.token) {
        shareLink.token = generateToken();
      }
      shareLink.linkAccess = 'anyone_with_link';
      shareLink.permission = permission || shareLink.permission;
    } else {
      shareLink.linkAccess = 'restricted';
      // Keep token but getByToken will reject when restricted
    }

    await shareLink.save();

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const shareUrl = shareLink.token
      ? `${baseUrl}/api/cloud-dock/shared/${shareLink.token}`
      : null;

    res.json({
      success: true,
      data: {
        generalAccess: shareLink.linkAccess,
        shareToken: shareLink.token ?? null,
        shareUrl,
        linkPermission: shareLink.permission,
      },
    });
  } catch (error) {
    console.error('Cloud-dock updateShareLink error:', error);
    res.status(500).json({ success: false, message: 'Failed to update share settings' });
  }
};

/**
 * Remove person's access
 */
export const removeShareAccess = async (req, res) => {
  try {
    const { fileId, shareId } = req.params;

    const file = await CloudDockFile.findOne({
      _id: fileId,
      userId: req.user.userId,
    });
    if (!file) {
      return res.status(404).json({ success: false, message: 'File not found' });
    }

    await ShareToUser.findOneAndDelete({
      _id: shareId,
      fileId: file._id,
    });

    res.json({ success: true, message: 'Access removed' });
  } catch (error) {
    console.error('Cloud-dock removeShareAccess error:', error);
    res.status(500).json({ success: false, message: 'Failed to remove access' });
  }
};

/**
 * Update permission for a shared user
 */
export const updateSharePermission = async (req, res) => {
  try {
    const { fileId, shareId } = req.params;
    const { permission } = req.body;

    const file = await CloudDockFile.findOne({
      _id: fileId,
      userId: req.user.userId,
    });
    if (!file) {
      return res.status(404).json({ success: false, message: 'File not found' });
    }

    const share = await ShareToUser.findOneAndUpdate(
      { _id: shareId, fileId: file._id },
      { permission: permission || 'view' },
      { new: true }
    );

    if (!share) {
      return res.status(404).json({ success: false, message: 'Share not found' });
    }

    res.json({ success: true, data: { permission: share.permission } });
  } catch (error) {
    console.error('Cloud-dock updateSharePermission error:', error);
    res.status(500).json({ success: false, message: 'Failed to update permission' });
  }
};

/**
 * Create share link (legacy - for backwards compatibility, now uses updateShareLink)
 */
export const createShareLink = async (req, res) => {
  try {
    const { fileId, permission = 'view', expiresInDays } = req.body;

    if (!fileId) {
      return res.status(400).json({
        success: false,
        message: 'fileId is required',
      });
    }

    const file = await CloudDockFile.findOne({
      _id: fileId,
      userId: req.user.userId,
    });

    if (!file) {
      return res.status(404).json({
        success: false,
        message: 'File not found',
      });
    }

    let shareLink = await ShareLink.findOne({ fileId });
    if (!shareLink) {
      shareLink = await ShareLink.create({
        fileId: file._id,
        linkAccess: 'anyone_with_link',
        token: generateToken(),
        permission,
        expiresAt: expiresInDays
          ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)
          : null,
      });
    } else {
      shareLink.linkAccess = 'anyone_with_link';
      shareLink.token = shareLink.token || generateToken();
      shareLink.permission = permission;
      await shareLink.save();
    }

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const shareUrl = `${baseUrl}/api/cloud-dock/shared/${shareLink.token}`;

    res.status(201).json({
      success: true,
      message: 'Share link created',
      data: {
        id: shareLink._id,
        token: shareLink.token,
        shareUrl,
        permission: shareLink.permission,
        expiresAt: shareLink.expiresAt,
      },
    });
  } catch (error) {
    console.error('Cloud-dock createShare error:', error);
    res.status(500).json({ success: false, message: 'Failed to create share' });
  }
};

/**
 * Share file with user by email
 */
export const shareWithUser = async (req, res) => {
  try {
    const { fileId, sharedWithEmail, permission = 'view' } = req.body;

    if (!fileId || !sharedWithEmail) {
      return res.status(400).json({
        success: false,
        message: 'fileId and sharedWithEmail are required',
      });
    }

    const file = await CloudDockFile.findOne({
      _id: fileId,
      userId: req.user.userId,
    });
    if (!file) {
      return res.status(404).json({ success: false, message: 'File not found' });
    }

    const targetUser = await User.findOne({ email: sharedWithEmail.toLowerCase().trim() }).select('_id');
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (targetUser._id.toString() === req.user.userId) {
      return res.status(400).json({ success: false, message: 'Cannot share with yourself' });
    }

    const existing = await ShareToUser.findOne({
      fileId,
      sharedWithUserId: targetUser._id,
    });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Already shared with this user' });
    }

    await ShareToUser.create({
      fileId: file._id,
      sharedByUserId: req.user.userId,
      sharedWithUserId: targetUser._id,
      permission: permission || 'view',
    });

    res.status(201).json({
      success: true,
      message: 'File shared successfully',
    });
  } catch (error) {
    console.error('Cloud-dock shareWithUser error:', error);
    res.status(500).json({ success: false, message: 'Share failed' });
  }
};

/**
 * Get files shared with me
 */
export const getSharedWithMe = async (req, res) => {
  try {
    const shares = await ShareToUser.find({ sharedWithUserId: req.user.userId })
      .populate('fileId')
      .populate('sharedByUserId', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    const files = shares
      .filter((s) => s.fileId && !s.fileId.deletedAt)
      .map((s) => ({
        id: s.fileId._id,
        originalName: s.fileId.originalName,
        mimetype: s.fileId.mimetype,
        size: s.fileId.size,
        url: s.fileId.url,
        fileType: s.fileId.fileType,
        folderId: s.fileId.folderId,
        starred: !!s.fileId.starred,
        uploadedAt: s.fileId.uploadedAt,
        sharedBy: s.sharedByUserId
          ? { id: s.sharedByUserId._id, name: s.sharedByUserId.name, email: s.sharedByUserId.email }
          : null,
      }));

    res.json({
      success: true,
      data: { files },
    });
  } catch (error) {
    console.error('Cloud-dock getSharedWithMe error:', error);
    res.status(500).json({ success: false, message: 'Failed to get shared files' });
  }
};

/**
 * Get file by share token (public - no auth)
 */
export const getByToken = async (req, res) => {
  try {
    const { token } = req.params;

    const share = await ShareLink.findOne({ token }).populate('fileId');
    if (!share || !share.fileId) {
      return res.status(404).json({
        success: false,
        message: 'Link expired or invalid',
      });
    }

    if (share.linkAccess && share.linkAccess === 'restricted') {
      return res.status(403).json({
        success: false,
        message: 'This link is restricted. Only people with access can open it.',
      });
    }

    if (share.expiresAt && new Date(share.expiresAt) < new Date()) {
      return res.status(410).json({
        success: false,
        message: 'Link has expired',
      });
    }

    res.json({
      success: true,
      data: {
        file: {
          id: share.fileId._id,
          originalName: share.fileId.originalName,
          mimetype: share.fileId.mimetype,
          size: share.fileId.size,
          url: share.fileId.url,
          fileType: share.fileId.fileType,
        },
        permission: share.permission,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to get shared file' });
  }
};
