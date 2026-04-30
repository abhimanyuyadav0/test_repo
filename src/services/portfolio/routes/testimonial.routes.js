import express from 'express';
import { getTestimonials } from '../controllers/testimonial.controller.js';

const router = express.Router();

/**
 * @swagger
 * /api/testimonials:
 *   get:
 *     summary: Get all approved testimonials (public)
 *     tags: [Testimonials]
 *     responses:
 *       200:
 *         description: Testimonials retrieved successfully
 */
router.get('/', getTestimonials);

export default router;

