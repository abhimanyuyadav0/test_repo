import express from 'express';
import {
  getPostComments,
  createComment,
  toggleLikeComment,
  updateComment,
  deleteComment,
} from '../controllers/comment.controller.js';
import { authMiddleware, optionalAuthMiddleware } from '../../../shared/middleware/auth.js';

const router = express.Router();

/**
 * @swagger
 * /api/comments/post/:postId:
 *   get:
 *     summary: Get comments for a post
 *     tags: [Comments]
 *     parameters:
 *       - in: path
 *         name: postId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Comments retrieved successfully
 */
router.get('/post/:postId', optionalAuthMiddleware, getPostComments);

/**
 * @swagger
 * /api/comments/post/:postId:
 *   post:
 *     summary: Create a comment
 *     tags: [Comments]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - content
 *             properties:
 *               content:
 *                 type: string
 *               parentId:
 *                 type: string
 *     responses:
 *       201:
 *         description: Comment created successfully
 */
router.post('/post/:postId', authMiddleware, createComment);

/**
 * @swagger
 * /api/comments/:id/like:
 *   post:
 *     summary: Like/Unlike a comment
 *     tags: [Comments]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Like toggled successfully
 */
router.post('/:id/like', authMiddleware, toggleLikeComment);

/**
 * @swagger
 * /api/comments/:id:
 *   patch:
 *     summary: Update a comment
 *     tags: [Comments]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Comment updated successfully
 */
router.patch('/:id', authMiddleware, updateComment);

/**
 * @swagger
 * /api/comments/:id:
 *   delete:
 *     summary: Delete a comment
 *     tags: [Comments]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Comment deleted successfully
 */
router.delete('/:id', authMiddleware, deleteComment);

export default router;

