import bcrypt from 'bcrypt';
import Company from '../models/company.model.js';
import CompanySubscription from '../models/companySubscription.model.js';
import { User } from '../../../shared/models/index.js';
import { ROLES, COMPANY_STATUS, USER_STATUS } from '../../../constants/index.js';
import { isWithinLimit, getPlanLimit } from '../utils/usageHelpers.js';

const SALT_ROUNDS = 10;

/**
 * Get all companies with filtering and pagination
 */
export const getAllCompanies = async (req, res) => {
  try {
    const { page = 1, limit = 10, status, search } = req.query;
    const query = {};

    // Role-based filtering
    if (req.user) {
      if (req.user.role === ROLES.SUPERADMIN) {
        // Superadmin can see all companies (including unverified) for verification purposes
        // Only filter by status if explicitly provided in query params
        if (status) {
          query.status = status;
        }
        // No status filter = show all companies
      } else if (req.user.role === ROLES.COMPANY || req.user.role === ROLES.ADMIN) {
        // Company admin can see approved companies OR their own company (even if not verified)
        const user = await User.findById(req.user.userId).select('company');
        if (user && user.company) {
          query.$or = [
            { status: COMPANY_STATUS.APPROVED },
            { _id: user.company } // Their own company, regardless of status
          ];
        } else {
          // If no company assigned, only show approved
          query.status = COMPANY_STATUS.APPROVED;
        }
      } else {
        // Other roles can only see approved companies
        query.status = COMPANY_STATUS.APPROVED;
      }
    } else {
      // If not authenticated, only show approved companies
      query.status = COMPANY_STATUS.APPROVED;
    }

    // Search functionality
    if (search) {
      const searchQuery = {
        $or: [
          { name: { $regex: search, $options: 'i' } },
          { industry: { $regex: search, $options: 'i' } },
        ]
      };
      
      // If query already has $or (from company admin logic), combine them
      if (query.$or) {
        query.$and = [
          { $or: query.$or },
          searchQuery
        ];
        delete query.$or;
      } else {
        Object.assign(query, searchQuery);
      }
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [companies, total] = await Promise.all([
      Company.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Company.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        companies,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error('Get all companies error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching companies',
      error: error.message,
    });
  }
};

/**
 * Get company by ID
 */
export const getCompanyById = async (req, res) => {
  try {
    const { id } = req.params;

    const company = await Company.findById(id);

    if (!company) {
      return res.status(404).json({
        success: false,
        message: 'Company not found',
      });
    }

    // Check access permissions
    // If user is not authenticated, only show approved companies
    if (!req.user) {
      if (company.status !== COMPANY_STATUS.APPROVED) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: Company information not available',
        });
      }
    } else {
      // If user is authenticated, check their role
      if (req.user.role !== ROLES.SUPERADMIN && company.status !== COMPANY_STATUS.APPROVED) {
        return res.status(403).json({
          success: false,
          message: 'Access denied',
        });
      }
    }

    res.json({
      success: true,
      data: company,
    });
  } catch (error) {
    console.error('Get company by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching company',
      error: error.message,
    });
  }
};

/**
 * Create new company
 */
export const createCompany = async (req, res) => {
  try {
    const companyData = req.body;

    // Check if company name already exists
    const existingCompany = await Company.findOne({ name: companyData.name });
    if (existingCompany) {
      return res.status(400).json({
        success: false,
        message: 'Company name already exists',
      });
    }

    const company = await Company.create(companyData);

    res.status(201).json({
      success: true,
      message: 'Company created successfully',
      data: company,
    });
  } catch (error) {
    console.error('Create company error:', error);
    res.status(400).json({
      success: false,
      message: 'Error creating company',
      error: error.message,
    });
  }
};

/**
 * Update company
 */
export const updateCompany = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // Only superadmin or company owner can update
    if (req.user.role !== ROLES.SUPERADMIN) {
      const user = await User.findById(req.user.userId);
      if (String(user.company) !== String(id)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied',
        });
      }
    }

    const company = await Company.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    });

    if (!company) {
      return res.status(404).json({
        success: false,
        message: 'Company not found',
      });
    }

    res.json({
      success: true,
      message: 'Company updated successfully',
      data: company,
    });
  } catch (error) {
    console.error('Update company error:', error);
    res.status(400).json({
      success: false,
      message: 'Error updating company',
      error: error.message,
    });
  }
};

/**
 * Approve/reject/block company (superadmin only)
 */
export const updateCompanyStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (![COMPANY_STATUS.APPROVED, COMPANY_STATUS.REJECTED, COMPANY_STATUS.BLOCKED].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status',
      });
    }

    const company = await Company.findByIdAndUpdate(
      id,
      { status },
      { new: true }
    );

    if (!company) {
      return res.status(404).json({
        success: false,
        message: 'Company not found',
      });
    }

    res.json({
      success: true,
      message: `Company ${status} successfully`,
      data: company,
    });
  } catch (error) {
    console.error('Update company status error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating company status',
      error: error.message,
    });
  }
};

/**
 * Get all organization members (for task-deck assignee dropdown)
 */
export const getCompanyMembers = async (req, res) => {
  try {
    const { id } = req.params;

    if (req.user.role !== ROLES.SUPERADMIN) {
      const user = await User.findById(req.user.userId);
      if (String(user?.company) !== String(id)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied',
        });
      }
    }

    const members = await User.find({ company: id })
      .select('_id name email')
      .sort({ name: 1 });

    res.json({
      success: true,
      data: { members },
    });
  } catch (error) {
    console.error('Get company members error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching members',
      error: error.message,
    });
  }
};

/**
 * Get company employees
 */
export const getCompanyEmployees = async (req, res) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 10, role, status } = req.query;

    // Check access
    if (req.user.role !== ROLES.SUPERADMIN) {
      const user = await User.findById(req.user.userId);
      if (String(user.company) !== String(id)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied',
        });
      }
    }

    const query = { company: id, isEmployed: true };
    if (role) query.role = role;
    if (status) query.status = status;

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [employees, total] = await Promise.all([
      User.find(query)
        .select('-password -refreshToken')
        .sort({ joinedAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      User.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        employees,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error('Get company employees error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching employees',
      error: error.message,
    });
  }
};

/**
 * Create a new employee directly (company only).
 * Company must have domain set. Creates user with org email = primary email; user can login immediately.
 */
export const createEmployee = async (req, res) => {
  try {
    const companyId = req.params.id;
    const { name, email, password } = req.body;

    if (!name || !name.trim() || !email || !email.trim() || !password || String(password).trim().length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Name, email (on company domain), and password (min 6 characters) are required',
      });
    }

    const company = await Company.findById(companyId);
    if (!company) {
      return res.status(404).json({
        success: false,
        message: 'Company not found',
      });
    }

    if (!company.domain || !company.domain.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Company domain must be set before creating employees. Set it in Company Profile.',
      });
    }

    const domain = company.domain.trim().toLowerCase();
    const emailLower = email.trim().toLowerCase();
    if (!emailLower.endsWith(`@${domain}`)) {
      return res.status(400).json({
        success: false,
        message: `Email must be on company domain (e.g. *@${domain})`,
      });
    }

    if (req.user.role !== ROLES.SUPERADMIN) {
      const user = await User.findById(req.user.userId);
      if (String(user?.company) !== String(companyId)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied',
        });
      }
    }

    const existingByEmail = await User.findOne({ email: emailLower });
    if (existingByEmail) {
      return res.status(400).json({
        success: false,
        message: 'A user with this email already exists. Use "Link existing user" to add them as employee.',
      });
    }

    const existingByOrgEmail = await User.findOne({ organizationalEmail: emailLower });
    if (existingByOrgEmail) {
      return res.status(400).json({
        success: false,
        message: 'This organizational email is already assigned to another user.',
      });
    }

    if (req.user.role !== ROLES.SUPERADMIN) {
      const subscription = await CompanySubscription.findOne({
        company: companyId,
        status: 'active',
      })
        .populate('plan')
        .lean();
      if (subscription?.plan) {
        const withinLimit = await isWithinLimit(
          'company',
          companyId,
          subscription.plan,
          null,
          'users',
          1
        );
        if (!withinLimit) {
          const limit = getPlanLimit(subscription.plan, 'users');
          return res.status(403).json({
            success: false,
            message: `User limit reached (${limit} users). Upgrade your plan to add more employees.`,
          });
        }
      }
    }

    const hashedPassword = await bcrypt.hash(String(password).trim(), SALT_ROUNDS);
    const employee = new User({
      name: name.trim(),
      email: emailLower,
      password: hashedPassword,
      role: ROLES.EMPLOYEE,
      company: companyId,
      isEmployed: true,
      status: USER_STATUS.APPROVED,
      joinedAt: new Date(),
      organizationalEmail: emailLower,
      organizationalEmailActive: true,
      lastLoginType: 'organizational',
      emailVerified: true,
    });
    await employee.save();

    const created = await User.findById(employee._id)
      .select('-password -refreshToken')
      .populate('company', 'name domain');

    res.status(201).json({
      success: true,
      message: 'Employee created. They can login with the provided email and password.',
      data: created,
    });
  } catch (error) {
    console.error('Create employee error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating employee',
      error: error.message,
    });
  }
};

/**
 * Link an existing Developer Guild user as employee and assign organizational email.
 * Use when the user already has an account (e.g. registered with personal email).
 */
export const linkExistingUserAsEmployee = async (req, res) => {
  try {
    const companyId = req.params.id;
    const { userEmail, organizationalEmail, temporaryPassword } = req.body;

    if (!userEmail || !userEmail.trim() || !organizationalEmail || !organizationalEmail.trim()) {
      return res.status(400).json({
        success: false,
        message: 'User email (to find account) and organizational email are required',
      });
    }

    const company = await Company.findById(companyId);
    if (!company) {
      return res.status(404).json({
        success: false,
        message: 'Company not found',
      });
    }

    if (!company.domain || !company.domain.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Company domain must be set. Set it in Company Profile.',
      });
    }

    const domain = company.domain.trim().toLowerCase();
    const userEmailLower = userEmail.trim().toLowerCase();
    const orgEmailLower = organizationalEmail.trim().toLowerCase();

    if (!orgEmailLower.endsWith(`@${domain}`)) {
      return res.status(400).json({
        success: false,
        message: `Organizational email must be on company domain (e.g. *@${domain})`,
      });
    }

    if (req.user.role !== ROLES.SUPERADMIN) {
      const user = await User.findById(req.user.userId);
      if (String(user?.company) !== String(companyId)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied',
        });
      }
    }

    const existingUser = await User.findOne({ email: userEmailLower }).select('+password');
    if (!existingUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found. They must register on Developer Guild first, or use "Create new employee".',
      });
    }

    if (existingUser.company && String(existingUser.company) !== String(companyId)) {
      return res.status(400).json({
        success: false,
        message: 'User is already an employee of another company.',
      });
    }

    if (String(existingUser.company) === String(companyId) && existingUser.isEmployed) {
      return res.status(400).json({
        success: false,
        message: 'User is already an employee. Use "Assign organizational email" in their profile instead.',
      });
    }

    const orgEmailTaken = await User.findOne({ organizationalEmail: orgEmailLower });
    if (orgEmailTaken && String(orgEmailTaken._id) !== String(existingUser._id)) {
      return res.status(400).json({
        success: false,
        message: 'This organizational email is already assigned to another user.',
      });
    }

    const isAddingEmployee = String(existingUser.company) !== String(companyId) || !existingUser.company;
    if (isAddingEmployee && req.user.role !== ROLES.SUPERADMIN) {
      const subscription = await CompanySubscription.findOne({
        company: companyId,
        status: 'active',
      })
        .populate('plan')
        .lean();
      if (subscription?.plan) {
        const withinLimit = await isWithinLimit(
          'company',
          companyId,
          subscription.plan,
          null,
          'users',
          1
        );
        if (!withinLimit) {
          const limit = getPlanLimit(subscription.plan, 'users');
          return res.status(403).json({
            success: false,
            message: `User limit reached (${limit} users). Upgrade your plan to add more employees.`,
          });
        }
      }
    }

    existingUser.company = companyId;
    existingUser.role = ROLES.EMPLOYEE;
    existingUser.isEmployed = true;
    existingUser.organizationalEmail = orgEmailLower;
    existingUser.organizationalEmailActive = true;
    if (!existingUser.joinedAt) existingUser.joinedAt = new Date();
    if (temporaryPassword && String(temporaryPassword).trim().length >= 6) {
      existingUser.password = await bcrypt.hash(String(temporaryPassword).trim(), SALT_ROUNDS);
    }
    await existingUser.save();

    const updated = await User.findById(existingUser._id)
      .select('-password -refreshToken')
      .populate('company', 'name domain');

    res.json({
      success: true,
      message: 'User linked as employee. They can login with the organizational email.',
      data: updated,
    });
  } catch (error) {
    console.error('Link existing user error:', error);
    res.status(500).json({
      success: false,
      message: 'Error linking user as employee',
      error: error.message,
    });
  }
};

/**
 * Assign organizational email to an employee (company only)
 */
export const assignOrgEmail = async (req, res) => {
  try {
    const companyId = req.params.id;
    const userId = req.params.userId;
    const { email, temporaryPassword } = req.body;

    if (!email || !email.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Email is required',
      });
    }

    const company = await Company.findById(companyId);
    if (!company) {
      return res.status(404).json({
        success: false,
        message: 'Company not found',
      });
    }

    if (!company.domain || !company.domain.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Company domain must be set before assigning organizational email',
      });
    }

    const domain = company.domain.trim().toLowerCase();
    const emailLower = email.trim().toLowerCase();
    if (!emailLower.endsWith(`@${domain}`)) {
      return res.status(400).json({
        success: false,
        message: `Organizational email must be on company domain (e.g. *@${domain})`,
      });
    }

    if (req.user.role !== ROLES.SUPERADMIN) {
      const user = await User.findById(req.user.userId);
      if (String(user?.company) !== String(companyId)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied',
        });
      }
    }

    const employee = await User.findById(userId).select('+password');
    if (!employee) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }
    if (String(employee.company) !== String(companyId)) {
      return res.status(403).json({
        success: false,
        message: 'User is not an employee of this company',
      });
    }

    const existing = await User.findOne({ organizationalEmail: emailLower });
    if (existing && String(existing._id) !== String(userId)) {
      return res.status(400).json({
        success: false,
        message: 'This organizational email is already assigned to another user',
      });
    }

    employee.organizationalEmail = emailLower;
    employee.organizationalEmailActive = true;
    if (temporaryPassword && String(temporaryPassword).trim()) {
      employee.password = await bcrypt.hash(String(temporaryPassword).trim(), SALT_ROUNDS);
    }
    await employee.save();

    const updated = await User.findById(userId)
      .select('-password -refreshToken')
      .populate('company', 'name domain');

    res.json({
      success: true,
      message: 'Organizational email assigned successfully',
      data: updated,
    });
  } catch (error) {
    console.error('Assign org email error:', error);
    res.status(500).json({
      success: false,
      message: 'Error assigning organizational email',
      error: error.message,
    });
  }
};

/**
 * Reset organizational email password (company only)
 */
export const resetOrgPassword = async (req, res) => {
  try {
    const companyId = req.params.id;
    const userId = req.params.userId;
    const { newPassword } = req.body;

    if (!newPassword || String(newPassword).trim().length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password is required (min 6 characters)',
      });
    }

    const company = await Company.findById(companyId);
    if (!company) {
      return res.status(404).json({
        success: false,
        message: 'Company not found',
      });
    }

    if (req.user.role !== ROLES.SUPERADMIN) {
      const user = await User.findById(req.user.userId);
      if (String(user?.company) !== String(companyId)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied',
        });
      }
    }

    const employee = await User.findById(userId).select('+password');
    if (!employee) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }
    if (String(employee.company) !== String(companyId)) {
      return res.status(403).json({
        success: false,
        message: 'User is not an employee of this company',
      });
    }
    if (!employee.organizationalEmail) {
      return res.status(400).json({
        success: false,
        message: 'User does not have an organizational email assigned',
      });
    }

    employee.password = await bcrypt.hash(String(newPassword).trim(), SALT_ROUNDS);
    await employee.save();

    res.json({
      success: true,
      message: 'Organizational password reset successfully',
    });
  } catch (error) {
    console.error('Reset org password error:', error);
    res.status(500).json({
      success: false,
      message: 'Error resetting organizational password',
      error: error.message,
    });
  }
};

/**
 * Deactivate organizational email (when employee leaves)
 */
export const deactivateOrgEmail = async (req, res) => {
  try {
    const companyId = req.params.id;
    const userId = req.params.userId;

    const company = await Company.findById(companyId);
    if (!company) {
      return res.status(404).json({
        success: false,
        message: 'Company not found',
      });
    }

    if (req.user.role !== ROLES.SUPERADMIN) {
      const user = await User.findById(req.user.userId);
      if (String(user?.company) !== String(companyId)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied',
        });
      }
    }

    const employee = await User.findById(userId);
    if (!employee) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }
    if (String(employee.company) !== String(companyId)) {
      return res.status(403).json({
        success: false,
        message: 'User is not an employee of this company',
      });
    }
    if (!employee.organizationalEmail) {
      return res.status(400).json({
        success: false,
        message: 'User does not have an organizational email assigned',
      });
    }

    employee.organizationalEmailActive = false;
    await employee.save();

    const updated = await User.findById(userId)
      .select('-password -refreshToken')
      .populate('company', 'name domain');

    res.json({
      success: true,
      message: 'Organizational email deactivated successfully',
      data: updated,
    });
  } catch (error) {
    console.error('Deactivate org email error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deactivating organizational email',
      error: error.message,
    });
  }
};

