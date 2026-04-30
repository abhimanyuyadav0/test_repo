import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const shareLinkSchema = new mongoose.Schema(
  {
    fileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CloudDockFile',
      required: true,
      unique: true,
    },
    token: { type: String, unique: true, sparse: true },
    linkAccess: {
      type: String,
      enum: ['restricted', 'anyone_with_link'],
      default: 'restricted',
    },
    expiresAt: { type: Date, default: null },
    permission: {
      type: String,
      enum: ['view', 'edit', 'download'],
      default: 'view',
    },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const dbConnection = getConnection();
const ShareLink =
  dbConnection.models.ShareLink ||
  dbConnection.model('ShareLink', shareLinkSchema);

export default ShareLink;
