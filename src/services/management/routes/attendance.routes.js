import express from 'express';
import {
  getAllAttendance,
  getMyAttendance,
  checkIn,
  checkOut,
} from '../controllers/attendance.controller.js';
import {
  requestRegularization,
  requestRegularizationBatch,
  getMyRegularizationRequests,
  getCompanyRegularizationRequests,
  approveRegularization,
  rejectRegularization,
} from '../controllers/regularization.controller.js';
import { authMiddleware } from '../../../shared/middleware/auth.js';

const router = express.Router();

/**
 * @swagger
 * /api/attendance:
 *   get:
 *     summary: Get all attendance records
 *     tags: [Attendance]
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
 *         name: userId
 *         schema:
 *           type: string
 *       - in: query
 *         name: date
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Attendance records retrieved successfully
 */
router.get('/', authMiddleware, getAllAttendance);

/**
 * @swagger
 * /api/attendance/my:
 *   get:
 *     summary: Get my attendance records
 *     tags: [Attendance]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Attendance records retrieved successfully
 */
router.get('/my', authMiddleware, getMyAttendance);

/**
 * @swagger
 * /api/attendance/checkin:
 *   post:
 *     summary: Check in
 *     tags: [Attendance]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               location:
 *                 type: object
 *               notes:
 *                 type: string
 *     responses:
 *       201:
 *         description: Checked in successfully
 */
router.post('/checkin', authMiddleware, checkIn);

/**
 * @swagger
 * /api/attendance/checkout:
 *   post:
 *     summary: Check out
 *     tags: [Attendance]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               notes:
 *                 type: string
 *     responses:
 *       200:
 *         description: Checked out successfully
 */
router.post('/checkout', authMiddleware, checkOut);

// Regularization (employee request, company approve)
router.post('/regularization/request', authMiddleware, requestRegularization);
router.post('/regularization/request-batch', authMiddleware, requestRegularizationBatch);
router.get('/regularization/my', authMiddleware, getMyRegularizationRequests);
router.get('/regularization/company', authMiddleware, getCompanyRegularizationRequests);
router.patch('/regularization/:id/approve', authMiddleware, approveRegularization);
router.patch('/regularization/:id/reject', authMiddleware, rejectRegularization);

export default router;

