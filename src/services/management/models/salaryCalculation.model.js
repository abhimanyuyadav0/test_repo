import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const salaryCalculationSchema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    salary: { type: mongoose.Schema.Types.ObjectId, ref: 'Salary', required: true },
    month: { type: Number, required: true, min: 1, max: 12 },
    year: { type: Number, required: true },
    baseSalary: { type: Number, required: true, min: 0 },
    allowances: {
      housing: { type: Number, default: 0 },
      transport: { type: Number, default: 0 },
      medical: { type: Number, default: 0 },
      other: { type: Number, default: 0 },
    },
    deductions: {
      tax: { type: Number, default: 0 },
      insurance: { type: Number, default: 0 },
      other: { type: Number, default: 0 },
      attendance: { type: Number, default: 0 }, // Attendance-based deduction
    },
    attendanceDays: { type: Number, default: 0 },
    totalWorkingDays: { type: Number, default: 0 },
    attendancePercentage: { type: Number, default: 100 },
    finalSalary: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['pending', 'paid', 'cancelled'],
      default: 'pending',
    },
    paidAt: { type: Date },
    releasedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    notes: { type: String },
  },
  {
    timestamps: true,
  }
);

// Indexes
salaryCalculationSchema.index({ employee: 1, company: 1, month: 1, year: 1 }, { unique: true });
salaryCalculationSchema.index({ company: 1, month: 1, year: 1, status: 1 });
salaryCalculationSchema.index({ status: 1 });

const dbConnection = getConnection();
const SalaryCalculation = dbConnection.models.SalaryCalculation ||
  dbConnection.model('SalaryCalculation', salaryCalculationSchema);

export default SalaryCalculation;
