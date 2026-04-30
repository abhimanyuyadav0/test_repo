import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const backendFlowFieldSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    type: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const backendFlowNodeSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    entityType: { type: String, default: 'entity', trim: true },
    fields: [backendFlowFieldSchema],
    position: {
      x: { type: Number, default: 0 },
      y: { type: Number, default: 0 },
    },
  },
  { _id: false }
);

const backendFlowEdgeSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    source: { type: String, required: true, trim: true },
    target: { type: String, required: true, trim: true },
    label: { type: String, default: '', trim: true },
    relationType: { type: String, default: 'reference', trim: true },
    sourceField: { type: String, default: '', trim: true },
    targetField: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const projectBackendFlowSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      unique: true,
      index: true,
    },
    nodes: [backendFlowNodeSchema],
    edges: [backendFlowEdgeSchema],
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const dbConnection = getConnection();
const ProjectBackendFlow =
  dbConnection.models.ProjectBackendFlow ||
  dbConnection.model('ProjectBackendFlow', projectBackendFlowSchema);

export default ProjectBackendFlow;
