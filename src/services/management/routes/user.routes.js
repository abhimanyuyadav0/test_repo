import express from 'express';
import {
  registerUser,
  loginUser,
  verifyEmail,
  resendVerificationEmail,
  refreshToken,
  getCurrentUser,
  updateCurrentUser,
  getAllUsers,
  getUserById,
  getPublicUserProfile,
  updateUser,
  deleteUser,
  logoutUser,
  updateThemeCustomizations,
} from '../controllers/user.controller.js';
import { authMiddleware, optionalAuthMiddleware, requireRole } from '../../../shared/middleware/auth.js';
import { ROLES } from '../../../constants/index.js';

const userRoutes = express.Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     User:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *         firstName:
 *           type: string
 *         lastName:
 *           type: string
 *         name:
 *           type: string
 *         email:
 *           type: string
 *         mobile:
 *           type: string
 *         role:
 *           type: string
 *           enum: [superadmin, admin, company, employee, user]
 *         status:
 *           type: string
 *           enum: [pending, approved, rejected, active, inactive]
 *         company:
 *           type: string
 *         isEmployed:
 *           type: boolean
 *         subscription:
 *           type: string
 *           enum: [Basic, Standard, Premium]
 */

/**
 * @swagger
 * /api/users/auth/register:
 *   post:
 *     summary: Register a new user
 *     tags: [Auth]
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
 *               firstName:
 *                 type: string
 *               lastName:
 *                 type: string
 *               name:
 *                 type: string
 *               email:
 *                 type: string
 *               password:
 *                 type: string
 *               mobile:
 *                 type: string
 *               role:
 *                 type: string
 *                 enum: [superadmin, admin, company, employee, user]
 *               companyName:
 *                 type: string
 *               subscription:
 *                 type: string
 *                 enum: [Basic, Standard, Premium]
 *     responses:
 *       201:
 *         description: User registered successfully
 *       400:
 *         description: Validation error or user already exists
 */
userRoutes.post('/auth/register', registerUser);

/**
 * Verify email with token (GET /api/users/auth/verify-email?token=xxx)
 */
userRoutes.get('/auth/verify-email', verifyEmail);

/**
 * Resend verification email (requires auth)
 */
userRoutes.post('/auth/resend-verification', authMiddleware, resendVerificationEmail);

/**
 * @swagger
 * /api/users/auth/login:
 *   post:
 *     summary: Login user
 *     tags: [Auth]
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
 *               password:
 *                 type: string
 *     responses:
 *       200:
 *         description: Login successful
 *       401:
 *         description: Invalid credentials
 */
userRoutes.post('/auth/login', loginUser);

/**
 * @swagger
 * /api/users/auth/refresh:
 *   post:
 *     summary: Refresh access token
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - refreshToken
 *             properties:
 *               refreshToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: Token refreshed successfully
 *       403:
 *         description: Invalid refresh token
 */
userRoutes.post('/auth/refresh', refreshToken);

/**
 * @swagger
 * /api/users/auth/logout:
 *   post:
 *     summary: Logout user
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Logged out successfully
 */
userRoutes.post('/auth/logout', authMiddleware, logoutUser);

/**
 * @swagger
 * /api/users/auth/me:
 *   get:
 *     summary: Get current user profile (auth endpoint)
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User profile retrieved successfully
 *       401:
 *         description: Unauthorized
 */
userRoutes.get('/auth/me', authMiddleware, getCurrentUser);

/**
 * @swagger
 * /api/users/me:
 *   get:
 *     summary: Get current user profile
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User profile retrieved successfully
 *       401:
 *         description: Unauthorized
 */
userRoutes.get('/me', authMiddleware, getCurrentUser);

/**
 * @swagger
 * /api/users/me:
 *   patch:
 *     summary: Update current user profile
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               firstName:
 *                 type: string
 *               lastName:
 *                 type: string
 *               mobile:
 *                 type: string
 *               themeKey:
 *                 type: string
 *               password:
 *                 type: string
 *               address:
 *                 type: object
 *     responses:
 *       200:
 *         description: User profile updated successfully
 */
userRoutes.patch('/me', authMiddleware, updateCurrentUser);

/**
 * @swagger
 * /api/users/me/theme:
 *   patch:
 *     summary: Update current user's theme customizations
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               themeName:
 *                 type: string
 *                 description: Base theme name (e.g., 'sunset', 'teal')
 *               mode:
 *                 type: string
 *                 enum: [light, dark]
 *               colors:
 *                 type: object
 *                 properties:
 *                   primary:
 *                     type: string
 *                   secondary:
 *                     type: string
 *                   accent:
 *                     type: string
 *                   backgroundBase:
 *                     type: string
 *                   backgroundSurface:
 *                     type: string
 *                   textPrimary:
 *                     type: string
 *                   textSecondary:
 *                     type: string
 *     responses:
 *       200:
 *         description: Theme customizations updated successfully
 */
userRoutes.patch('/me/theme', authMiddleware, updateThemeCustomizations);

/**
 * @swagger
 * /api/users:
 *   get:
 *     summary: Get all users (admin only)
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *       - in: query
 *         name: company
 *         schema:
 *           type: string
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
 *     responses:
 *       200:
 *         description: List of users
 */
userRoutes.get('/', authMiddleware, requireRole(ROLES.SUPERADMIN, ROLES.COMPANY, ROLES.ADMIN, ROLES.EMPLOYEE), getAllUsers);

/**
 * @swagger
 * /api/users/all-employees:
 *   get:
 *     summary: Get all employees for company
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Employees retrieved successfully
 */
userRoutes.get('/all-employees', authMiddleware, (req, res, next) => {
  req.query.role = 'employee';
  getAllUsers(req, res, next);
});

/**
 * @swagger
 * /api/users/public/:id:
 *   get:
 *     summary: Get public user profile (for community)
 *     tags: [User]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Public user profile retrieved successfully
 *       404:
 *         description: User not found
 */
userRoutes.get('/public/:id', optionalAuthMiddleware, getPublicUserProfile);

/**
 * @swagger
 * /api/users/:id:
 *   get:
 *     summary: Get user by ID
 *     tags: [User]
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
 *         description: User retrieved successfully
 *       404:
 *         description: User not found
 */
userRoutes.get('/:id', authMiddleware, getUserById);

/**
 * @swagger
 * /api/users/:id:
 *   patch:
 *     summary: Update user by ID
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       200:
 *         description: User updated successfully
 */
userRoutes.patch('/:id', authMiddleware, updateUser);

/**
 * @swagger
 * /api/users/:id:
 *   delete:
 *     summary: Delete user (superadmin only)
 *     tags: [User]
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
 *         description: User deleted successfully
 */
userRoutes.delete('/:id', authMiddleware, requireRole(ROLES.SUPERADMIN), deleteUser);

export default userRoutes;
