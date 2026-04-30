import express from 'express';
import {
  createFolder,
  getFolders,
  renameFolder,
  deleteFolder,
  restoreFolder,
} from '../controllers/folder.controller.js';
import { authMiddleware } from '../../../shared/middleware/auth.js';

const router = express.Router();
router.use(authMiddleware);

router.post('/', createFolder);
router.get('/', getFolders);
router.patch('/:id', renameFolder);
router.post('/:id/restore', restoreFolder);
router.delete('/:id', deleteFolder);

export default router;
