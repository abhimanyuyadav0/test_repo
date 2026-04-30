import express from 'express';
import {
  getAllCompanies,
  getCompanyById,
  createCompany,
  updateCompany,
  updateCompanyStatus,
  getCompanyEmployees,
  getCompanyMembers,
  createEmployee,
  linkExistingUserAsEmployee,
  assignOrgEmail,
  resetOrgPassword,
  deactivateOrgEmail,
} from '../controllers/company.controller.js';
import { authMiddleware, requireRole, optionalAuthMiddleware } from '../../../shared/middleware/auth.js';
import { ROLES } from '../../../constants/index.js';

const router = express.Router();

/**
 * @swagger
 * /api/companies:
 *   get:
 *     summary: Get all companies
 *     tags: [Companies]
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
 *         name: status
 *         schema:
 *           type: string
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of companies
 */
router.get('/', optionalAuthMiddleware, getAllCompanies);

/**
 * @swagger
 * /api/companies/:id:
 *   get:
 *     summary: Get company by ID
 *     tags: [Companies]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Company retrieved successfully
 */
router.get('/:id/members', authMiddleware, getCompanyMembers);
router.get('/:id', optionalAuthMiddleware, getCompanyById);

/**
 * @swagger
 * /api/companies/:id/employees:
 *   get:
 *     summary: Get company employees
 *     tags: [Companies]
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
 *         description: List of employees
 */
router.get('/:id/employees', authMiddleware, getCompanyEmployees);

router.post('/:id/employees/link-existing', authMiddleware, requireRole(ROLES.SUPERADMIN, ROLES.COMPANY), linkExistingUserAsEmployee);
router.post('/:id/employees', authMiddleware, requireRole(ROLES.SUPERADMIN, ROLES.COMPANY), createEmployee);

router.post('/:id/employees/:userId/assign-org-email', authMiddleware, requireRole(ROLES.SUPERADMIN, ROLES.COMPANY), assignOrgEmail);
router.post('/:id/employees/:userId/reset-org-password', authMiddleware, requireRole(ROLES.SUPERADMIN, ROLES.COMPANY), resetOrgPassword);
router.post('/:id/employees/:userId/deactivate-org-email', authMiddleware, requireRole(ROLES.SUPERADMIN, ROLES.COMPANY), deactivateOrgEmail);

/**
 * @swagger
 * /api/companies:
 *   post:
 *     summary: Create new company (authenticated)
 *     tags: [Companies]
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
 *             properties:
 *               name:
 *                 type: string
 *               email:
 *                 type: string
 *               phone:
 *                 type: string
 *               address:
 *                 type: string
 *               industry:
 *                 type: string
 *     responses:
 *       201:
 *         description: Company created successfully
 */
router.post('/', authMiddleware, createCompany);

/**
 * @swagger
 * /api/companies/:id:
 *   patch:
 *     summary: Update company (authenticated)
 *     tags: [Companies]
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
 *         description: Company updated successfully
 */
router.patch('/:id', authMiddleware, updateCompany);

/**
 * @swagger
 * /api/companies/:id/status:
 *   patch:
 *     summary: Update company status (superadmin only)
 *     tags: [Companies]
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
 *                 enum: [approved, rejected, blocked]
 *     responses:
 *       200:
 *         description: Company status updated successfully
 */
router.patch('/:id/status', authMiddleware, requireRole(ROLES.SUPERADMIN), updateCompanyStatus);

export default router;

