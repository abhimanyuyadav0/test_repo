import express from 'express';
import {
  getAllBlogs,
  getBlogById,
  getBlogBySlug,
  createBlog,
  updateBlog,
  deleteBlog,
  likeBlog,
  getCategories,
  getTags,
} from '../controllers/blog.controller.js';
import { authMiddleware } from '../../../shared/middleware/auth.js';

const router = express.Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     BlogPost:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *         title:
 *           type: string
 *         slug:
 *           type: string
 *         excerpt:
 *           type: string
 *         content:
 *           type: string
 *         category:
 *           type: string
 *         tags:
 *           type: array
 *           items:
 *             type: string
 *         image:
 *           type: string
 *         readTime:
 *           type: string
 *         featured:
 *           type: boolean
 *         publishedAt:
 *           type: string
 *           format: date-time
 *         isPublished:
 *           type: boolean
 *         likes:
 *           type: number
 *         views:
 *           type: number
 */

/**
 * @swagger
 * /api/blogs:
 *   get:
 *     summary: Get all blog posts
 *     tags: [Blogs]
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
 *         name: category
 *         schema:
 *           type: string
 *       - in: query
 *         name: tag
 *         schema:
 *           type: string
 *       - in: query
 *         name: featured
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of blog posts
 */
router.get('/', getAllBlogs);

/**
 * @swagger
 * /api/blogs/categories:
 *   get:
 *     summary: Get all blog categories
 *     tags: [Blogs]
 *     responses:
 *       200:
 *         description: List of categories
 */
router.get('/categories', getCategories);

/**
 * @swagger
 * /api/blogs/tags:
 *   get:
 *     summary: Get all blog tags
 *     tags: [Blogs]
 *     responses:
 *       200:
 *         description: List of tags
 */
router.get('/tags', getTags);

/**
 * @swagger
 * /api/blogs/slug/:slug:
 *   get:
 *     summary: Get blog post by slug
 *     tags: [Blogs]
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Blog post retrieved successfully
 */
router.get('/slug/:slug', getBlogBySlug);

/**
 * @swagger
 * /api/blogs/:id:
 *   get:
 *     summary: Get blog post by ID
 *     tags: [Blogs]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Blog post retrieved successfully
 */
router.get('/:id', getBlogById);

/**
 * @swagger
 * /api/blogs:
 *   post:
 *     summary: Create new blog post (authenticated)
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - excerpt
 *               - content
 *             properties:
 *               title:
 *                 type: string
 *               slug:
 *                 type: string
 *               excerpt:
 *                 type: string
 *               content:
 *                 type: string
 *               category:
 *                 type: string
 *               tags:
 *                 type: array
 *     responses:
 *       201:
 *         description: Blog post created successfully
 */
router.post('/', authMiddleware, createBlog);

/**
 * @swagger
 * /api/blogs/:id:
 *   patch:
 *     summary: Update blog post (authenticated)
 *     tags: [Blogs]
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
 *         description: Blog post updated successfully
 */
router.patch('/:id', authMiddleware, updateBlog);

/**
 * @swagger
 * /api/blogs/:id:
 *   delete:
 *     summary: Delete blog post (authenticated)
 *     tags: [Blogs]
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
 *         description: Blog post deleted successfully
 */
router.delete('/:id', authMiddleware, deleteBlog);

/**
 * @swagger
 * /api/blogs/:id/like:
 *   post:
 *     summary: Like a blog post
 *     tags: [Blogs]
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
 *             properties:
 *               userId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Post liked successfully
 */
router.post('/:id/like', likeBlog);

export default router;

