import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const CONNECTION_STATUS = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
};

const chatConnectionSchema = new mongoose.Schema(
  {
    requester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    receiver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(CONNECTION_STATUS),
      default: CONNECTION_STATUS.PENDING,
    },
  },
  {
    timestamps: true,
  }
);

// Compound unique index - one connection request per pair
chatConnectionSchema.index({ requester: 1, receiver: 1 }, { unique: true });
chatConnectionSchema.index({ receiver: 1, status: 1 });
chatConnectionSchema.index({ requester: 1, status: 1 });

const dbConnection = getConnection();
const ChatConnection =
  dbConnection.models.ChatConnection ||
  dbConnection.model('ChatConnection', chatConnectionSchema);

export default ChatConnection;
export { CONNECTION_STATUS };

