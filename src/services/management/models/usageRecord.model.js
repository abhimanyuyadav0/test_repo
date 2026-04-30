import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

/**
 * UsageRecord – tracks usage per entity (company/user) for limit enforcement
 */
const usageRecordSchema = new mongoose.Schema(
  {
    entityType: {
      type: String,
      enum: ['company', 'user'],
      required: true,
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AppProduct',
    },
    metric: {
      type: String,
      enum: ['users', 'storage_mb', 'projects', 'tickets'],
      required: true,
    },
    value: {
      type: Number,
      required: true,
      default: 0,
    },
    period: {
      type: String,
      trim: true,
    },
  },
  { timestamps: true }
);

usageRecordSchema.index({ entityType: 1, entityId: 1, productId: 1, metric: 1 }, { unique: true });
usageRecordSchema.index({ entityType: 1, entityId: 1, metric: 1 });

const dbConnection = getConnection();
const UsageRecord =
  dbConnection.models.UsageRecord || dbConnection.model('UsageRecord', usageRecordSchema);

export default UsageRecord;
