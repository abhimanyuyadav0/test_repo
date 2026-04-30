import mongoose from 'mongoose';
import { getConnection } from '../../database/connection.js';
import { ROLES, USER_STATUS, KYC_STATUS } from '../utils/constants.js';

const userSchema = new mongoose.Schema(
  {
    // Basic Information
    firstName: { type: String, trim: true },
    lastName: { type: String, trim: true },
    name: { type: String, trim: true }, // For backward compatibility
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false }, // Don't return password by default
    mobile: { type: String, trim: true },
    secMobile: { type: String, trim: true },
    profileImg: { type: String },
    themeKey: { type: String, default: 'blue' },
    // User-specific theme customizations
    themeCustomizations: {
      themeName: { type: String }, // Base theme name (e.g., 'sunset', 'teal')
      mode: { type: String, enum: ['light', 'dark'], default: 'dark' },
      // Color overrides - user can customize individual colors
      colors: {
        primary: { type: String },
        secondary: { type: String },
        accent: { type: String },
        backgroundBase: { type: String },
        backgroundSurface: { type: String },
        textPrimary: { type: String },
        textSecondary: { type: String },
      },
    },

    // Address Information
    address: {
      fullAddress: { type: String },
      landmark: { type: String },
      city: { type: String, ref: 'City' },
      location: {
        latitude: { type: Number },
        longitude: { type: Number },
      },
      postalCode: { type: String },
      country: { type: String, default: 'India' },
    },

    // Role and Permissions
    role: {
      type: String,
      enum: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.COMPANY, ROLES.EMPLOYEE, ROLES.USER],
      default: ROLES.USER,
      required: true,
    },
    roleRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Role' }, // For widget app role reference
    customRole: { type: String },
    assigned_modules: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Module' }],

    // Company/Organization
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company' },
    status: {
      type: String,
      enum: [USER_STATUS.PENDING, USER_STATUS.APPROVED, USER_STATUS.REJECTED, USER_STATUS.ACTIVE, USER_STATUS.INACTIVE],
      default: USER_STATUS.PENDING,
    },
    isEmployed: { type: Boolean, default: false },
    joinedAt: { type: Date },
    experience: [
      {
        company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company' },
        companyName: String,
        role: String,
        startDate: Date,
        endDate: Date,
      },
    ],

    // Financial Information
    salary: { type: mongoose.Schema.Types.ObjectId, ref: 'Salary' },
    accountBalance: { type: Number, default: 0, min: 0 },
    subscription: {
      type: String,
      enum: ['Basic', 'Standard', 'Premium'],
      default: 'Basic',
    },

    // KYC and Verification
    kycDetails: [
      {
        verified: {
          type: String,
          enum: [KYC_STATUS.VERIFIED, KYC_STATUS.PENDING, KYC_STATUS.REJECTED],
          default: KYC_STATUS.PENDING,
        },
        adhaarNo: { type: String },
        adhaarFrontImg: { type: String },
        adhaarbackImg: { type: String },
      },
    ],
    bankDetails: [
      {
        verified: {
          type: String,
          enum: [KYC_STATUS.VERIFIED, KYC_STATUS.PENDING, KYC_STATUS.REJECTED],
          default: KYC_STATUS.PENDING,
        },
        bankName: { type: String },
        accountNumber: { type: String },
        ifsc: { type: String },
        accountHolderName: { type: String },
      },
    ],

    // Organizational (internal) email – assigned by company, e.g. john@company.domain
    organizationalEmail: { type: String, lowercase: true, trim: true },
    organizationalEmailActive: { type: Boolean, default: true },
    personalEmail: { type: String, lowercase: true, trim: true },
    // Last login context: which identity was used (for accessType in /me)
    lastLoginType: { type: String, enum: ['organizational', 'personal'], default: 'personal' },

    // Authentication
    refreshToken: { type: String, select: false },
    emailVerified: { type: Boolean, default: false },
    emailVerificationToken: { type: String, select: false },
    emailVerificationExpires: { type: Date, select: false },
    lastLogin: { type: Date },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes for performance (email index comes from unique: true on the field)
userSchema.index({ organizationalEmail: 1 });
userSchema.index({ role: 1 });
userSchema.index({ company: 1 });
userSchema.index({ status: 1 });
userSchema.index({ isEmployed: 1 });

// Virtual for full name
userSchema.virtual('fullName').get(function () {
  if (this.firstName && this.lastName) {
    return `${this.firstName} ${this.lastName}`;
  }
  return this.name || this.email;
});

// Method to check if user has module access
userSchema.methods.hasModuleAccess = async function (moduleCode) {
  if (this.role === ROLES.SUPERADMIN) return true;
  
  // Check if module is assigned to user
  const isAssigned = this.assigned_modules?.some(
    (m) => String(m._id) === String(moduleCode)
  );
  
  return isAssigned;
};

// Method to get user without sensitive data
userSchema.methods.toSafeObject = function () {
  const user = this.toObject();
  delete user.password;
  delete user.refreshToken;
  return user;
};

// Use shared database connection (can be configured per app)
const dbConnection = getConnection();
const User = dbConnection.models.User || dbConnection.model('User', userSchema);

export { User as UserModel };
