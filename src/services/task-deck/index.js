import express from 'express';
import projectRoutes from './routes/project.routes.js';
import ticketRoutes from './routes/ticket.routes.js';

const router = express.Router();

router.use('/projects', projectRoutes);
router.use('/tickets', ticketRoutes);

export default router;
