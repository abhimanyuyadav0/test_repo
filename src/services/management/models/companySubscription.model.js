import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const companySubscriptionSchema = new mongoose.Schema(
  {
    company: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      required: true,
      unique: true,
    },
    plan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SubscriptionPlan',
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'cancelled', 'expired'],
      default: 'active',
    },
    startDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    endDate: {
      type: Date,
    },
    autoRenew: {
      type: Boolean,
      default: true,
    },
    paymentMethod: {
      type: String,
    },
    lastPaymentDate: {
      type: Date,
    },
    nextBillingDate: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes (company index comes from unique: true on the field)
companySubscriptionSchema.index({ plan: 1 });
companySubscriptionSchema.index({ status: 1 });
companySubscriptionSchema.index({ endDate: 1 });

// Use default database connection
const dbConnection = getConnection();
const CompanySubscription =
  dbConnection.models.CompanySubscription ||
  dbConnection.model('CompanySubscription', companySubscriptionSchema);

export default CompanySubscription;

