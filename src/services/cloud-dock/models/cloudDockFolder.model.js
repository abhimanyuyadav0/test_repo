import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const cloudDockFolderSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CloudDockFolder',
      default: null,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    deletedAt: { type: Date, default: null, index: true },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

cloudDockFolderSchema.index({ userId: 1, parentId: 1 });

const dbConnection = getConnection();
const CloudDockFolder =
  dbConnection.models.CloudDockFolder ||
  dbConnection.model('CloudDockFolder', cloudDockFolderSchema);

export default CloudDockFolder;
