import express from 'express';
import {
  uploadFile,
  getFiles,
  getFileById,
  deleteFile,
  restoreFile,
  permanentDeleteFile,
  toggleStarFile,
} from '../controllers/file.controller.js';
import { authMiddleware } from '../../../shared/middleware/auth.js';
import { upload, handleMulterError } from '../utils/upload.js';

const router = express.Router();
router.use(authMiddleware);

router.post(
  '/upload',
  (req, res, next) => {
    upload.single('file')(req, res, (err) => {
      if (err) return handleMulterError(err, req, res, next);
      next();
    });
  },
  uploadFile
);

router.get('/', getFiles);
router.get('/:id', getFileById);
router.patch('/:id/star', toggleStarFile);
router.post('/:id/restore', restoreFile);
router.delete('/:id/permanent', permanentDeleteFile);
router.delete('/:id', deleteFile);

export default router;
