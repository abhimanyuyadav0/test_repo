import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

const salaryTransactionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['fund_add', 'salary_release', 'salary_release_bulk', 'refund'],
      required: true,
    },
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    amount: { type: Number, required: true },
    balanceBefore: { type: Number, required: true },
    balanceAfter: { type: Number, required: true },
    paymentMethod: { type: String, enum: ['card', 'bank', 'wallet'] },
    transactionId: { type: String },
    calculation: { type: mongoose.Schema.Types.ObjectId, ref: 'SalaryCalculation' },
    calculations: [{ type: mongoose.Schema.Types.ObjectId, ref: 'SalaryCalculation' }],
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['pending', 'completed', 'failed'],
      default: 'completed',
    },
    notes: { type: String },
  },
  {
    timestamps: true,
  }
);

// Indexes
salaryTransactionSchema.index({ company: 1, createdAt: -1 });
salaryTransactionSchema.index({ type: 1, createdAt: -1 });
salaryTransactionSchema.index({ transactionId: 1 });

const dbConnection = getConnection();
const SalaryTransaction = dbConnection.models.SalaryTransaction ||
  dbConnection.model('SalaryTransaction', salaryTransactionSchema);

export default SalaryTransaction;
