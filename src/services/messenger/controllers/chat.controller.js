import Chat from '../models/chat.model.js';

/**
 * Get chat history between two users
 */
export const getChatHistory = async (req, res) => {
  try {
    const { senderId, receiverId } = req.query;
    const { page = 1, limit = 50 } = req.query;

    if (!senderId || !receiverId) {
      return res.status(400).json({
        success: false,
        message: 'senderId and receiverId are required',
      });
    }

    const query = {
      $or: [
        { senderId, receiverId },
        { senderId: receiverId, receiverId: senderId },
      ],
      deleted: false,
    };

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [messages, total] = await Promise.all([
      Chat.find(query)
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      Chat.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        messages: messages.reverse(), // Reverse to show oldest first
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error('Get chat history error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching chat history',
      error: error.message,
    });
  }
};

/**
 * Send a message
 */
export const sendMessage = async (req, res) => {
  try {
    const { receiverId, message, messageType = 'text', replyTo } = req.body;
    const senderId = req.user?.userId || req.body.senderId;

    if (!senderId || !receiverId || !message) {
      return res.status(400).json({
        success: false,
        message: 'senderId, receiverId, and message are required',
      });
    }

    const chatMessage = await Chat.create({
      senderId,
      receiverId,
      message,
      messageType,
      replyTo,
      status: 'sent',
    });

    res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: chatMessage,
    });
  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({
      success: false,
      message: 'Error sending message',
      error: error.message,
    });
  }
};

/**
 * Update message status
 */
export const updateMessageStatus = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { status } = req.body;

    if (!['received', 'seen', 'delivered'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status',
      });
    }

    const message = await Chat.findByIdAndUpdate(
      messageId,
      { status },
      { new: true }
    );

    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found',
      });
    }

    res.json({
      success: true,
      message: 'Message status updated',
      data: message,
    });
  } catch (error) {
    console.error('Update message status error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating message status',
      error: error.message,
    });
  }
};

/**
 * Mark messages as seen
 */
export const markAsSeen = async (req, res) => {
  try {
    const { senderId, receiverId } = req.body;

    if (!senderId || !receiverId) {
      return res.status(400).json({
        success: false,
        message: 'senderId and receiverId are required',
      });
    }

    const result = await Chat.updateMany(
      {
        senderId,
        receiverId,
        status: { $in: ['sent', 'received', 'delivered'] },
      },
      { status: 'seen' }
    );

    res.json({
      success: true,
      message: 'Messages marked as seen',
      data: { updatedCount: result.modifiedCount },
    });
  } catch (error) {
    console.error('Mark as seen error:', error);
    res.status(500).json({
      success: false,
      message: 'Error marking messages as seen',
      error: error.message,
    });
  }
};

/**
 * Delete a message
 */
export const deleteMessage = async (req, res) => {
  try {
    const { id } = req.params;

    const message = await Chat.findByIdAndUpdate(
      id,
      { deleted: true, deletedAt: new Date() },
      { new: true }
    );

    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found',
      });
    }

    res.json({
      success: true,
      message: 'Message deleted successfully',
    });
  } catch (error) {
    console.error('Delete message error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting message',
      error: error.message,
    });
  }
};

