import express from 'express';
import themeRoutes from './routes/theme.routes.js';

const router = express.Router();

// Widget (themes) service routes
router.use('/themes', themeRoutes);

export default router;
