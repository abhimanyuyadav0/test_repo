import express from 'express';
import {
  getTransactions,
  getTransactionStats,
  verifyTransaction,
} from '../controllers/transaction.controller.js';
import { authMiddleware, requireRole } from '../../../shared/middleware/auth.js';
import { ROLES } from '../../../constants/index.js';

const router = express.Router();

router.get('/', authMiddleware, requireRole(ROLES.SUPERADMIN, ROLES.COMPANY), getTransactions);
router.get(
  '/stats',
  authMiddleware,
  requireRole(ROLES.SUPERADMIN, ROLES.COMPANY),
  getTransactionStats
);
router.patch(
  '/:id/verify',
  authMiddleware,
  requireRole(ROLES.SUPERADMIN, ROLES.COMPANY),
  verifyTransaction
);

export default router;

