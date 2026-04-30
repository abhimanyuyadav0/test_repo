import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const attendanceSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    date: { type: Date, required: true },
    sessions: [
      {
        checkIn: { type: Date, required: true },
        checkOut: { type: Date },
        location: {
          latitude: { type: Number },
          longitude: { type: Number },
        },
        notes: { type: String },
      },
    ],
    status: {
      type: String,
      enum: ['present', 'absent', 'half-day', 'leave', 'holiday', 'late', 'wfh', 'regularized', 'on-duty', 'compensatory', 'incomplete'],
      default: 'present',
    },
    totalHours: { type: Number, default: 0 },
    company: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
    },
    remarks: { type: String },
  },
  { timestamps: true }
);

// Compound unique index
attendanceSchema.index({ user: 1, date: 1 }, { unique: true });
attendanceSchema.index({ company: 1, date: 1 });
attendanceSchema.index({ status: 1, date: 1 });

// Use default database connection
const dbConnection = getConnection();
const Attendance = dbConnection.models.Attendance ||
  dbConnection.model('Attendance', attendanceSchema);

export default Attendance;

