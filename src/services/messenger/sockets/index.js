import { messageHandlers } from './messages/index.js';
import { callHandlers } from './audioCall/index.js';
import { disconnectUser, registerUser } from './user/index.js';
import { videoCallHandlers } from './videoCall/index.js';

export const socketHandler = (io) => {
  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    // Register user handler (handles register-user event)
    registerUser(socket);

    // Message handlers (chat)
    messageHandlers(io, socket);

    // Audio call handlers (includes register-user for calls)
    callHandlers(io, socket);

    // Video call handlers (includes video-register-user)
    videoCallHandlers(io, socket);

    // Disconnect handler
    disconnectUser(socket);
  });
};

