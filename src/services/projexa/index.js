import express from 'express';
import projectsRouter from './routes/projects.routes.js';

const router = express.Router();

router.use('/projects', projectsRouter);

export default router;

