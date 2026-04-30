import { userSocketMap } from "../userSocketMap.js";

export const callHandlers = (io, socket) => {
  // FIXED: Handle user registration properly
  socket.on("register-user", (userId) => {
    console.log('User registering:', userId);
    socket.userId = userId;
    userSocketMap.set(userId, socket.id);
    console.log('User registered with socket:', userId, socket.id);
  });

  // Handle starting a call
  socket.on("start-call", ({ caller, callerId, receiverId }) => {
    console.log('Starting call from:', caller.firstName || caller.name, 'to:', receiverId);
    const receiverSocketId = userSocketMap.get(receiverId);
    
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("incoming-call", { 
        caller, 
        callerId,
        callType: 'audio' 
      });
      console.log('Call notification sent to receiver');
    } else {
      // Receiver is offline
      socket.emit("call-failed", { 
        reason: "User is offline",
        receiverId 
      });
    }
  });

  // Handle accepting a call
  socket.on("accept-call", ({ callerId, receiverId }) => {
    console.log('Call accepted between:', callerId, 'and', receiverId);
    const callerSocketId = userSocketMap.get(callerId);
    const receiverSocketId = userSocketMap.get(receiverId);
    
    if (callerSocketId && receiverSocketId) {
      // Notify both parties that call is accepted
      io.to(callerSocketId).emit("call-accepted", { receiverId });
      io.to(receiverSocketId).emit("call-accepted", { callerId });
      console.log('Call acceptance notifications sent');
    }
  });

  // Handle rejecting a call
  socket.on("reject-call", ({ callerId, receiverId }) => {
    console.log('Call rejected by:', receiverId);
    const callerSocketId = userSocketMap.get(callerId);
    const receiverSocketId = userSocketMap.get(receiverId);
    
    if (callerSocketId) {
      io.to(callerSocketId).emit("call-rejected", { receiverId });
    }
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("call-rejected", { callerId });
    }
  });

  // Handle canceling a call
  socket.on("cancel-call", ({ callerId, receiverId }) => {
    console.log('Call cancelled by:', callerId);
    const receiverSocketId = userSocketMap.get(receiverId);
    const callerSocketId = userSocketMap.get(callerId);
    
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("call-cancelled", { callerId });
    }
    if (callerSocketId) {
      io.to(callerSocketId).emit("call-cancelled", { receiverId });
    }
  });

  // Handle ending a call
  socket.on("end-call", ({ callerId, receiverId }) => {
    console.log('Call ended between:', callerId, 'and', receiverId);
    const receiverSocketId = userSocketMap.get(receiverId);
    const callerSocketId = userSocketMap.get(callerId);
    
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("call-ended", { callerId });
    }
    if (callerSocketId) {
      io.to(callerSocketId).emit("call-ended", { receiverId });
    }
  });

  // FIXED: WebRTC signaling handlers with proper socket.userId
  socket.on("offer", ({ receiverId, offer }) => {
    console.log('WebRTC offer from:', socket.userId, 'to:', receiverId);
    const receiverSocketId = userSocketMap.get(receiverId);
    
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("offer", { 
        offer, 
        senderId: socket.userId 
      });
      console.log('Offer forwarded to receiver');
    } else {
      console.log('Receiver not found for offer');
      socket.emit("call-failed", { 
        reason: "Receiver not available",
        receiverId 
      });
    }
  });
  
  socket.on("answer", ({ callerId, answer }) => {
    console.log('WebRTC answer from:', socket.userId, 'to:', callerId);
    const callerSocketId = userSocketMap.get(callerId);
    
    if (callerSocketId) {
      io.to(callerSocketId).emit("answer", { 
        answer,
        senderId: socket.userId 
      });
      console.log('Answer forwarded to caller');
    } else {
      console.log('Caller not found for answer');
    }
  });
  
  socket.on("ice-candidate", ({ receiverId, candidate }) => {
    console.log('ICE candidate from:', socket.userId, 'to:', receiverId);
    const receiverSocketId = userSocketMap.get(receiverId);
    
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("ice-candidate", { 
        candidate,
        senderId: socket.userId 
      });
    }
  });

  // Handle mute/unmute during call
  socket.on("toggle-mute", ({ receiverId, isMuted }) => {
    console.log('Mute status change:', socket.userId, 'muted:', isMuted);
    const receiverSocketId = userSocketMap.get(receiverId);
    
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("peer-mute-status", { 
        senderId: socket.userId,
        isMuted 
      });
    }
  });

  // Handle call quality issues
  socket.on("call-quality-issue", ({ receiverId, issue }) => {
    console.log('Call quality issue reported by:', socket.userId, 'issue:', issue);
    const receiverSocketId = userSocketMap.get(receiverId);
    
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("call-quality-issue", { 
        senderId: socket.userId,
        issue 
      });
    }
  });

  // Handle call failed
  socket.on("call-failed", ({ reason, receiverId }) => {
    console.log('Call failed:', reason, 'to:', receiverId);
    const receiverSocketId = userSocketMap.get(receiverId);
    
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("call-failed", { 
        reason,
        senderId: socket.userId 
      });
    }
  });

  // Handle connection quality reporting
  socket.on("report-connection-quality", ({ receiverId, quality }) => {
    const receiverSocketId = userSocketMap.get(receiverId);
    
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("peer-connection-quality", { 
        senderId: socket.userId,
        quality 
      });
    }
  });
};

