import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const roleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    description: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
    permissions: [
      {
        module: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Module',
          required: true,
        },
        actions: {
          type: [String],
          enum: ['read', 'create', 'update', 'delete', 'manage'],
          default: ['read'],
        },
      },
    ],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

// Indexes (name index comes from unique: true on the field)
roleSchema.index({ isActive: 1 });

// Use default database connection
const dbConnection = getConnection();
const Role = dbConnection.models.Role ||
  dbConnection.model('Role', roleSchema);

export default Role;
