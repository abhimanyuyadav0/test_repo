import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const followSchema = new mongoose.Schema(
  {
    follower: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    following: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound unique index to prevent duplicate follows; prefix supports queries on follower / following
followSchema.index({ follower: 1, following: 1 }, { unique: true });

const dbConnection = getConnection();
const Follow = dbConnection.models.Follow || dbConnection.model('Follow', followSchema);

export default Follow;

