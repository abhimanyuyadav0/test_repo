import express from 'express';
import commonRoutes from './routes/common.routes.js';

const router = express.Router();

router.use('/common', commonRoutes);

export default router;
