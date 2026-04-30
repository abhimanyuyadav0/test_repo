import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const boardColumnSchema = new mongoose.Schema(
  { id: { type: String, required: true }, label: { type: String, required: true } },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    key: { type: String, required: true, trim: true, uppercase: true },
    description: { type: String, default: '' },
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    /** Per-project board columns. If empty, defaults from enums.js are used. */
    boardColumns: [boardColumnSchema],
    /** Sequential counter for ticket codes (PROJECTKEY-1, PROJECTKEY-2, ...) */
    ticketCounter: { type: Number, default: 0 },
  },
  { timestamps: true }
);

projectSchema.index({ company: 1, key: 1 }, { unique: true });

const dbConnection = getConnection();
const Project = dbConnection.models.Project ||
  dbConnection.model('Project', projectSchema);

export default Project;
