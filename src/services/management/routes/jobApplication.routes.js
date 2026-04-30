import express from 'express';
import {
  getAllJobApplications,
  applyToJob,
  updateApplicationStatus,
  getApplicationById,
} from '../controllers/jobApplication.controller.js';
import { authMiddleware, requireRole } from '../../../shared/middleware/auth.js';
import { ROLES } from '../../../constants/index.js';

const router = express.Router();

/**
 * @swagger
 * /api/job-applications:
 *   get:
 *     summary: Get all job applications
 *     tags: [Job Applications]
 *     security:
 *       - bearerAuth: []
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
 *         name: jobId
 *         schema:
 *           type: string
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Job applications retrieved successfully
 */
router.get('/', authMiddleware, getAllJobApplications);

/**
 * @swagger
 * /api/job-applications/company:
 *   get:
 *     summary: Get job applications for company
 *     tags: [Job Applications]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Company job applications retrieved successfully
 */
router.get('/company', authMiddleware, getAllJobApplications);

/**
 * @swagger
 * /api/job-applications/:id:
 *   get:
 *     summary: Get job application by ID
 *     tags: [Job Applications]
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
 *         description: Application retrieved successfully
 */
router.get('/:id', authMiddleware, getApplicationById);

/**
 * @swagger
 * /api/job-applications:
 *   post:
 *     summary: Apply to a job
 *     tags: [Job Applications]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - jobId
 *             properties:
 *               jobId:
 *                 type: string
 *               resume:
 *                 type: string
 *               coverLetter:
 *                 type: string
 *     responses:
 *       201:
 *         description: Application submitted successfully
 */
router.post('/', authMiddleware, applyToJob);

/**
 * @swagger
 * /api/job-applications/:id/status:
 *   patch:
 *     summary: Update application status (company only)
 *     tags: [Job Applications]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [screening, interview, accepted, rejected]
 *               notes:
 *                 type: string
 *               interviewDate:
 *                 type: string
 *                 format: date-time
 *     responses:
 *       200:
 *         description: Application status updated successfully
 */
router.patch('/:id/status', authMiddleware, requireRole(ROLES.COMPANY, ROLES.SUPERADMIN), updateApplicationStatus);

export default router;
