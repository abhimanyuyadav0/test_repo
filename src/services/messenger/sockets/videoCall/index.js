import { userSocketMap } from "../userSocketMap.js";

export const videoCallHandlers = (io, socket) => {
  socket.on("video-register-user", (userId) => {
    console.log("User registering for video call:", userId);
    socket.userId = userId;
    userSocketMap.set(userId, socket.id);
    console.log("User registered with socket for video call:", userId, socket.id);
  });

  socket.on("video-start-call", ({ caller, callerId, receiverId }) => {
    console.log("Starting video call from:", caller.firstName || caller.name, "to:", receiverId);
    const receiverSocketId = userSocketMap.get(receiverId);

    if (receiverSocketId) {
      io.to(receiverSocketId).emit("video-incoming-call", {
        caller,
        callerId,
        callType: "video",
      });
      console.log("Video call notification sent to receiver");
    } else {
      socket.emit("video-call-failed", {
        reason: "User is offline",
        receiverId,
      });
    }
  });

  socket.on("video-accept-call", ({ callerId, receiverId }) => {
    console.log("Video call accepted between:", callerId, "and", receiverId);
    const callerSocketId = userSocketMap.get(callerId);
    const receiverSocketId = userSocketMap.get(receiverId);

    if (callerSocketId && receiverSocketId) {
      io.to(callerSocketId).emit("video-call-accepted", { receiverId });
      io.to(receiverSocketId).emit("video-call-accepted", { callerId });
    }
  });

  socket.on("video-reject-call", ({ callerId, receiverId }) => {
    console.log("Video call rejected by:", receiverId);
    const callerSocketId = userSocketMap.get(callerId);
    const receiverSocketId = userSocketMap.get(receiverId);

    if (callerSocketId) {
      io.to(callerSocketId).emit("video-call-rejected", { receiverId });
    }
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("video-call-rejected", { callerId });
    }
  });

  socket.on("video-cancel-call", ({ callerId, receiverId }) => {
    console.log("Video call cancelled by:", callerId);
    const receiverSocketId = userSocketMap.get(receiverId);
    const callerSocketId = userSocketMap.get(callerId);

    if (receiverSocketId) {
      io.to(receiverSocketId).emit("video-call-cancelled", { callerId });
    }
    if (callerSocketId) {
      io.to(callerSocketId).emit("video-call-cancelled", { receiverId });
    }
  });

  socket.on("video-end-call", ({ callerId, receiverId }) => {
    console.log("Video call ended between:", callerId, "and", receiverId);
    const receiverSocketId = userSocketMap.get(receiverId);
    const callerSocketId = userSocketMap.get(callerId);

    if (receiverSocketId) {
      io.to(receiverSocketId).emit("video-call-ended", { callerId });
    }
    if (callerSocketId) {
      io.to(callerSocketId).emit("video-call-ended", { receiverId });
    }
  });

  socket.on("video-offer", ({ receiverId, offer }) => {
    console.log("WebRTC video offer from:", socket.userId, "to:", receiverId);
    const receiverSocketId = userSocketMap.get(receiverId);

    if (receiverSocketId) {
      io.to(receiverSocketId).emit("video-offer", {
        offer,
        senderId: socket.userId,
      });
    } else {
      socket.emit("video-call-failed", {
        reason: "Receiver not available",
        receiverId,
      });
    }
  });

  socket.on("video-answer", ({ callerId, answer }) => {
    console.log("WebRTC video answer from:", socket.userId, "to:", callerId);
    const callerSocketId = userSocketMap.get(callerId);

    if (callerSocketId) {
      io.to(callerSocketId).emit("video-answer", {
        answer,
        senderId: socket.userId,
      });
    }
  });

  socket.on("video-ice-candidate", ({ receiverId, candidate }) => {
    console.log("Video ICE candidate from:", socket.userId, "to:", receiverId);
    const receiverSocketId = userSocketMap.get(receiverId);

    if (receiverSocketId) {
      io.to(receiverSocketId).emit("video-ice-candidate", {
        candidate,
        senderId: socket.userId,
      });
    }
  });

  socket.on("video-toggle-mute", ({ receiverId, isMuted }) => {
    console.log("Video mute status change:", socket.userId, "muted:", isMuted);
    const receiverSocketId = userSocketMap.get(receiverId);

    if (receiverSocketId) {
      io.to(receiverSocketId).emit("video-peer-mute-status", {
        senderId: socket.userId,
        isMuted,
      });
    }
  });

  socket.on("video-toggle-camera", ({ receiverId, isCameraOff }) => {
    console.log("Video camera status change:", socket.userId, "camera off:", isCameraOff);
    const receiverSocketId = userSocketMap.get(receiverId);

    if (receiverSocketId) {
      io.to(receiverSocketId).emit("video-peer-camera-status", {
        senderId: socket.userId,
        isCameraOff,
      });
    }
  });

  socket.on("video-call-quality-issue", ({ receiverId, issue }) => {
    console.log("Video call quality issue reported by:", socket.userId, "issue:", issue);
    const receiverSocketId = userSocketMap.get(receiverId);

    if (receiverSocketId) {
      io.to(receiverSocketId).emit("video-call-quality-issue", {
        senderId: socket.userId,
        issue,
      });
    }
  });

  socket.on("video-call-failed", ({ reason, receiverId }) => {
    console.log("Video call failed:", reason, "to:", receiverId);
    const receiverSocketId = userSocketMap.get(receiverId);

    if (receiverSocketId) {
      io.to(receiverSocketId).emit("video-call-failed", {
        reason,
        senderId: socket.userId,
      });
    }
  });

  socket.on("video-report-connection-quality", ({ receiverId, quality }) => {
    const receiverSocketId = userSocketMap.get(receiverId);

    if (receiverSocketId) {
      io.to(receiverSocketId).emit("video-peer-connection-quality", {
        senderId: socket.userId,
        quality,
      });
    }
  });
};

