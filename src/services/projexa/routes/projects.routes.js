import express from 'express';
import { authMiddleware } from '../../../shared/middleware/auth.js';
import {
  createProject,
  getPublicProjectById,
  listMyProjects,
  listPublicProjects,
} from '../controllers/projects.controller.js';

const router = express.Router();

// Public endpoints (no token required)
router.get('/', listPublicProjects);
// Authenticated: my projects
router.get('/mine', authMiddleware, listMyProjects);
router.get('/:id', getPublicProjectById);

// Protected endpoints (token required)
router.post('/', authMiddleware, createProject);

export default router;

