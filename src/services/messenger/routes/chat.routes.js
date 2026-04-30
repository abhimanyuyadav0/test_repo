import express from 'express';
import {
  getChatHistory,
  sendMessage,
  updateMessageStatus,
  markAsSeen,
  deleteMessage,
} from '../controllers/chat.controller.js';
import { authMiddleware } from '../../../shared/middleware/auth.js';

const router = express.Router();

/**
 * @swagger
 * /api/chats:
 *   get:
 *     summary: Get chat history between two users
 *     tags: [Chats]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: senderId
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: receiverId
 *         required: true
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
 *     responses:
 *       200:
 *         description: Chat history retrieved successfully
 */
router.get('/', authMiddleware, getChatHistory);

/**
 * @swagger
 * /api/chats:
 *   post:
 *     summary: Send a message
 *     tags: [Chats]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - receiverId
 *               - message
 *             properties:
 *               receiverId:
 *                 type: string
 *               message:
 *                 type: string
 *               messageType:
 *                 type: string
 *                 enum: [text, image, file, audio, video]
 *               replyTo:
 *                 type: string
 *     responses:
 *       201:
 *         description: Message sent successfully
 */
router.post('/', authMiddleware, sendMessage);

/**
 * @swagger
 * /api/chats/seen:
 *   post:
 *     summary: Mark messages as seen
 *     tags: [Chats]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - senderId
 *               - receiverId
 *     responses:
 *       200:
 *         description: Messages marked as seen
 */
router.post('/seen', authMiddleware, markAsSeen);

/**
 * @swagger
 * /api/chats/:id/status:
 *   patch:
 *     summary: Update message status
 *     tags: [Chats]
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
 *                 enum: [received, seen, delivered]
 *     responses:
 *       200:
 *         description: Message status updated
 */
router.patch('/:id/status', authMiddleware, updateMessageStatus);

/**
 * @swagger
 * /api/chats/:id:
 *   delete:
 *     summary: Delete a message
 *     tags: [Chats]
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
 *         description: Message deleted successfully
 */
router.delete('/:id', authMiddleware, deleteMessage);

export default router;

