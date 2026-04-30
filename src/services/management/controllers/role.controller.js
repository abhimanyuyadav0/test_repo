import Role from '../models/role.model.js';
import Module from '../models/module.model.js';
import { User } from '../../../shared/models/index.js';
/**
 * Get all roles with pagination
 */
export const getAllRoles = async (req, res) => {
  try {
    const { page = 1, limit = 10, search, isActive } = req.query;
    const query = {};

    if (isActive !== undefined) {
      query.isActive = isActive === 'true';
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [roles, total] = await Promise.all([
      Role.find(query)
        .populate('permissions.module', 'name module_code route')
        .populate('createdBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Role.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        roles,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error('Get all roles error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching roles',
      error: error.message,
    });
  }
};

/**
 * Get role by ID
 */
export const getRoleById = async (req, res) => {
  try {
    const { id } = req.params;

    const role = await Role.findById(id)
      .populate('permissions.module', 'name module_code route actions')
      .populate('createdBy', 'name email');

    if (!role) {
      return res.status(404).json({
        success: false,
        message: 'Role not found',
      });
    }

    res.json({
      success: true,
      data: role,
    });
  } catch (error) {
    console.error('Get role by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching role',
      error: error.message,
    });
  }
};

/**
 * Create new role
 */
export const createRole = async (req, res) => {
  try {
    const { name, description, permissions, isActive = true } = req.body;

    // Check if role already exists
    const existingRole = await Role.findOne({ name });
    if (existingRole) {
      return res.status(400).json({
        success: false,
        message: 'Role with this name already exists',
      });
    }

    // Validate modules exist
    if (permissions && permissions.length > 0) {
      for (const permission of permissions) {
        const module = await Module.findById(permission.module);
        if (!module) {
          return res.status(400).json({
            success: false,
            message: `Module with id ${permission.module} does not exist`,
          });
        }
      }
    }

    const role = await Role.create({
      name,
      description,
      permissions: permissions || [],
      isActive,
      createdBy: req.user?.userId,
    });

    const populatedRole = await Role.findById(role._id)
      .populate('permissions.module', 'name module_code route');

    res.status(201).json({
      success: true,
      message: 'Role created successfully',
      data: populatedRole,
    });
  } catch (error) {
    console.error('Create role error:', error);
    res.status(400).json({
      success: false,
      message: 'Error creating role',
      error: error.message,
    });
  }
};

/**
 * Update role
 */
export const updateRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, permissions, isActive } = req.body;

    const role = await Role.findById(id);
    if (!role) {
      return res.status(404).json({
        success: false,
        message: 'Role not found',
      });
    }

    // Check if name is being changed and if it conflicts
    if (name && name !== role.name) {
      const existingRole = await Role.findOne({ name });
      if (existingRole) {
        return res.status(400).json({
          success: false,
          message: 'Role with this name already exists',
        });
      }
    }

    // Validate modules if permissions are being updated
    if (permissions && permissions.length > 0) {
      for (const permission of permissions) {
        const module = await Module.findById(permission.module);
        if (!module) {
          return res.status(400).json({
            success: false,
            message: `Module with id ${permission.module} does not exist`,
          });
        }
      }
    }

    const updateData = {};
    if (name) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (permissions) updateData.permissions = permissions;
    if (isActive !== undefined) updateData.isActive = isActive;

    const updatedRole = await Role.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    })
      .populate('permissions.module', 'name module_code route')
      .populate('createdBy', 'name email');

    res.json({
      success: true,
      message: 'Role updated successfully',
      data: updatedRole,
    });
  } catch (error) {
    console.error('Update role error:', error);
    res.status(400).json({
      success: false,
      message: 'Error updating role',
      error: error.message,
    });
  }
};

/**
 * Delete role
 */
export const deleteRole = async (req, res) => {
  try {
    const { id } = req.params;

    const role = await Role.findByIdAndDelete(id);
    if (!role) {
      return res.status(404).json({
        success: false,
        message: 'Role not found',
      });
    }

    res.json({
      success: true,
      message: 'Role deleted successfully',
    });
  } catch (error) {
    console.error('Delete role error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting role',
      error: error.message,
    });
  }
};

