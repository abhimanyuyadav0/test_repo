import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const cloudDockFileSchema = new mongoose.Schema(
  {
    originalName: { type: String, required: true },
    filename: { type: String, required: true },
    mimetype: { type: String, required: true },
    size: { type: Number, required: true },
    path: { type: String, required: true }, // Cloudinary public_id for deletion
    url: { type: String, required: true },
    fileType: {
      type: String,
      required: true,
      enum: ['document', 'image', 'video', 'audio', 'archive', 'other'],
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    folderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CloudDockFolder',
      default: null,
    },
    starred: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null, index: true },
    uploadedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

cloudDockFileSchema.index({ userId: 1, folderId: 1 });
cloudDockFileSchema.index({ userId: 1, originalName: 'text' });

const dbConnection = getConnection();
const CloudDockFile =
  dbConnection.models.CloudDockFile ||
  dbConnection.model('CloudDockFile', cloudDockFileSchema);

export default CloudDockFile;
