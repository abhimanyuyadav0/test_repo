import mongoose from "mongoose";
import { getConnection } from "../../../database/connection.js";

/**
 * AppProduct – single source of truth for apps (App Switcher, product pages, subscription products).
 * Merges: app catalog (path, icon, color, etc.) + subscription product (pricePerUser, billingEntity).
 */
const appProductSchema = new mongoose.Schema(
  {
    appId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    /** URL for App Switcher / product pages */
    path: {
      type: String,
      trim: true,
      default: "",
    },
    /** Lucide icon key (LayoutGrid, Palette, MessageCircle, etc.) */
    icon: {
      type: String,
      trim: true,
      default: "circle",
    },
    /** Tailwind gradient classes (e.g. from-blue-500 to-cyan-500) */
    color: {
      type: String,
      trim: true,
      default: "",
    },
    /** If true, opens in new tab / external link */
    external: {
      type: Boolean,
      default: true,
    },
    /** Display order in App Switcher and product pages */
    order: {
      type: Number,
      default: 0,
    },
    /** Feature highlights for About/Docs product cards */
    topics: {
      type: [String],
      default: [],
    },
    /** If true, shown on About, Docs, Privacy, Terms product listings */
    showInProductPages: {
      type: Boolean,
      default: true,
    },
    billingEntity: {
      type: String,
      enum: ["user", "company", "both"],
      default: "company",
    },
    isPublic: {
      type: Boolean,
      default: false,
    },
    defaultPlan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SubscriptionPlan",
    },
    /** Price per user per month when included in a plan bundle */
    pricePerUser: {
      type: Number,
      default: 0,
      min: 0,
    },
    /** If true, this app can be included in subscription plan bundles (default: false) */
    includeInSubscription: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
);

appProductSchema.index({ isActive: 1 });

const dbConnection = getConnection();
const AppProduct =
  dbConnection.models.AppProduct ||
  dbConnection.model("AppProduct", appProductSchema);

export default AppProduct;
