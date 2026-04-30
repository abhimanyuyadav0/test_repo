import express from 'express';
import blogRoutes from './routes/blog.routes.js';
import testimonialRoutes from './routes/testimonial.routes.js';

const router = express.Router();

// Portfolio service routes (blogs, testimonials)
router.use('/blogs', blogRoutes);
router.use('/testimonials', testimonialRoutes);

export default router;
