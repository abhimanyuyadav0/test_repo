import express from 'express';
import {
  getAllProjects,
  getProjectById,
  createProject,
  updateProject,
  getProjectMembers,
  addProjectMember,
  removeProjectMember,
  getProjectFlow,
  getProjectBackendFlow,
  updateProjectBackendFlow,
} from '../controllers/project.controller.js';
import { authMiddleware } from '../../../shared/middleware/auth.js';

const router = express.Router();

router.get('/', authMiddleware, getAllProjects);
router.get('/:id/members', authMiddleware, getProjectMembers);
router.post('/:id/members', authMiddleware, addProjectMember);
router.delete('/:id/members/:userId', authMiddleware, removeProjectMember);
router.get('/:id/flow', authMiddleware, getProjectFlow);
router.get('/:id/backend-flow', authMiddleware, getProjectBackendFlow);
router.patch('/:id/backend-flow', authMiddleware, updateProjectBackendFlow);
router.get('/:id', authMiddleware, getProjectById);
router.post('/', authMiddleware, createProject);
router.patch('/:id', authMiddleware, updateProject);

export default router;
