import bcrypt from 'bcrypt';
import { User } from '../../../shared/models/index.js';
import { ROLES, USER_STATUS } from '../../../shared/utils/constants.js';

const SALT_ROUNDS = 10;

/**
 * Setup endpoint to create initial superadmin
 * This is a temporary endpoint for initial setup - should be removed after first superadmin is created
 * 
 * @route POST /api/setup/create-superadmin
 * @access Public (but requires ADMIN_EMAIL and ADMIN_PASSWORD from env)
 */
export const createSuperAdmin = async (req, res) => {
  try {
    // Get admin credentials from environment variables
    const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
    const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

    // Check if environment variables are set
    if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
      return res.status(500).json({
        success: false,
        message: 'Admin credentials not configured. Please set ADMIN_EMAIL and ADMIN_PASSWORD in environment variables.',
      });
    }

    // Get credentials from request body
    const { email, password } = req.body;

    // Validate request credentials match environment variables
    if (email !== ADMIN_EMAIL || password !== ADMIN_PASSWORD) {
      return res.status(401).json({
        success: false,
        message: 'Invalid admin credentials',
      });
    }

    // Check if superadmin already exists
    const existingSuperAdmin = await User.findOne({ 
      role: ROLES.SUPERADMIN,
      email: ADMIN_EMAIL 
    });

    if (existingSuperAdmin) {
      return res.status(400).json({
        success: false,
        message: 'Superadmin already exists',
        data: {
          email: existingSuperAdmin.email,
          name: existingSuperAdmin.name,
        },
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, SALT_ROUNDS);

    // Create superadmin user
    const superAdmin = new User({
      name: 'Super Admin',
      email: ADMIN_EMAIL,
      password: hashedPassword,
      role: ROLES.SUPERADMIN,
      status: USER_STATUS.APPROVED,
      isEmployed: false,
    });

    await superAdmin.save();

    // Return success (without password)
    return res.status(201).json({
      success: true,
      message: 'Superadmin created successfully',
      data: {
        _id: superAdmin._id,
        name: superAdmin.name,
        email: superAdmin.email,
        role: superAdmin.role,
        status: superAdmin.status,
      },
    });
  } catch (error) {
    console.error('Error creating superadmin:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create superadmin',
      error: error.message,
    });
  }
};

