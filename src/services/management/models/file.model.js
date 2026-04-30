import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const fileSchema = new mongoose.Schema(
  {
    originalName: { type: String, required: true },
    filename: { type: String, required: true, unique: true },
    mimetype: { type: String, required: true },
    size: { type: Number, required: true },
    path: { type: String, required: true },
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
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company' },
    folder: { type: String, default: 'root' },
    tags: [{ type: String }],
    isPublic: { type: Boolean, default: false },
    uploadedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Indexes
fileSchema.index({ userId: 1, fileType: 1 });
fileSchema.index({ company: 1, fileType: 1 });
fileSchema.index({ folder: 1 });
fileSchema.index({ tags: 1 });
fileSchema.index({ uploadedAt: -1 });

// Use default database connection
const dbConnection = getConnection();
const File = dbConnection.models.File ||
  dbConnection.model('File', fileSchema);

export default File;
