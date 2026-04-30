import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const regularizationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    company: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      required: true,
    },
    date: { type: Date, required: true },
    checkIn: { type: Date },  // Employee's check-in time for this date
    checkOut: { type: Date }, // Employee's check-out time for this date
    reason: { type: String, required: true },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    approverRemarks: { type: String },
  },
  { timestamps: true }
);

regularizationSchema.index({ user: 1, date: 1 }, { unique: true });
regularizationSchema.index({ company: 1, status: 1 });

const dbConnection = getConnection();
const Regularization =
  dbConnection.models.Regularization ||
  dbConnection.model('Regularization', regularizationSchema);

export default Regularization;
