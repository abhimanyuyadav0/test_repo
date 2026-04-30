import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';
import { COMPANY_STATUS } from '../../../constants/index.js';

const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    email: { type: String, trim: true },
    phone: { type: String, trim: true },
    address: { type: String, trim: true },
    industry: { type: String, trim: true },
    size: { type: String, trim: true },
    founded: { type: Date },
    status: {
      type: String,
      enum: [COMPANY_STATUS.PENDING, COMPANY_STATUS.APPROVED, COMPANY_STATUS.REJECTED, COMPANY_STATUS.BLOCKED],
      default: COMPANY_STATUS.PENDING,
    },
    balance: { type: Number, default: 0, min: 0 },
    profileImg: { type: String },
    website: { type: String },
    description: { type: String },
    // White-labeling: Company theme for management portal
    themeName: {
      type: String,
      enum: ['default', 'ocean', 'sunset', 'forest', 'teal', 'orange', 'emerald', 'purple', 'cyan'],
    },
    themeMode: {
      type: String,
      enum: ['light', 'dark', 'system'],
    },
    // Organizational email: company domain (e.g. nmspl.co) for *@domain org emails
    domain: { type: String, trim: true },
    // Official document template assets used for generated employee documents
    documentTemplate: {
      logoUrl: { type: String, trim: true },
      signatureUrl: { type: String, trim: true },
      stampUrl: { type: String, trim: true },
      offerTemplateUrl: { type: String, trim: true },
      offerTemplateName: { type: String, trim: true },
      schemas: [
        {
          id: { type: String, trim: true },
          name: { type: String, trim: true },
          documentType: { type: String, trim: true },
          customDocumentTypeLabel: { type: String, trim: true },
          templateFileUrl: { type: String, trim: true },
          templateFileName: { type: String, trim: true },
          fields: [
            {
              key: { type: String, trim: true },
              label: { type: String, trim: true },
              type: { type: String, trim: true, default: 'text' },
              required: { type: Boolean, default: false },
              placeholder: { type: String, trim: true },
            },
          ],
        },
      ],
      updatedAt: { type: Date },
    },
  },
  {
    timestamps: true,
  }
);

// Indexes (name index comes from unique: true on the field)
companySchema.index({ status: 1 });
companySchema.index({ industry: 1 });

// Use default database connection
const dbConnection = getConnection();
const Company = dbConnection.models.Company ||
  dbConnection.model('Company', companySchema);

export default Company;

