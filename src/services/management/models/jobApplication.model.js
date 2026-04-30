import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';
import { JOB_APPLICATION_STATUS } from '../../../constants/index.js';

const jobApplicationSchema = new mongoose.Schema(
  {
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Job',
      required: true,
    },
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
    status: {
      type: String,
      enum: [
        JOB_APPLICATION_STATUS.APPLIED,
        JOB_APPLICATION_STATUS.SCREENING,
        JOB_APPLICATION_STATUS.INTERVIEW,
        JOB_APPLICATION_STATUS.ACCEPTED,
        JOB_APPLICATION_STATUS.REJECTED,
        JOB_APPLICATION_STATUS.WITHDRAWN,
      ],
      default: JOB_APPLICATION_STATUS.APPLIED,
    },
    resume: { type: String },
    coverLetter: { type: String },
    appliedAt: { type: Date, default: Date.now },
    reviewedAt: { type: Date },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    notes: { type: String },
    interviewDate: { type: Date },
    interviewNotes: { type: String },
  },
  { timestamps: true }
);

// Compound indexes
jobApplicationSchema.index({ job: 1, user: 1 }, { unique: true });
jobApplicationSchema.index({ company: 1, status: 1 });
jobApplicationSchema.index({ user: 1, status: 1 });
jobApplicationSchema.index({ appliedAt: -1 });

// Use default database connection
const dbConnection = getConnection();
const JobApplication = dbConnection.models.JobApplication ||
  dbConnection.model('JobApplication', jobApplicationSchema);

export default JobApplication;
