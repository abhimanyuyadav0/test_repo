import express from 'express';
import {
  registerUser,
  loginUser,
  verifyEmail,
  resendVerificationEmail,
  refreshToken,
  getCurrentUser,
  logoutUser,
} from '../management/controllers/user.controller.js';
import { authMiddleware } from '../../shared/middleware/auth.js';

/**
 * Canonical auth routes under /api/auth/* — same handlers as /api/users/auth/*.
 * Use either path; clients often expect POST /api/auth/login.
 */
const authRouter = express.Router();

authRouter.post('/register', registerUser);
authRouter.post('/login', loginUser);
authRouter.get('/verify-email', verifyEmail);
authRouter.post('/resend-verification', authMiddleware, resendVerificationEmail);
authRouter.post('/refresh', refreshToken);
authRouter.post('/logout', authMiddleware, logoutUser);
authRouter.get('/me', authMiddleware, getCurrentUser);

export default authRouter;
