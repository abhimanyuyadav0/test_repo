import SalaryTransaction from '../models/salaryTransaction.model.js';
import Company from '../models/company.model.js';
import { ROLES } from '../../../constants/index.js';

const mapTxForGuildadmin = (tx) => {
  const statusMap = {
    completed: 'success',
    pending: 'pending',
    failed: 'failed',
  };
  const verificationMap = {
    completed: 'verified',
    pending: 'pending',
    failed: 'rejected',
  };
  const paymentMap = {
    card: 'razorpay-api',
    bank: 'razorpay-link',
    wallet: 'razorpay-api',
  };

  const calc = tx.calculation;
  const planName = calc?.month && calc?.year ? `Salary ${calc.month}/${calc.year}` : tx.type;

  return {
    _id: tx._id,
    transactionId: tx.transactionId || String(tx._id),
    amount: tx.amount || 0,
    currency: 'INR',
    status: statusMap[tx.status] || 'pending',
    verificationStatus: verificationMap[tx.status] || 'pending',
    paymentMethod: paymentMap[tx.paymentMethod] || 'razorpay-api',
    planName,
    billingInfo: {
      companyName: tx.company?.name || 'N/A',
      email: tx.company?.email || 'N/A',
    },
    createdAt: tx.createdAt,
    notes: tx.notes || '',
  };
};

/**
 * GET /api/transactions
 * Guildadmin transaction list endpoint.
 */
export const getTransactions = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      verificationStatus,
      paymentMethod,
      search,
    } = req.query;

    const query = {
      type: { $in: ['fund_add', 'salary_release', 'salary_release_bulk'] },
    };

    // Restrict company role to own transactions.
    if (req.user?.role === ROLES.COMPANY && req.user?.company) {
      query.company = req.user.company;
    }

    const normalizedStatus =
      status === 'success'
        ? 'completed'
        : status === 'failed'
          ? 'failed'
          : status === 'pending'
            ? 'pending'
            : undefined;

    const normalizedVerification =
      verificationStatus === 'verified'
        ? 'completed'
        : verificationStatus === 'rejected'
          ? 'failed'
          : verificationStatus === 'pending'
            ? 'pending'
            : undefined;

    if (normalizedStatus) query.status = normalizedStatus;
    if (normalizedVerification) query.status = normalizedVerification;

    if (paymentMethod) {
      const pmMap = {
        'razorpay-api': ['card', 'wallet'],
        'razorpay-link': ['bank'],
      };
      query.paymentMethod = { $in: pmMap[paymentMethod] || ['card', 'bank', 'wallet'] };
    }

    if (search) {
      // Search by transactionId and company name.
      const companyMatches = await Company.find(
        { name: { $regex: String(search), $options: 'i' } },
        { _id: 1 }
      ).lean();
      const companyIds = companyMatches.map((c) => c._id);
      query.$or = [
        { transactionId: { $regex: String(search), $options: 'i' } },
        ...(companyIds.length ? [{ company: { $in: companyIds } }] : []),
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 10);
    const skip = (pageNum - 1) * limitNum;

    const [rows, totalDocs] = await Promise.all([
      SalaryTransaction.find(query)
        .populate('company', 'name email')
        .populate('calculation', 'month year finalSalary')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      SalaryTransaction.countDocuments(query),
    ]);

    const data = rows.map(mapTxForGuildadmin);
    const totalPages = Math.max(1, Math.ceil(totalDocs / limitNum));

    res.json({
      success: true,
      data: {
        data,
        pagination: {
          totalPages,
          currentPage: pageNum,
          totalDocs,
          hasPrev: pageNum > 1,
          hasNext: pageNum < totalPages,
        },
      },
    });
  } catch (error) {
    console.error('Get transactions error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching transactions',
      error: error.message,
    });
  }
};

/**
 * GET /api/transactions/stats
 * Guildadmin transaction dashboard stats.
 */
export const getTransactionStats = async (req, res) => {
  try {
    const query = {
      type: { $in: ['fund_add', 'salary_release', 'salary_release_bulk'] },
    };

    if (req.user?.role === ROLES.COMPANY && req.user?.company) {
      query.company = req.user.company;
    }

    const [overview] = await SalaryTransaction.aggregate([
      { $match: query },
      {
        $group: {
          _id: null,
          totalTransactions: { $sum: 1 },
          totalAmount: { $sum: '$amount' },
          pendingVerification: {
            $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] },
          },
          successTransactions: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
          },
        },
      },
    ]);

    res.json({
      success: true,
      data: {
        data: {
          overview: {
            totalTransactions: overview?.totalTransactions || 0,
            totalAmount: overview?.totalAmount || 0,
            pendingVerification: overview?.pendingVerification || 0,
            successTransactions: overview?.successTransactions || 0,
          },
        },
      },
    });
  } catch (error) {
    console.error('Get transaction stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching transaction stats',
      error: error.message,
    });
  }
};

/**
 * PATCH /api/transactions/:id/verify
 * Approve/reject transaction verification.
 */
export const verifyTransaction = async (req, res) => {
  try {
    const { id } = req.params;
    const { action = 'approve', notes = '' } = req.body || {};

    const nextStatus = action === 'reject' ? 'failed' : 'completed';

    const updated = await SalaryTransaction.findByIdAndUpdate(
      id,
      {
        $set: {
          status: nextStatus,
          notes,
        },
      },
      { new: true }
    )
      .populate('company', 'name email')
      .populate('calculation', 'month year finalSalary')
      .lean();

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found',
      });
    }

    res.json({
      success: true,
      message: 'Transaction verification updated',
      data: mapTxForGuildadmin(updated),
    });
  } catch (error) {
    console.error('Verify transaction error:', error);
    res.status(400).json({
      success: false,
      message: 'Error verifying transaction',
      error: error.message,
    });
  }
};

