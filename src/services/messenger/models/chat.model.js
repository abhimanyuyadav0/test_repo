import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const chatSchema = new mongoose.Schema(
  {
    senderId: { type: String, required: true },
    receiverId: { type: String, required: true },
    message: { type: String, required: true },
    messageType: {
      type: String,
      enum: ['text', 'image', 'file', 'audio', 'video'],
      default: 'text',
    },
    timestamp: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ['sent', 'received', 'seen', 'delivered'],
      default: 'sent',
    },
    replyTo: { type: mongoose.Schema.Types.ObjectId, ref: 'Chat' },
    edited: { type: Boolean, default: false },
    editedAt: { type: Date },
    deleted: { type: Boolean, default: false },
    deletedAt: { type: Date },
  },
  { timestamps: true }
);

// Compound indexes for efficient queries
chatSchema.index({ senderId: 1, receiverId: 1, timestamp: -1 });
chatSchema.index({ receiverId: 1, senderId: 1, timestamp: -1 });
chatSchema.index({ status: 1, timestamp: -1 });

// Use default database connection
const dbConnection = getConnection();
const Chat = dbConnection.models.Chat || dbConnection.model('Chat', chatSchema);

export default Chat;

