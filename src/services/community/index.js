import express from 'express';
import postRoutes from './routes/post.routes.js';
import commentRoutes from './routes/comment.routes.js';
import followRoutes from './routes/follow.routes.js';

const router = express.Router();

// Community service routes (posts, comments, follow)
router.use('/posts', postRoutes);
router.use('/comments', commentRoutes);
router.use('/follow', followRoutes);

export default router;
