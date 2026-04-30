import express from 'express';
import { createSuperAdmin } from '../controllers/setup.controller.js';
import { seedAppProducts } from '../../superadmin/controllers/appProduct.controller.js';
import { seedManagementPlans } from '../controllers/seedPlans.controller.js';

const setupRoutes = express.Router();

/**
 * @swagger
 * /api/setup/create-superadmin:
 *   post:
 *     summary: Create initial superadmin (Temporary endpoint - remove after setup)
 *     tags: [Setup]
 *     description: |
 *       This is a temporary endpoint for initial setup.
 *       Requires ADMIN_EMAIL and ADMIN_PASSWORD to be set in environment variables.
 *       Should be removed after the first superadmin is created.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 description: Must match ADMIN_EMAIL from environment
 *               password:
 *                 type: string
 *                 description: Must match ADMIN_PASSWORD from environment
 *     responses:
 *       201:
 *         description: Superadmin created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     _id:
 *                       type: string
 *                     name:
 *                       type: string
 *                     email:
 *                       type: string
 *                     role:
 *                       type: string
 *                     status:
 *                       type: string
 *       400:
 *         description: Superadmin already exists
 *       401:
 *         description: Invalid admin credentials
 *       500:
 *         description: Server error or admin credentials not configured
 */
setupRoutes.post('/create-superadmin', createSuperAdmin);
setupRoutes.post('/seed-app-products', seedAppProducts);
setupRoutes.post('/seed-management-plans', seedManagementPlans);

export default setupRoutes;
