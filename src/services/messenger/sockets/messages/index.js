import { v4 as uuidv4 } from "uuid";
import updateMessagesStatus from "../updateMessagesStatus/index.js";
import ChatModel from "../../models/chat.model.js";
import { userSocketMap } from "../userSocketMap.js";
import { checkCanMessage } from "../../controllers/messenger.controller.js";

export const messageHandlers = (io, socket) => {
  socket.on("send-message", async ({ senderId, receiverId, message, sentToSelf }) => {
    try {
      const canMessage = await checkCanMessage(senderId, receiverId);
      if (!canMessage) {
        const senderSocketId = userSocketMap.get(senderId);
        if (senderSocketId) {
          io.to(senderSocketId).emit("message-error", {
            error: "connection_required",
            message: "You need to be connected to message this user. Send a connection request first.",
          });
        }
        return;
      }
    } catch (err) {
      console.error("Error checking message permission:", err);
      return;
    }

    const uniqueMessage = {
      id: uuidv4(),
      senderId,
      receiverId,
      message,
      timestamp: new Date(),
      status: sentToSelf ? "seen" : "sent",
    };

    try {
      await ChatModel.create(uniqueMessage);

      const receiverSocketId = userSocketMap.get(receiverId);
      if (receiverSocketId) {
        io.to(receiverSocketId).emit("new-message", uniqueMessage);
        await updateMessagesStatus(senderId, receiverId, "seen");
        // Emit to sender's socket ID, not userId
        const senderSocketId = userSocketMap.get(senderId);
        if (senderSocketId) {
          io.to(senderSocketId).emit("message-status-update", {
            messageId: uniqueMessage.id,
            status: "received",
          });
        }
      } else {
        // Receiver is offline, still update status for sender
        const senderSocketId = userSocketMap.get(senderId);
        if (senderSocketId) {
          io.to(senderSocketId).emit("message-status-update", {
            messageId: uniqueMessage.id,
            status: "sent",
          });
        }
      }
    } catch (err) {
      console.error("Error saving message:", err);
    }
  });

  socket.on("get-chat-history", async ({ senderId, receiverId }) => {
    try {
      const chatHistory = await ChatModel.find({
        $or: [
          { senderId, receiverId },
          { senderId: receiverId, receiverId: senderId },
        ],
      }).sort({ timestamp: 1 });

      socket.emit("chat-history", chatHistory);
    } catch (error) {
      console.error("Error fetching chat history:", error);
    }
  });

  socket.on("mark-as-seen", async ({ receiverId, messageId }) => {
    try {
      // Find the message to get senderId
      const message = await ChatModel.findById(messageId);
      if (!message) {
        console.error("Message not found:", messageId);
        return;
      }

      const result = await ChatModel.updateOne(
        { _id: messageId, receiverId: receiverId, status: "received" },
        { $set: { status: "seen" } }
      );

      if (result.nModified > 0) {
        // Notify receiver (the one who marked it as seen)
        const receiverSocketId = userSocketMap.get(receiverId);
        if (receiverSocketId) {
          io.to(receiverSocketId).emit("message-status-update", {
            messageId,
            status: "seen",
          });
        }

        // Notify sender that their message was seen
        const senderSocketId = userSocketMap.get(message.senderId);
        if (senderSocketId) {
          io.to(senderSocketId).emit("message-status-update", {
            messageId,
            status: "seen",
          });
        }
      }
    } catch (err) {
      console.error("Error marking message as seen:", err);
    }
  });
};

