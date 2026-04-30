import express from 'express';
import inventoryRoutes from './routes/inventory.routes.js';

const router = express.Router();
router.use('/', inventoryRoutes);

export default router;
