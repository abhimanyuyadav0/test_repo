import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

/**
 * Ticket status is flexible – validated in controller against project.boardColumns or default enums.
 * No schema enum so users can add custom columns per project.
 */
const ticketSchema = new mongoose.Schema(
  {
    /** Jira-style code: PROJECTKEY-1, PROJECTKEY-2, etc. (project-wise sequence) */
    code: { type: String, trim: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    category: {
      type: String,
      enum: ['technical', 'billing', 'account', 'feature', 'bug', 'other'],
      default: 'other',
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
    },
    status: {
      type: String,
      default: 'open',
    },
    progress: { type: String, default: '' },
    messages: [
      {
        sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        text: { type: String, required: true },
        attachments: [{ type: String }],
        createdAt: { type: Date, default: Date.now },
        isActivity: { type: Boolean, default: false },
        performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      },
    ],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company' },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project' },
    /** Parent ticket for sub-tasks (Jira-style) */
    parent: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket' },
    /** Lateral links between tickets in the same project */
    relatedTickets: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Ticket' }],
    startDate: { type: Date },
    dueDate: { type: Date },
    labels: [{ type: String, trim: true }],
    workLogs: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        timeSpentMinutes: { type: Number, required: true, min: 1 },
        comment: { type: String, trim: true, default: '' },
        loggedAt: { type: Date, default: Date.now },
      },
    ],
    resolvedAt: { type: Date },
    closedAt: { type: Date },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

ticketSchema.index({ status: 1, priority: 1 });
ticketSchema.index({ createdBy: 1, status: 1 });
ticketSchema.index({ assignedTo: 1, status: 1 });
ticketSchema.index({ company: 1, status: 1 });
ticketSchema.index({ project: 1, status: 1 });
ticketSchema.index({ parent: 1 });
ticketSchema.index({ createdAt: -1 });

const dbConnection = getConnection();
const Ticket = dbConnection.models.Ticket ||
  dbConnection.model('Ticket', ticketSchema);

export default Ticket;
