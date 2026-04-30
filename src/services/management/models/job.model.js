import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const jobSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    requirements: { type: String },
    location: { type: String },
    type: {
      type: String,
      enum: ['full-time', 'part-time', 'contract', 'internship', 'remote'],
      default: 'full-time',
    },
    salary: {
      min: { type: Number },
      max: { type: Number },
      currency: { type: String, default: 'USD' },
    },
    company: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      required: true,
    },
    postedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['draft', 'published', 'closed', 'archived'],
      default: 'draft',
    },
    isPublic: { type: Boolean, default: true },
    applicationDeadline: { type: Date },
    experienceLevel: {
      type: String,
      enum: ['entry', 'mid', 'senior', 'executive'],
    },
    skills: [{ type: String }],
    benefits: [{ type: String }],
    views: { type: Number, default: 0 },
    applicationsCount: { type: Number, default: 0 },
  },
  {
    timestamps: true,
  }
);

// Indexes
jobSchema.index({ company: 1, status: 1 });
jobSchema.index({ status: 1, isPublic: 1 });
jobSchema.index({ postedBy: 1 });
jobSchema.index({ createdAt: -1 });
jobSchema.index({ title: 'text', description: 'text' }); // Text search

// Use default database connection
const dbConnection = getConnection();
const Job = dbConnection.models.Job ||
  dbConnection.model('Job', jobSchema);

export default Job;
