import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const subscriptionPlanSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      trim: true,
      lowercase: true,
    },
    /** Legacy: single product. Use includedProducts for bundle plans. */
    appProductId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AppProduct',
    },
    /** Product bundle: which apps are included and their price per user each */
    includedProducts: [
      {
        appProductId: { type: mongoose.Schema.Types.ObjectId, ref: 'AppProduct', required: true },
        pricePerUser: { type: Number, required: true, min: 0 },
      },
    ],
    /** Total price per user per month (sum of includedProducts or legacy price) */
    pricePerUser: {
      type: Number,
      min: 0,
    },
    description: {
      type: String,
      trim: true,
    },
    /** Legacy flat price. Prefer pricePerUser for per-user billing. */
    price: {
      type: Number,
      min: 0,
    },
    currency: {
      type: String,
      default: 'INR',
    },
    billingCycle: {
      type: String,
      enum: ['monthly', 'yearly'],
      default: 'monthly',
    },
    stripePriceId: { type: String, trim: true },
    stripeProductId: { type: String, trim: true },
    limits: {
      maxUsers: { type: Number, default: null },
      maxStorageMB: { type: Number, default: null },
      maxProjects: { type: Number, default: null },
      maxTicketsPerProject: { type: Number, default: null },
    },
    allowedModules: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Module',
      },
    ],
    maxUsers: {
      type: Number,
      default: null,
    },
    maxStorage: {
      type: Number,
      default: null,
    },
    features: [String],
    isActive: {
      type: Boolean,
      default: true,
    },
    isPopular: {
      type: Boolean,
      default: false,
    },
    metadata: { type: mongoose.Schema.Types.Mixed },
  },
  {
    timestamps: true,
  }
);

// Indexes
subscriptionPlanSchema.index({ name: 1 });
subscriptionPlanSchema.index({ appProductId: 1, slug: 1 }, { unique: true, sparse: true });
subscriptionPlanSchema.index({ isActive: 1 });
subscriptionPlanSchema.index({ price: 1 });
subscriptionPlanSchema.index({ pricePerUser: 1 });
subscriptionPlanSchema.index({ appProductId: 1 });
subscriptionPlanSchema.index({ 'includedProducts.appProductId': 1 });

// Use default database connection
const dbConnection = getConnection();
const SubscriptionPlan =
  dbConnection.models.SubscriptionPlan ||
  dbConnection.model('SubscriptionPlan', subscriptionPlanSchema);

export default SubscriptionPlan;
