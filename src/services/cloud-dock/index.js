import express from 'express';
import fileRoutes from './routes/file.routes.js';
import folderRoutes from './routes/folder.routes.js';
import shareRoutes from './routes/share.routes.js';

const router = express.Router();

router.use('/files', fileRoutes);
router.use('/folders', folderRoutes);
router.use('/shared', shareRoutes);

export default router;
