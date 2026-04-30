import express from 'express';
import {
  getAllPlans,
  getPlanById,
  createPlan,
  updatePlan,
  deletePlan,
  getCurrentCompanySubscription,
  getCompanySubscription,
  assignCompanySubscription,
  getCompanyUsage,
} from '../controllers/subscription.controller.js';
import {
  getProducts,
  getProductByAppId,
  createProduct,
  updateProduct,
  deleteProduct,
} from '../../superadmin/controllers/appProduct.controller.js';
import { authMiddleware, requireRole, optionalAuthMiddleware } from '../../../shared/middleware/auth.js';
import { ROLES } from '../../../constants/index.js';

const router = express.Router();

router.get('/products', optionalAuthMiddleware, getProducts);
router.post('/products', authMiddleware, requireRole(ROLES.SUPERADMIN), createProduct);
router.patch('/products/:id', authMiddleware, requireRole(ROLES.SUPERADMIN), updateProduct);
router.get('/products/:appId', optionalAuthMiddleware, getProductByAppId);
router.delete('/products/:id', authMiddleware, requireRole(ROLES.SUPERADMIN), deleteProduct);

/**
 * @swagger
 * /api/subscriptions/plans:
 *   get:
 *     summary: Get all subscription plans
 *     tags: [Subscriptions]
 *     parameters:
 *       - in: query
 *         name: active
 *         schema:
 *           type: boolean
 *     responses:
 *       200:
 *         description: List of subscription plans
 */
router.get('/plans', optionalAuthMiddleware, getAllPlans);

/**
 * @swagger
 * /api/subscriptions/plans/:id:
 *   get:
 *     summary: Get subscription plan by ID
 *     tags: [Subscriptions]
 *     responses:
 *       200:
 *         description: Subscription plan retrieved successfully
 */
router.get('/plans/:id', optionalAuthMiddleware, getPlanById);

/**
 * @swagger
 * /api/subscriptions/plans:
 *   post:
 *     summary: Create new subscription plan (superadmin only)
 *     tags: [Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - price
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               price:
 *                 type: number
 *               billingCycle:
 *                 type: string
 *                 enum: [monthly, yearly]
 *               allowedModules:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       201:
 *         description: Plan created successfully
 */
router.post('/plans', authMiddleware, requireRole(ROLES.SUPERADMIN), createPlan);

/**
 * @swagger
 * /api/subscriptions/plans/:id:
 *   put:
 *     summary: Update subscription plan (superadmin only)
 *     tags: [Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Plan updated successfully
 */
router.put('/plans/:id', authMiddleware, requireRole(ROLES.SUPERADMIN), updatePlan);

/**
 * @swagger
 * /api/subscriptions/plans/:id:
 *   delete:
 *     summary: Delete subscription plan (superadmin only)
 *     tags: [Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Plan deleted successfully
 */
router.delete('/plans/:id', authMiddleware, requireRole(ROLES.SUPERADMIN), deletePlan);

/**
 * @swagger
 * /api/subscriptions/company:
 *   get:
 *     summary: Get current company's subscription
 *     tags: [Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Subscription retrieved successfully
 */
router.get('/company', authMiddleware, getCurrentCompanySubscription);
router.get('/company/usage', authMiddleware, getCompanyUsage);

/**
 * @swagger
 * /api/subscriptions/company/:companyId:
 *   get:
 *     summary: Get subscription for a specific company (superadmin only)
 *     tags: [Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Subscription retrieved successfully
 */
router.get('/company/:companyId', authMiddleware, requireRole(ROLES.SUPERADMIN), getCompanySubscription);

/**
 * @swagger
 * /api/subscriptions/company/:companyId:
 *   post:
 *     summary: Assign/Update subscription for a company (superadmin only)
 *     tags: [Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - planId
 *             properties:
 *               planId:
 *                 type: string
 *               autoRenew:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Subscription assigned successfully
 */
router.post('/company/:companyId', authMiddleware, requireRole(ROLES.SUPERADMIN), assignCompanySubscription);

export default router;
