import Salary from '../models/salary.model.js';
import SalaryCalculation from '../models/salaryCalculation.model.js';
import SalaryTransaction from '../models/salaryTransaction.model.js';
import Company from '../models/company.model.js';
import { User } from '../../../shared/models/index.js';
import Attendance from '../models/attendance.model.js';
import { ROLES } from '../../../shared/utils/constants.js';

/**
 * Get all salaries for company
 */
export const getAllSalaries = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const query = { isActive: true };
    
    // Company users can only see their company's salaries
    if (req.user.role === ROLES.COMPANY) {
      query.company = user.company;
    } else if (req.user.role !== ROLES.SUPERADMIN) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
      });
    }

    const salaries = await Salary.find(query)
      .populate('employee', 'name email')
      .populate('company', 'name')
      .populate('setBy', 'name email')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: salaries,
    });
  } catch (error) {
    console.error('Get all salaries error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching salaries',
      error: error.message,
    });
  }
};

/**
 * Set salary for employee
 */
export const setSalary = async (req, res) => {
  try {
    const {
      employeeId,
      userId,
      companyId,
      baseSalary,
      allowances = {},
      deductions = {},
      currency = 'INR',
      paymentFrequency = 'monthly',
      notes,
    } = req.body;

    // Support both employeeId and userId for backward compatibility
    const targetEmployeeId = employeeId || userId;

    if (!targetEmployeeId || !companyId || !baseSalary) {
      return res.status(400).json({
        success: false,
        message: 'employeeId (or userId), companyId, and baseSalary are required',
      });
    }

    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Check permissions
    if (req.user.role === ROLES.COMPANY && String(user.company) !== String(companyId)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
      });
    }

    // Deactivate old salary
    await Salary.updateMany(
      { employee: targetEmployeeId, company: companyId, isActive: true },
      { isActive: false, endDate: new Date() }
    );

    // Create new salary
    const salary = await Salary.create({
      employee: targetEmployeeId,
      company: companyId,
      baseSalary,
      allowances: {
        housing: allowances.housing || 0,
        transport: allowances.transport || 0,
        medical: allowances.medical || 0,
        other: allowances.other || 0,
      },
      deductions: {
        tax: deductions.tax || 0,
        insurance: deductions.insurance || 0,
        other: deductions.other || 0,
      },
      currency,
      paymentFrequency,
      notes,
      setBy: req.user.userId,
      effectiveDate: new Date(),
    });

    // Update user's salary reference
    await User.findByIdAndUpdate(targetEmployeeId, { salary: salary._id });

    const populatedSalary = await Salary.findById(salary._id)
      .populate('employee', 'name email')
      .populate('company', 'name')
      .populate('setBy', 'name email');

    res.json({
      success: true,
      message: 'Salary set successfully',
      data: populatedSalary,
    });
  } catch (error) {
    console.error('Set salary error:', error);
    res.status(500).json({
      success: false,
      message: 'Error setting salary',
      error: error.message,
    });
  }
};

/**
 * Get employee salary
 */
export const getEmployeeSalary = async (req, res) => {
  try {
    const { userId } = req.params;
    const { company } = req.query;

    const query = { employee: userId, isActive: true };
    if (company) {
      query.company = company;
    }

    const salary = await Salary.findOne(query)
      .populate('employee', 'name email')
      .populate('company', 'name')
      .populate('setBy', 'name email');

    if (!salary) {
      return res.status(404).json({
        success: false,
        message: 'Salary not found',
      });
    }

    res.json({
      success: true,
      data: salary,
    });
  } catch (error) {
    console.error('Get employee salary error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching salary',
      error: error.message,
    });
  }
};

/**
 * Get employee salary history
 */
export const getEmployeeSalaryHistory = async (req, res) => {
  try {
    const { userId } = req.params;
    const { company } = req.query;

    const query = { employee: userId };
    if (company) {
      query.company = company;
    }

    const salaries = await Salary.find(query)
      .populate('employee', 'name email')
      .populate('company', 'name')
      .populate('setBy', 'name email')
      .sort({ effectiveDate: -1 });

    const history = salaries.map((salary) => ({
      _id: salary._id,
      salary: salary.toObject(),
      company: salary.company,
      role: salary.employee.role,
      startDate: salary.effectiveDate,
      endDate: salary.endDate,
      status: salary.isActive ? 'current' : 'previous',
    }));

    res.json({
      success: true,
      data: history,
    });
  } catch (error) {
    console.error('Get employee salary history error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching salary history',
      error: error.message,
    });
  }
};

/**
 * Calculate monthly salary
 */
export const calculateMonthlySalary = async (req, res) => {
  try {
    const { month, year, companyId, employeeId } = req.body;

    if (!month || !year || !companyId) {
      return res.status(400).json({
        success: false,
        message: 'month, year, and companyId are required',
      });
    }

    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Check permissions
    if (req.user.role === ROLES.COMPANY && String(user.company) !== String(companyId)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
      });
    }

    // Get employees to calculate
    const employeeQuery = { company: companyId, role: ROLES.EMPLOYEE, isEmployed: true };
    if (employeeId) {
      employeeQuery._id = employeeId;
    }

    const employees = await User.find(employeeQuery);
    
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59);
    const totalWorkingDays = new Date(year, month, 0).getDate();

    const calculations = [];

    for (const employee of employees) {
      // Get active salary
      const salary = await Salary.findOne({
        employee: employee._id,
        company: companyId,
        isActive: true,
      });

      if (!salary) {
        continue; // Skip if no salary set
      }

      // Get attendance for the month
      const attendances = await Attendance.find({
        user: employee._id,
        date: { $gte: startDate, $lte: endDate },
      });

      const attendanceDays = attendances.filter(a =>
        ['present', 'late', 'regularized', 'wfh', 'on-duty', 'half-day'].includes(a.status)
      ).length;
      const attendancePercentage = (attendanceDays / totalWorkingDays) * 100;

      // Calculate base amounts
      const totalAllowances = Object.values(salary.allowances || {}).reduce(
        (sum, val) => sum + (typeof val === 'number' ? val : 0),
        0
      );
      const totalDeductions = Object.values(salary.deductions || {}).reduce(
        (sum, val) => sum + (typeof val === 'number' ? val : 0),
        0
      );

      // Calculate attendance-based deduction (proportional to base salary)
      const attendanceDeduction = salary.baseSalary * (1 - attendancePercentage / 100);

      const finalSalary = Math.max(0, salary.baseSalary + totalAllowances - totalDeductions - attendanceDeduction);

      // Upsert calculation
      const calculation = await SalaryCalculation.findOneAndUpdate(
        {
          employee: employee._id,
          company: companyId,
          month,
          year,
        },
        {
          salary: salary._id,
          baseSalary: salary.baseSalary,
          allowances: salary.allowances,
          deductions: {
            ...salary.deductions,
            attendance: attendanceDeduction,
          },
          attendanceDays,
          totalWorkingDays,
          attendancePercentage: Math.round(attendancePercentage * 100) / 100,
          finalSalary: Math.round(finalSalary * 100) / 100,
          status: 'pending',
        },
        { upsert: true, new: true }
      ).populate('employee', 'name email').populate('company', 'name');

      calculations.push(calculation);
    }

    res.json({
      success: true,
      message: 'Salary calculation completed',
      data: calculations,
    });
  } catch (error) {
    console.error('Calculate monthly salary error:', error);
    res.status(500).json({
      success: false,
      message: 'Error calculating salary',
      error: error.message,
    });
  }
};

/**
 * Get salary calculations for company
 */
export const getSalaryCalculations = async (req, res) => {
  try {
    const { companyId } = req.params;
    const { month, year } = req.query;

    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Check permissions
    if (req.user.role === ROLES.COMPANY && String(user.company) !== String(companyId)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
      });
    }

    const query = { company: companyId };
    if (month) query.month = parseInt(month);
    if (year) query.year = parseInt(year);

    const calculations = await SalaryCalculation.find(query)
      .populate('employee', 'name email')
      .populate('company', 'name')
      .populate('salary')
      .sort({ year: -1, month: -1, createdAt: -1 });

    res.json({
      success: true,
      data: calculations,
    });
  } catch (error) {
    console.error('Get salary calculations error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching calculations',
      error: error.message,
    });
  }
};

/**
 * Release salary (pay employee)
 */
export const releaseSalary = async (req, res) => {
  try {
    const { calculationId } = req.params;

    const user = await User.findById(req.user.userId);
    if (!user || !user.company) {
      return res.status(404).json({
        success: false,
        message: 'User or company not found',
      });
    }

    const calculation = await SalaryCalculation.findById(calculationId)
      .populate('employee', 'name email')
      .populate('company', 'name');

    if (!calculation) {
      return res.status(404).json({
        success: false,
        message: 'Calculation not found',
      });
    }

    // Check permissions
    if (req.user.role === ROLES.COMPANY && String(calculation.company._id) !== String(user.company)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
      });
    }

    if (calculation.status === 'paid') {
      return res.status(400).json({
        success: false,
        message: 'Salary already paid',
      });
    }

    // Get company balance
    const company = await Company.findById(calculation.company._id);
    if (!company) {
      return res.status(404).json({
        success: false,
        message: 'Company not found',
      });
    }

    if (company.balance < calculation.finalSalary) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient company balance',
      });
    }

    // Update company balance
    const balanceBefore = company.balance;
    company.balance -= calculation.finalSalary;
    await company.save();

    // Update calculation status
    calculation.status = 'paid';
    calculation.paidAt = new Date();
    calculation.releasedBy = req.user.userId;
    await calculation.save();

    // Create transaction record
    await SalaryTransaction.create({
      type: 'salary_release',
      company: company._id,
      amount: calculation.finalSalary,
      balanceBefore,
      balanceAfter: company.balance,
      calculation: calculation._id,
      employee: calculation.employee._id,
      processedBy: req.user.userId,
      status: 'completed',
    });

    // Update employee account balance
    await User.findByIdAndUpdate(calculation.employee._id, {
      $inc: { accountBalance: calculation.finalSalary },
    });

    res.json({
      success: true,
      message: 'Salary released successfully',
      data: calculation,
    });
  } catch (error) {
    console.error('Release salary error:', error);
    res.status(500).json({
      success: false,
      message: 'Error releasing salary',
      error: error.message,
    });
  }
};

/**
 * Bulk release salary
 */
export const releaseBulkSalary = async (req, res) => {
  try {
    const { calculationIds } = req.body;

    if (!calculationIds || !Array.isArray(calculationIds) || calculationIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'calculationIds array is required',
      });
    }

    const user = await User.findById(req.user.userId);
    if (!user || !user.company) {
      return res.status(404).json({
        success: false,
        message: 'User or company not found',
      });
    }

    const calculations = await SalaryCalculation.find({
      _id: { $in: calculationIds },
      status: 'pending',
    }).populate('employee', 'name email').populate('company', 'name');

    if (calculations.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No pending calculations found',
      });
    }

    // Group by company
    const companyGroups = {};
    for (const calc of calculations) {
      const companyId = String(calc.company._id);
      if (!companyGroups[companyId]) {
        companyGroups[companyId] = [];
      }
      companyGroups[companyId].push(calc);
    }

    const results = [];

    for (const [companyId, companyCalcs] of Object.entries(companyGroups)) {
      // Check permissions
      if (req.user.role === ROLES.COMPANY && companyId !== String(user.company)) {
        continue;
      }

      const company = await Company.findById(companyId);
      if (!company) continue;

      const totalAmount = companyCalcs.reduce((sum, calc) => sum + calc.finalSalary, 0);

      if (company.balance < totalAmount) {
        continue; // Skip if insufficient balance
      }

      // Update company balance
      const balanceBefore = company.balance;
      company.balance -= totalAmount;
      await company.save();

      // Update calculations
      const calcIds = companyCalcs.map(c => c._id);
      await SalaryCalculation.updateMany(
        { _id: { $in: calcIds } },
        {
          status: 'paid',
          paidAt: new Date(),
          releasedBy: req.user.userId,
        }
      );

      // Update employee balances
      for (const calc of companyCalcs) {
        await User.findByIdAndUpdate(calc.employee._id, {
          $inc: { accountBalance: calc.finalSalary },
        });
      }

      // Create transaction record
      await SalaryTransaction.create({
        type: 'salary_release_bulk',
        company: company._id,
        amount: totalAmount,
        balanceBefore,
        balanceAfter: company.balance,
        calculations: calcIds,
        processedBy: req.user.userId,
        status: 'completed',
      });

      results.push(...companyCalcs);
    }

    res.json({
      success: true,
      message: 'Salaries released successfully',
      data: results,
    });
  } catch (error) {
    console.error('Bulk release salary error:', error);
    res.status(500).json({
      success: false,
      message: 'Error releasing salaries',
      error: error.message,
    });
  }
};

/**
 * Get company balance
 */
export const getCompanyBalance = async (req, res) => {
  try {
    const { companyId } = req.query;
    
    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const targetCompanyId = companyId || user.company;
    
    if (!targetCompanyId) {
      return res.status(400).json({
        success: false,
        message: 'Company ID is required',
      });
    }

    // Check permissions
    if (req.user.role === ROLES.COMPANY && String(user.company) !== String(targetCompanyId)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
      });
    }

    const company = await Company.findById(targetCompanyId).select('name balance');
    
    if (!company) {
      return res.status(404).json({
        success: false,
        message: 'Company not found',
      });
    }

    res.json({
      success: true,
      data: {
        company: {
          _id: company._id,
          name: company.name,
          balance: company.balance || 0,
        },
      },
    });
  } catch (error) {
    console.error('Get company balance error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching balance',
      error: error.message,
    });
  }
};

/**
 * Add funds to company account
 */
export const addFunds = async (req, res) => {
  try {
    const { amount, paymentMethod, transactionId } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid amount is required',
      });
    }

    const user = await User.findById(req.user.userId);
    if (!user || !user.company) {
      return res.status(404).json({
        success: false,
        message: 'User or company not found',
      });
    }

    // Check permissions - only company admins can add funds
    if (req.user.role !== ROLES.COMPANY && req.user.role !== ROLES.SUPERADMIN) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
      });
    }

    const company = await Company.findById(user.company);
    if (!company) {
      return res.status(404).json({
        success: false,
        message: 'Company not found',
      });
    }

    // Update company balance
    const balanceBefore = company.balance || 0;
    company.balance = (company.balance || 0) + amount;
    await company.save();

    // Create transaction record
    await SalaryTransaction.create({
      type: 'fund_add',
      company: company._id,
      amount,
      balanceBefore,
      balanceAfter: company.balance,
      paymentMethod: paymentMethod || 'bank',
      transactionId: transactionId || `fund_${Date.now()}`,
      processedBy: req.user.userId,
      status: 'completed',
    });

    res.json({
      success: true,
      message: 'Funds added successfully',
      data: {
        company: {
          _id: company._id,
          name: company.name,
          balance: company.balance,
        },
        amount,
      },
    });
  } catch (error) {
    console.error('Add funds error:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding funds',
      error: error.message,
    });
  }
};

/**
 * Get employee account
 */
export const getEmployeeAccount = async (req, res) => {
  try {
    const { employeeId } = req.params;

    const employee = await User.findById(employeeId)
      .select('name email accountBalance')
      .populate('company', 'name');

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: 'Employee not found',
      });
    }

    // Get salary history
    const salaryHistory = await SalaryCalculation.find({
      employee: employeeId,
      status: 'paid',
    })
      .populate('company', 'name')
      .sort({ paidAt: -1 })
      .limit(12);

    res.json({
      success: true,
      data: {
        employee: {
          _id: employee._id,
          name: employee.name,
          email: employee.email,
          accountBalance: employee.accountBalance || 0,
          company: employee.company,
        },
        salaryHistory,
      },
    });
  } catch (error) {
    console.error('Get employee account error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching employee account',
      error: error.message,
    });
  }
};

/**
 * Get salary release history
 */
export const getSalaryReleaseHistory = async (req, res) => {
  try {
    const { page = 1, limit = 10, month, year, companyId } = req.query;

    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const query = {
      type: { $in: ['salary_release', 'salary_release_bulk'] },
    };

    // Filter by company
    if (req.user.role === ROLES.COMPANY) {
      query.company = user.company;
    } else if (companyId) {
      query.company = companyId;
    }

    // Filter by date
    if (month && year) {
      const startDate = new Date(year, month - 1, 1);
      const endDate = new Date(year, month, 0, 23, 59, 59);
      query.createdAt = { $gte: startDate, $lte: endDate };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [transactions, total] = await Promise.all([
      SalaryTransaction.find(query)
        .populate('company', 'name')
        .populate('employee', 'name email')
        .populate('calculation', 'month year finalSalary')
        .populate('calculations', 'month year finalSalary')
        .populate('processedBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      SalaryTransaction.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        transactions,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error('Get salary release history error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching release history',
      error: error.message,
    });
  }
};

