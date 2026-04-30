import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const shareToUserSchema = new mongoose.Schema(
  {
    fileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CloudDockFile',
      required: true,
    },
    sharedByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    sharedWithUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    permission: {
      type: String,
      enum: ['view', 'edit', 'download'],
      default: 'view',
    },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

shareToUserSchema.index({ sharedWithUserId: 1 });
shareToUserSchema.index({ fileId: 1 });

const dbConnection = getConnection();
const ShareToUser =
  dbConnection.models.ShareToUser || dbConnection.model('ShareToUser', shareToUserSchema);

export default ShareToUser;
