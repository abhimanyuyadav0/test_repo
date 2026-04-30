import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const moduleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    module_code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    description: { type: String, trim: true },
    route: { type: String, trim: true },
    icon: { type: String },
    isActive: { type: Boolean, default: true },
    actions: {
      type: [String],
      enum: ['read', 'create', 'update', 'delete', 'manage'],
      default: ['read'],
    },
    order: { type: Number, default: 0 },
    category: { type: String, trim: true },
  },
  { timestamps: true }
);

// Indexes (module_code index comes from unique: true on the field)
moduleSchema.index({ isActive: 1 });
moduleSchema.index({ order: 1 });

// Use default database connection
const dbConnection = getConnection();
const Module = dbConnection.models.Module ||
  dbConnection.model('Module', moduleSchema);

export default Module;
