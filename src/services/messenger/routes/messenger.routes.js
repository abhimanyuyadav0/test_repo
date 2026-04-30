import express from 'express';
import {
  getMessengerContacts,
  searchUserByEmail,
  sendConnectionRequest,
  acceptConnectionRequest,
  rejectConnectionRequest,
  getConnectionRequests,
  checkCanMessageUser,
} from '../controllers/messenger.controller.js';
import { authMiddleware } from '../../../shared/middleware/auth.js';

const router = express.Router();

router.get('/contacts', authMiddleware, getMessengerContacts);
router.get('/search-by-email', authMiddleware, searchUserByEmail);
router.get('/connection-requests', authMiddleware, getConnectionRequests);
router.get('/can-message/:userId', authMiddleware, checkCanMessageUser);
router.post('/connection-request', authMiddleware, sendConnectionRequest);
router.patch('/connection-request/:requestId/accept', authMiddleware, acceptConnectionRequest);
router.patch('/connection-request/:requestId/reject', authMiddleware, rejectConnectionRequest);

export default router;

