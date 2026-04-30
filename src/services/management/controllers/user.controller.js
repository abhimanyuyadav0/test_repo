import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User } from '../../../shared/models/index.js';
import { ROLES, USER_STATUS, COMPANY_STATUS } from '../../../constants/index.js';
import { getUserCurrentTheme } from '../../../shared/utils/theme.helper.js';
import { env } from '../../../shared/config/env.js';
import {
  generateVerificationToken,
  sendVerificationEmail,
} from '../../../shared/services/email.service.js';

const SALT_ROUNDS = 10;
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'your_refresh_secret_here';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1d';
const JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

/**
 * Generate JWT access token (uses same env.jwtSecret as auth middleware for verification)
 */
const generateAccessToken = (payload) => {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: JWT_EXPIRES_IN });
};

/**
 * Generate JWT refresh token
 */
const generateRefreshToken = (payload) => {
  return jwt.sign(payload, JWT_REFRESH_SECRET, { expiresIn: JWT_REFRESH_EXPIRES_IN });
};

/**
 * Register a new user
 */
export const registerUser = async (req, res) => {
  try {
    const {
      firstName,
      lastName,
      name,
      email,
      password,
      mobile,
      role,
      companyName,
      subscription,
      roleId, // For widget app compatibility
    } = req.body;

    // Validation
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required',
      });
    }

    // No direct registration as company or employee
    if (role === ROLES.COMPANY || role === ROLES.EMPLOYEE) {
      return res.status(400).json({
        success: false,
        message:
          'Direct registration as company or employee is not allowed. Companies create employees from Employee Management. Company accounts are created by administrators.',
      });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email }).exec();
    if (existingUser) {
      if (existingUser.emailVerified === true) {
        return res.status(400).json({
          success: false,
          message: 'User with this email already exists',
        });
      }
      // Not verified – resend verification email
      const verificationToken = generateVerificationToken();
      existingUser.emailVerificationToken = verificationToken;
      existingUser.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
      await existingUser.save();
      await sendVerificationEmail(
        email,
        verificationToken,
        existingUser.name || existingUser.fullName
      );
      return res.status(200).json({
        success: true,
        message: 'Verification email resent. Please check your inbox.',
        data: {
          user: {
            id: existingUser._id,
            name: existingUser.name || existingUser.fullName,
            email: existingUser.email,
            role: existingUser.role,
            emailVerified: false,
          },
        },
      });
    }

    // Company registration is disabled - companies are created by admins
    if (role === ROLES.COMPANY && companyName) {
      const Company = (await import('../models/company.model.js')).default;
      const existingCompany = await Company.findOne({ name: companyName });
      if (existingCompany) {
        return res.status(400).json({
          success: false,
          message: 'Company name already exists',
        });
      }

      // Create company
      const company = new Company({ name: companyName });
      await company.save();

      // Create user linked to company
      const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
      const verificationToken = generateVerificationToken();
      const user = new User({
        name: companyName,
        email,
        password: hashedPassword,
        role: ROLES.COMPANY,
        company: company._id,
        status: USER_STATUS.PENDING,
        emailVerified: false,
        emailVerificationToken: verificationToken,
        emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });
      await user.save();
      await sendVerificationEmail(email, verificationToken, companyName);

      return res.status(201).json({
        success: true,
        message: 'Company and user registered successfully',
        data: {
          user: {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            emailVerified: false,
          },
        },
      });
    }

    // Regular user registration – only role "user" is allowed for public sign-up
    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    const userData = {
      email,
      password: hashedPassword,
      role: ROLES.USER,
      subscription: subscription || 'Basic',
      status: USER_STATUS.PENDING,
    };

    // Add name fields
    if (firstName && lastName) {
      userData.firstName = firstName;
      userData.lastName = lastName;
      userData.name = `${firstName} ${lastName}`;
    } else if (name) {
      userData.name = name;
    }

    if (mobile) userData.mobile = mobile;
    if (roleId) userData.roleRef = roleId;

    const verificationToken = generateVerificationToken();
    userData.emailVerified = false;
    userData.emailVerificationToken = verificationToken;
    userData.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const user = new User(userData);
    await user.save();
    await sendVerificationEmail(email, verificationToken, userData.name);

    res.status(201).json({
      success: true,
      message: 'User registered successfully. Please check your email to verify your account.',
      data: {
        user: {
          id: user._id,
          name: user.name || user.fullName,
          email: user.email,
          role: user.role,
          emailVerified: false,
        },
      },
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Error registering user',
      error: error.message,
    });
  }
};

/**
 * Login user
 */
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required',
      });
    }

    const emailLower = email.toLowerCase().trim();
    // Find user by primary email or organizational email
    const user = await User.findOne({
      $or: [{ email: emailLower }, { organizationalEmail: emailLower }],
    })
      .select('+password')
      .populate('company');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    // Check if user is active
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Account is inactive. Please contact administrator.',
      });
    }

    // Verify password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    // Block superadmin from logging in via management portal; they must use Guild Admin
    const clientHeader = (req.headers['x-client'] || '').toLowerCase();
    if (clientHeader === 'management' && user.role === ROLES.SUPERADMIN) {
      return res.status(403).json({
        success: false,
        message: 'Invalid credentials.',
      });
    }

    // Check company status for company/employee roles
    if (user.role !== ROLES.SUPERADMIN && user.company) {
      if (user.company.status !== COMPANY_STATUS.APPROVED) {
        return res.status(403).json({
          success: false,
          message: 'Your company is not approved yet',
        });
      }
    }

    // Determine access type: login with org email (and active) => organizational
    const isOrgEmailLogin =
      user.organizationalEmail &&
      emailLower === (user.organizationalEmail || '').toLowerCase() &&
      user.organizationalEmailActive !== false;
    const accessType = isOrgEmailLogin ? 'organizational' : 'personal';
    user.lastLoginType = accessType;
    user.lastLogin = new Date();

    // Generate tokens
    const tokenPayload = {
      userId: user._id,
      email: user.email,
      role: user.role,
      company: user.company?._id,
      accessType,
    };

    const accessToken = generateAccessToken(tokenPayload);
    const refreshToken = generateRefreshToken(tokenPayload);

    // Save refresh token and lastLoginType to user
    user.refreshToken = refreshToken;
    await user.save();

    const companyObj = user.company && typeof user.company.toObject === 'function' ? user.company.toObject() : user.company;

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        token: accessToken,
        refreshToken,
        user: {
          id: user._id,
          name: user.name || user.fullName,
          email: user.email,
          role: user.role,
          company: user.company?._id,
          companyDomain: companyObj?.domain,
          isEmployed: user.isEmployed,
          status: user.status,
          emailVerified: user.emailVerified ?? false,
          organizationalEmail: user.organizationalEmail,
          organizationalEmailActive: user.organizationalEmailActive,
          personalEmail: user.personalEmail,
          loginWithOrgEmail: accessType === 'organizational',
          accessType,
        },
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Error logging in',
      error: error.message,
    });
  }
};

/**
 * Verify email with token
 */
export const verifyEmail = async (req, res) => {
  try {
    const rawToken = req.query.token;
    const token = typeof rawToken === 'string' ? rawToken.trim() : rawToken;

    if (!token) {
      return res.status(400).json({
        success: false,
        message: 'Verification token is required',
      });
    }

    let user = await User.findOne({
      emailVerificationToken: token,
      emailVerificationExpires: { $gt: new Date() },
    })
      .select('+emailVerificationToken +emailVerificationExpires')
      .exec();

    if (!user) {
      // Check if token exists but expired (helps with clearer error)
      const expiredUser = await User.findOne({ emailVerificationToken: token })
        .select('+emailVerificationToken')
        .lean()
        .exec();
      if (expiredUser) {
        return res.status(400).json({
          success: false,
          message: 'Verification link has expired. Please request a new verification email from your profile.',
        });
      }
      return res.status(400).json({
        success: false,
        message: 'Invalid verification token. Please request a new verification email.',
      });
    }

    user.emailVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationExpires = undefined;
    await user.save();

    res.json({
      success: true,
      message: 'Email verified successfully',
      data: {
        user: {
          id: user._id,
          email: user.email,
          emailVerified: true,
        },
      },
    });
  } catch (error) {
    console.error('Verify email error:', error);
    res.status(500).json({
      success: false,
      message: 'Error verifying email',
      error: error.message,
    });
  }
};

/**
 * Resend verification email (authenticated)
 */
export const resendVerificationEmail = async (req, res) => {
  try {
    const userId = req.user.userId;

    const user = await User.findById(userId)
      .select('+emailVerificationToken +emailVerificationExpires')
      .exec();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    if (user.emailVerified) {
      return res.status(400).json({
        success: false,
        message: 'Email is already verified',
      });
    }

    const verificationToken = generateVerificationToken();
    user.emailVerificationToken = verificationToken;
    user.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save();

    await sendVerificationEmail(user.email, verificationToken, user.name || user.fullName);

    res.json({
      success: true,
      message: 'Verification email sent. Please check your inbox.',
    });
  } catch (error) {
    console.error('Resend verification email error:', error);
    res.status(500).json({
      success: false,
      message: 'Error sending verification email',
      error: error.message,
    });
  }
};

/**
 * Refresh access token
 */
export const refreshToken = async (req, res) => {
  try {
    const { refreshToken: token } = req.body;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Refresh token is required',
      });
    }

    // Verify refresh token
    let decoded;
    try {
      decoded = jwt.verify(token, JWT_REFRESH_SECRET);
    } catch (error) {
      return res.status(403).json({
        success: false,
        message: 'Invalid or expired refresh token',
      });
    }

    // Find user and verify refresh token matches
    const user = await User.findById(decoded.userId).select('+refreshToken');
    if (!user || user.refreshToken !== token) {
      return res.status(403).json({
        success: false,
        message: 'Invalid refresh token',
      });
    }

    // Preserve accessType from last login (or default personal)
    const accessType = user.lastLoginType || decoded.accessType || 'personal';

    // Generate new access token
    const tokenPayload = {
      userId: user._id,
      email: user.email,
      role: user.role,
      company: user.company?._id,
      accessType,
    };

    const newAccessToken = generateAccessToken(tokenPayload);

    res.json({
      success: true,
      data: {
        token: newAccessToken,
      },
    });
  } catch (error) {
    console.error('Refresh token error:', error);
    res.status(500).json({
      success: false,
      message: 'Error refreshing token',
      error: error.message,
    });
  }
};

/**
 * Get current user profile
 */
export const getCurrentUser = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId)
      .populate('company')
      .populate('assigned_modules', 'name module_code route isActive')
      .populate('roleRef')
      .select('-password -refreshToken');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Get subscription and entitlements (if applicable)
    let subscription = null;
    let entitlements = {
      allowedModules: [],
      allowedRoutes: [],
      featureFlags: [],
    };

    // Superadmin gets all access
    if (user.role === ROLES.SUPERADMIN) {
      const Module = (await import('../models/module.model.js')).default;
      const allModules = await Module.find({ isActive: true }).select('name module_code route');
      entitlements.allowedModules = allModules.map((m) => ({
        _id: m._id,
        module_code: m.module_code,
        name: m.name,
        route: m.route,
      }));
      entitlements.allowedRoutes = ['all'];
      entitlements.featureFlags = ['ALL'];
    } else if (user.company) {
      // Get company subscription and entitlements
      const CompanySubscription = (await import('../models/companySubscription.model.js')).default;
      const Module = (await import('../models/module.model.js')).default;

      const companySubscription = await CompanySubscription.findOne({
        company: user.company,
        status: 'active',
      }).populate({
        path: 'plan',
        populate: {
          path: 'allowedModules',
          model: 'Module',
          select: 'name module_code route',
        },
      });

      if (companySubscription?.plan) {
        subscription = companySubscription;
        const plan = companySubscription.plan;

        if (plan.allowedModules) {
          const assignedModuleIds = (user.assigned_modules || []).map((m) => String(m._id));
          const accessibleModules = plan.allowedModules.filter((planModule) => {
            const planModuleId = String(planModule._id);
            return assignedModuleIds.includes(planModuleId);
          });

          entitlements.allowedModules = accessibleModules.map((m) => ({
            _id: m._id,
            module_code: m.module_code,
            name: m.name,
            route: m.route,
          }));

          const moduleRoutes = accessibleModules.map((m) => m.route).filter(Boolean);
          entitlements.allowedRoutes = Array.from(
            new Set([...(plan.allowedRoutes || []), ...moduleRoutes])
          );
          entitlements.featureFlags = plan.featureFlags || [];
        }
      }
    }

    const accessType = req.user.accessType || user.lastLoginType || 'personal';

    res.json({
      success: true,
      message: 'User profile retrieved successfully',
      data: {
        ...user.toObject(),
        subscription,
        entitlements,
        loginWithOrgEmail: accessType === 'organizational',
        accessType,
      },
    });
  } catch (error) {
    console.error('Get current user error:', error);
    res.status(500).json({
      success: false,
      message: 'Error retrieving user profile',
      error: error.message,
    });
  }
};

/**
 * Update current user profile
 */
export const updateCurrentUser = async (req, res) => {
  try {
    const { name, firstName, lastName, mobile, themeKey, password, address, avatar, profileImg, bio, location, website, personalEmail } = req.body;
    const updateData = {};

    if (name) updateData.name = name;
    if (firstName) updateData.firstName = firstName;
    if (lastName) updateData.lastName = lastName;
    if (mobile) updateData.mobile = mobile;
    if (themeKey) updateData.themeKey = themeKey;
    if (address) updateData.address = address;
    // Single profile image field: accept either avatar or profileImg from client
    if (profileImg !== undefined || avatar !== undefined) {
      updateData.profileImg = (profileImg !== undefined ? profileImg : avatar) || null;
    }
    if (bio !== undefined) updateData.bio = bio;
    if (location !== undefined) updateData.location = location;
    if (website !== undefined) updateData.website = website;
    if (personalEmail !== undefined) updateData.personalEmail = personalEmail ? String(personalEmail).trim().toLowerCase() : null;
    if (password) {
      updateData.password = await bcrypt.hash(password, SALT_ROUNDS);
    }

    const user = await User.findByIdAndUpdate(req.user.userId, updateData, {
      new: true,
      runValidators: true,
    }).select('-password -refreshToken');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    res.json({
      success: true,
      message: 'User profile updated successfully',
      data: user,
    });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating user profile',
      error: error.message,
    });
  }
};

/**
 * Get all users (with filtering and pagination)
 */
export const getAllUsers = async (req, res) => {
  try {
    const { role, status, company, isEmployed, page = 1, limit = 10, search } = req.query;
    const query = {};

    // Role-based filtering
    if (req.user.role === ROLES.COMPANY) {
      query.company = req.user.company;
    } else if (req.user.role === ROLES.EMPLOYEE) {
      // Employees can see other users from their company (for messaging, etc.)
      const employeeUser = await User.findById(req.user.userId);
      if (employeeUser && employeeUser.company) {
        query.company = employeeUser.company;
      } else {
        return res.status(403).json({
          success: false,
          message: 'Insufficient permissions',
        });
      }
    } else if (req.user.role !== ROLES.SUPERADMIN) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient permissions',
      });
    }

    // Apply filters
    if (role) query.role = role;
    if (status) query.status = status;
    if (company) query.company = company;
    if (isEmployed !== undefined) query.isEmployed = isEmployed === 'true';

    // Exclude superadmins for non-superadmin users (for security - prevent seeing/messaging superadmins)
    if (req.user.role !== ROLES.SUPERADMIN) {
      // If there's already a role filter, we need to combine it with superadmin exclusion using $and
      if (query.role && typeof query.role === 'string') {
        // User has a role filter, combine with superadmin exclusion using $and
        const roleValue = query.role;
        delete query.role;
        query.$and = [
          { role: roleValue },
          { role: { $ne: ROLES.SUPERADMIN } }
        ];
      } else {
        // No role filter, just exclude superadmins
        query.role = { $ne: ROLES.SUPERADMIN };
      }
    }

    // Search functionality
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [users, total] = await Promise.all([
      User.find(query)
        .populate('company', 'name')
        .populate('roleRef', 'name')
        .select('-password -refreshToken')
        .skip(skip)
        .limit(parseInt(limit))
        .sort({ createdAt: -1 }),
      User.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        users,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error('Get all users error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching users',
      error: error.message,
    });
  }
};

/**
 * Get public user profile (for community)
 */
export const getPublicUserProfile = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await User.findById(id)
      .select('-password -refreshToken -company -assigned_modules -roleRef -role -status -subscription -entitlements');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Calculate current theme name and mode from themeCustomizations or fallback to themeKey
    const { currentThemeName, currentThemeMode } = getUserCurrentTheme(user);

    // Return public profile data with current theme
    res.json({
      success: true,
      data: {
        _id: user._id,
        name: user.name,
        fullName: user.fullName,
        email: user.email,
        profileImg: user.profileImg,
        bio: user.bio,
        location: user.location,
        website: user.website,
        createdAt: user.createdAt,
        currentThemeName,
        currentThemeMode,
      },
    });
  } catch (error) {
    console.error('Get public user profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching user profile',
      error: error.message,
    });
  }
};

export const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await User.findById(id)
      .populate('company')
      .populate('assigned_modules')
      .populate('roleRef')
      .select('-password -refreshToken');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Check access permissions
    if (req.user.role !== ROLES.SUPERADMIN && req.user.role !== ROLES.COMPANY) {
      if (String(user._id) !== String(req.user.userId)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied',
        });
      }
    }

    res.json({
      success: true,
      data: user,
    });
  } catch (error) {
    console.error('Get user by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching user',
      error: error.message,
    });
  }
};

/**
 * Update user by ID
 */
export const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // Check permissions
    if (req.user.role !== ROLES.SUPERADMIN && String(id) !== String(req.user.userId)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
      });
    }

    // Don't allow password update through this endpoint
    delete updateData.password;

    // Hash password if provided separately
    if (updateData.newPassword) {
      updateData.password = await bcrypt.hash(updateData.newPassword, SALT_ROUNDS);
      delete updateData.newPassword;
    }

    const user = await User.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    }).select('-password -refreshToken');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    res.json({
      success: true,
      message: 'User updated successfully',
      data: user,
    });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating user',
      error: error.message,
    });
  }
};

/**
 * Delete user
 */
export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    // Only superadmin can delete users
    if (req.user.role !== ROLES.SUPERADMIN) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
      });
    }

    const user = await User.findByIdAndDelete(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    res.json({
      success: true,
      message: 'User deleted successfully',
    });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting user',
      error: error.message,
    });
  }
};

/**
 * Update user theme customizations
 */
export const updateThemeCustomizations = async (req, res) => {
  try {
    const { themeName, mode, colors } = req.body;
    const userId = req.user.userId;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Update theme customizations
    if (themeName !== undefined) {
      user.themeCustomizations = user.themeCustomizations || {};
      user.themeCustomizations.themeName = themeName;
    }
    if (mode !== undefined) {
      user.themeCustomizations = user.themeCustomizations || {};
      user.themeCustomizations.mode = mode;
    }
    if (colors !== undefined) {
      user.themeCustomizations = user.themeCustomizations || {};
      user.themeCustomizations.colors = {
        ...user.themeCustomizations.colors,
        ...colors,
      };
    }

    await user.save();

    res.json({
      success: true,
      message: 'Theme customizations updated successfully',
      data: {
        themeCustomizations: user.themeCustomizations,
      },
    });
  } catch (error) {
    console.error('Update theme customizations error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating theme customizations',
      error: error.message,
    });
  }
};

/**
 * Logout user (invalidate refresh token)
 */
export const logoutUser = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (user) {
      user.refreshToken = null;
      await user.save();
    }

    res.json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      success: false,
      message: 'Error logging out',
      error: error.message,
    });
  }
};
