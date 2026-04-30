import express from 'express';
import {
  getAllSalaries,
  setSalary,
  getEmployeeSalary,
  getEmployeeSalaryHistory,
  calculateMonthlySalary,
  getSalaryCalculations,
  releaseSalary,
  releaseBulkSalary,
  getCompanyBalance,
  addFunds,
  getEmployeeAccount,
  getSalaryReleaseHistory,
} from '../controllers/salary.controller.js';
import { authMiddleware, requireRole } from '../../../shared/middleware/auth.js';
import { ROLES } from '../../../constants/index.js';

const router = express.Router();

/**
 * @swagger
 * /api/salary:
 *   get:
 *     summary: Get all salaries for company
 *     tags: [Salary]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Salaries retrieved successfully
 */
router.get('/', authMiddleware, getAllSalaries);

/**
 * @swagger
 * /api/salary/set:
 *   post:
 *     summary: Set salary for employee
 *     tags: [Salary]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - employeeId
 *               - companyId
 *               - baseSalary
 *             properties:
 *               employeeId:
 *                 type: string
 *               companyId:
 *                 type: string
 *               baseSalary:
 *                 type: number
 *               allowances:
 *                 type: object
 *               deductions:
 *                 type: object
 *               currency:
 *                 type: string
 *               paymentFrequency:
 *                 type: string
 *     responses:
 *       200:
 *         description: Salary set successfully
 */
router.post('/set', authMiddleware, setSalary);

/**
 * @swagger
 * /api/salary/calculate-monthly:
 *   post:
 *     summary: Calculate monthly salary for employees
 *     tags: [Salary]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - month
 *               - year
 *               - companyId
 *             properties:
 *               month:
 *                 type: number
 *               year:
 *                 type: number
 *               companyId:
 *                 type: string
 *               employeeId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Salary calculation completed
 */
router.post('/calculate-monthly', authMiddleware, calculateMonthlySalary);

/**
 * @swagger
 * /api/salary/employee/:userId:
 *   get:
 *     summary: Get employee salary
 *     tags: [Salary]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: company
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Salary retrieved successfully
 */
router.get('/employee/:userId', authMiddleware, getEmployeeSalary);

/**
 * @swagger
 * /api/salary/employee/:userId/history:
 *   get:
 *     summary: Get employee salary history
 *     tags: [Salary]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: company
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Salary history retrieved successfully
 */
router.get('/employee/:userId/history', authMiddleware, getEmployeeSalaryHistory);

/**
 * @swagger
 * /api/salary/calculations/:companyId:
 *   get:
 *     summary: Get salary calculations for company
 *     tags: [Salary]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: companyId
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: month
 *         schema:
 *           type: number
 *       - in: query
 *         name: year
 *         schema:
 *           type: number
 *     responses:
 *       200:
 *         description: Calculations retrieved successfully
 */
router.get('/calculations/:companyId', authMiddleware, getSalaryCalculations);

/**
 * @swagger
 * /api/salary/release/:calculationId:
 *   post:
 *     summary: Release salary (pay employee)
 *     tags: [Salary]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: calculationId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Salary released successfully
 */
router.post('/release/:calculationId', authMiddleware, releaseSalary);

/**
 * @swagger
 * /api/salary/release-bulk:
 *   post:
 *     summary: Bulk release salary
 *     tags: [Salary]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - calculationIds
 *             properties:
 *               calculationIds:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Salaries released successfully
 */
router.post('/release-bulk', authMiddleware, releaseBulkSalary);

/**
 * @swagger
 * /api/salary/company-balance:
 *   get:
 *     summary: Get company balance
 *     tags: [Salary]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: companyId
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Balance retrieved successfully
 */
router.get('/company-balance', authMiddleware, getCompanyBalance);

/**
 * @swagger
 * /api/salary/add-funds:
 *   post:
 *     summary: Add funds to company account
 *     tags: [Salary]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - amount
 *             properties:
 *               amount:
 *                 type: number
 *               paymentMethod:
 *                 type: string
 *               transactionId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Funds added successfully
 */
router.post('/add-funds', authMiddleware, requireRole(ROLES.COMPANY, ROLES.SUPERADMIN), addFunds);

/**
 * @swagger
 * /api/salary/employee-account/:employeeId:
 *   get:
 *     summary: Get employee account details
 *     tags: [Salary]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: employeeId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Employee account retrieved successfully
 */
router.get('/employee-account/:employeeId', authMiddleware, getEmployeeAccount);

/**
 * @swagger
 * /api/salary/release-history:
 *   get:
 *     summary: Get salary release history
 *     tags: [Salary]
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
 *         name: month
 *         schema:
 *           type: number
 *       - in: query
 *         name: year
 *         schema:
 *           type: number
 *       - in: query
 *         name: companyId
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Release history retrieved successfully
 */
router.get('/release-history', authMiddleware, getSalaryReleaseHistory);

export default router;
