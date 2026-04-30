import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const projexaProjectSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, default: '', trim: true, maxlength: 2000 },
    repoUrl: { type: String, required: true, trim: true, maxlength: 2000 },
    techStack: { type: [String], default: [] },
    /** Hashtags/tags, stored normalized (lowercase, no leading '#') */
    tags: { type: [String], default: [] },
    isPublic: { type: Boolean, default: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  },
  { timestamps: true }
);

projexaProjectSchema.index({ title: 'text', description: 'text', techStack: 'text', tags: 'text' });

const dbConnection = getConnection();
const ProjexaProject =
  dbConnection.models.ProjexaProject || dbConnection.model('ProjexaProject', projexaProjectSchema);

export default ProjexaProject;

