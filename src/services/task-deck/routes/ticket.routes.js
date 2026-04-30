import express from 'express';
import {
  getAllTickets,
  getTicketById,
  createTicket,
  updateTicket,
  deleteTicket,
  addMessage,
  addWorkLog,
} from '../controllers/ticket.controller.js';
import { authMiddleware } from '../../../shared/middleware/auth.js';

const router = express.Router();

router.get('/', authMiddleware, getAllTickets);
router.get('/:id', authMiddleware, getTicketById);
router.post('/', authMiddleware, createTicket);
router.patch('/:id', authMiddleware, updateTicket);
router.delete('/:id', authMiddleware, deleteTicket);
router.post('/:id/messages', authMiddleware, addMessage);
router.post('/:id/worklog', authMiddleware, addWorkLog);

export default router;
