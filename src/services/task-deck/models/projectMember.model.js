import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const projectMemberSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  },
  { timestamps: true }
);

projectMemberSchema.index({ project: 1, user: 1 }, { unique: true });

const dbConnection = getConnection();
const ProjectMember = dbConnection.models.ProjectMember ||
  dbConnection.model('ProjectMember', projectMemberSchema);

export default ProjectMember;
