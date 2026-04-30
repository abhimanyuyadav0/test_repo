import express from 'express';
import { getApps, getEnums, submitInquiry, getInquiries } from '../controllers/common.controller.js';
import { authMiddleware } from '../../../shared/middleware/auth.js';
import { requireRole } from '../../../shared/middleware/auth.js';
import { ROLES } from '../../../constants/index.js';

const router = express.Router();

/**
 * @swagger
 * /api/common/enums:
 *   get:
 *     summary: Get enums for an app (no auth)
 *     tags: [Common]
 *     parameters:
 *       - in: query
 *         name: app
 *         required: true
 *         schema:
 *           type: string
 *           example: task-deck
 *     responses:
 *       200:
 *         description: Enums for the app
 */
router.get('/enums', getEnums);

/**
 * @swagger
 * /api/common/apps:
 *   get:
 *     summary: Get shared app list for App Switcher
 *     tags: [Common]
 *     responses:
 *       200:
 *         description: List of apps (name, path, description, icon, color, external, id, order)
 */
router.get('/apps', getApps);

/**
 * @swagger
 * /api/common/inquiries:
 *   post:
 *     summary: Submit contact/inquiry form (public)
 *     tags: [Common]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, subject, message]
 *             properties:
 *               name: { type: string }
 *               email: { type: string }
 *               subject: { type: string }
 *               message: { type: string }
 *               inquiryType: { type: string }
 *     responses:
 *       201:
 *         description: Inquiry submitted
 *       400:
 *         description: Validation error
 */
router.post('/inquiries', submitInquiry);

/**
 * @swagger
 * /api/common/inquiries:
 *   get:
 *     summary: List all inquiries (superadmin only)
 *     tags: [Common]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: List of inquiries
 */
router.get('/inquiries', authMiddleware, requireRole(ROLES.SUPERADMIN), getInquiries);

export default router;
