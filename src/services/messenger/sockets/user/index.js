import { userSocketMap } from "../userSocketMap.js";

export const registerUser = (socket) => {
  socket.on("register-user", (userId) => {
    userSocketMap.set(userId, socket.id);
  });
};

export const disconnectUser = (socket) => {
  socket.on("disconnect", () => {
    console.log("Client disconnected:", socket.id);

    for (const [userId, socketId] of userSocketMap.entries()) {
      if (socketId === socket.id) {
        userSocketMap.delete(userId);
        break;
      }
    }
  });
};

