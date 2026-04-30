import express from 'express';
import {
  getAllJobs,
  getJobById,
  createJob,
  updateJob,
  deleteJob,
} from '../controllers/job.controller.js';
import { authMiddleware, optionalAuthMiddleware, requireRole } from '../../../shared/middleware/auth.js';
import { ROLES } from '../../../constants/index.js';

const router = express.Router();

/**
 * @swagger
 * /api/jobs:
 *   get:
 *     summary: Get all jobs
 *     tags: [Jobs]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *       - in: query
 *         name: company
 *         schema:
 *           type: string
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *       - in: query
 *         name: location
 *         schema:
 *           type: string
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of jobs
 */
router.get('/', getAllJobs);

/**
 * @swagger
 * /api/jobs/public:
 *   get:
 *     summary: Get public jobs (no authentication required)
 *     tags: [Jobs]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *       - in: query
 *         name: location
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of public jobs
 */
router.get('/public', optionalAuthMiddleware, getAllJobs);

/**
 * @swagger
 * /api/jobs/public/:id:
 *   get:
 *     summary: Get public job by ID (no authentication required)
 *     tags: [Jobs]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Job retrieved successfully
 */
router.get('/public/:id', optionalAuthMiddleware, getJobById);

/**
 * @swagger
 * /api/jobs/:id:
 *   get:
 *     summary: Get job by ID
 *     tags: [Jobs]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Job retrieved successfully
 */
router.get('/:id', optionalAuthMiddleware, getJobById);

/**
 * @swagger
 * /api/jobs:
 *   post:
 *     summary: Create new job (company only)
 *     tags: [Jobs]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - description
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               type:
 *                 type: string
 *               location:
 *                 type: string
 *               salary:
 *                 type: object
 *     responses:
 *       201:
 *         description: Job created successfully
 */
router.post('/', authMiddleware, requireRole(ROLES.COMPANY, ROLES.SUPERADMIN), createJob);

/**
 * @swagger
 * /api/jobs/:id:
 *   patch:
 *     summary: Update job (authenticated)
 *     tags: [Jobs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Job updated successfully
 */
router.patch('/:id', authMiddleware, updateJob);

/**
 * @swagger
 * /api/jobs/:id:
 *   delete:
 *     summary: Delete job (authenticated)
 *     tags: [Jobs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Job deleted successfully
 */
router.delete('/:id', authMiddleware, deleteJob);

export default router;
