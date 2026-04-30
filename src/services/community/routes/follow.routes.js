import express from 'express';
import {
  followUser,
  unfollowUser,
  getFollowers,
  getFollowing,
  checkFollowStatus,
} from '../controllers/follow.controller.js';
import { authMiddleware, optionalAuthMiddleware } from '../../../shared/middleware/auth.js';

const router = express.Router();

/**
 * @swagger
 * /api/follow/:userId:
 *   post:
 *     summary: Follow a user
 *     tags: [Follow]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: User followed successfully
 */
router.post('/:userId', authMiddleware, followUser);

/**
 * @swagger
 * /api/follow/:userId:
 *   delete:
 *     summary: Unfollow a user
 *     tags: [Follow]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User unfollowed successfully
 */
router.delete('/:userId', authMiddleware, unfollowUser);

/**
 * @swagger
 * /api/follow/:userId/status:
 *   get:
 *     summary: Check if following a user
 *     tags: [Follow]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Follow status retrieved
 */
router.get('/:userId/status', authMiddleware, checkFollowStatus);

/**
 * @swagger
 * /api/follow/:userId/followers:
 *   get:
 *     summary: Get followers of a user
 *     tags: [Follow]
 *     responses:
 *       200:
 *         description: Followers retrieved successfully
 */
router.get('/:userId/followers', optionalAuthMiddleware, getFollowers);

/**
 * @swagger
 * /api/follow/:userId/following:
 *   get:
 *     summary: Get users that a user is following
 *     tags: [Follow]
 *     responses:
 *       200:
 *         description: Following list retrieved successfully
 */
router.get('/:userId/following', optionalAuthMiddleware, getFollowing);

export default router;

