import express from 'express';
import chatRoutes from './routes/chat.routes.js';
import messengerRoutes from './routes/messenger.routes.js';

const router = express.Router();

// Messenger service routes (chats + messenger)
router.use('/chats', chatRoutes);
router.use('/messenger', messengerRoutes);

export default router;
