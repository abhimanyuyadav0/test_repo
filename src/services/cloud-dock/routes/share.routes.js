import express from 'express';
import {
  createShareLink,
  getByToken,
  shareWithUser,
  getSharedWithMe,
  getFileShareSettings,
  updateShareLink,
  removeShareAccess,
  updateSharePermission,
} from '../controllers/share.controller.js';
import { authMiddleware } from '../../../shared/middleware/auth.js';

const router = express.Router();

// Auth required - must be before :token to avoid matching paths
router.get('/with-me', authMiddleware, getSharedWithMe);
router.post('/with-user', authMiddleware, shareWithUser);
router.get('/file/:fileId', authMiddleware, getFileShareSettings);
router.patch('/file/:fileId', authMiddleware, updateShareLink);
router.delete('/file/:fileId/access/:shareId', authMiddleware, removeShareAccess);
router.patch('/file/:fileId/access/:shareId', authMiddleware, updateSharePermission);
router.post('/', authMiddleware, createShareLink);

// Public - get file by share token (no auth)
router.get('/:token', getByToken);

export default router;
