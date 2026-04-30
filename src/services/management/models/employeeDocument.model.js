import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const employeeDocumentSchema = new mongoose.Schema(
  {
    company: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      required: true,
    },
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    documentType: {
      type: String,
      enum: ['offer_letter', 'joining_letter', 'payslip', 'experience_letter', 'other'],
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    issueDate: {
      type: Date,
      required: true,
    },
    issuedBy: {
      type: String,
      required: true,
      trim: true,
    },
    hasSignature: {
      type: Boolean,
      default: true,
    },
    hasStamp: {
      type: Boolean,
      default: true,
    },
    templateLogoUrl: {
      type: String,
      trim: true,
      default: '',
    },
    templateSignatureUrl: {
      type: String,
      trim: true,
      default: '',
    },
    templateStampUrl: {
      type: String,
      trim: true,
      default: '',
    },
    templateFileUrl: {
      type: String,
      trim: true,
      default: '',
    },
    templateFileName: {
      type: String,
      trim: true,
      default: '',
    },
    variables: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    schemaId: {
      type: String,
      trim: true,
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

employeeDocumentSchema.index({ company: 1, employee: 1, createdAt: -1 });
employeeDocumentSchema.index({ company: 1, employee: 1, documentType: 1, deletedAt: 1 });

const dbConnection = getConnection();
const EmployeeDocument =
  dbConnection.models.EmployeeDocument ||
  dbConnection.model('EmployeeDocument', employeeDocumentSchema);

export default EmployeeDocument;
