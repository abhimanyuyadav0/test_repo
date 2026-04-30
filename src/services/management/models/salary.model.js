import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const salarySchema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    baseSalary: { type: Number, required: true, min: 0 },
    allowances: {
      housing: { type: Number, default: 0, min: 0 },
      transport: { type: Number, default: 0, min: 0 },
      medical: { type: Number, default: 0, min: 0 },
      other: { type: Number, default: 0, min: 0 },
    },
    deductions: {
      tax: { type: Number, default: 0, min: 0 },
      insurance: { type: Number, default: 0, min: 0 },
      other: { type: Number, default: 0, min: 0 },
    },
    currency: { type: String, default: 'INR', enum: ['USD', 'EUR', 'GBP', 'INR'] },
    paymentFrequency: {
      type: String,
      enum: ['monthly', 'bi-weekly', 'weekly', 'yearly'],
      default: 'monthly',
    },
    effectiveDate: { type: Date, default: Date.now },
    endDate: { type: Date },
    isActive: { type: Boolean, default: true },
    notes: { type: String },
    setBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
  }
);

// Calculate net salary virtual
salarySchema.virtual('netSalary').get(function() {
  const totalAllowances = Object.values(this.allowances || {}).reduce(
    (sum, val) => sum + (typeof val === 'number' ? val : 0),
    0
  );
  const totalDeductions = Object.values(this.deductions || {}).reduce(
    (sum, val) => sum + (typeof val === 'number' ? val : 0),
    0
  );
  return this.baseSalary + totalAllowances - totalDeductions;
});

salarySchema.set('toJSON', { virtuals: true });
salarySchema.set('toObject', { virtuals: true });

// Indexes
salarySchema.index({ employee: 1, company: 1, isActive: 1 });
salarySchema.index({ company: 1, isActive: 1 });
salarySchema.index({ effectiveDate: 1 });

const dbConnection = getConnection();
const Salary = dbConnection.models.Salary ||
  dbConnection.model('Salary', salarySchema);

export default Salary;
