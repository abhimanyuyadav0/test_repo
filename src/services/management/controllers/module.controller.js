import Module from '../models/module.model.js';
/**
 * Get all modules with pagination
 */
export const getAllModules = async (req, res) => {
  try {
    const { page = 1, limit = 10, search, isActive, category } = req.query;
    const query = {};

    if (isActive !== undefined) {
      query.isActive = isActive === 'true';
    }

    if (category) {
      query.category = category;
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { module_code: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [modules, total] = await Promise.all([
      Module.find(query)
        .sort({ order: 1, createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Module.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        modules,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error('Get all modules error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching modules',
      error: error.message,
    });
  }
};

/**
 * Get available (active) modules for role assignment
 * Returns a flat list of active modules with _id and name
 */
export const getAvailableModules = async (req, res) => {
  try {
    const modules = await Module.find({ isActive: true })
      .sort({ order: 1, name: 1 })
      .select('_id name')
      .lean();

    res.json({
      success: true,
      data: { modules },
    });
  } catch (error) {
    console.error('Get available modules error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching available modules',
      error: error.message,
    });
  }
};

/**
 * Get module by ID
 */
export const getModuleById = async (req, res) => {
  try {
    const { id } = req.params;

    const module = await Module.findById(id);

    if (!module) {
      return res.status(404).json({
        success: false,
        message: 'Module not found',
      });
    }

    res.json({
      success: true,
      data: module,
    });
  } catch (error) {
    console.error('Get module by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching module',
      error: error.message,
    });
  }
};

/**
 * Create new module
 */
export const createModule = async (req, res) => {
  try {
    const { name, module_code, description, route, icon, actions, order, category, isActive = true } = req.body;

    // Check if module_code already exists
    const existingModule = await Module.findOne({ module_code: module_code?.toUpperCase() });
    if (existingModule) {
      return res.status(400).json({
        success: false,
        message: 'Module with this code already exists',
      });
    }

    const module = await Module.create({
      name,
      module_code: module_code?.toUpperCase(),
      description,
      route,
      icon,
      actions: actions || ['read'],
      order: order || 0,
      category,
      isActive,
    });

    res.status(201).json({
      success: true,
      message: 'Module created successfully',
      data: module,
    });
  } catch (error) {
    console.error('Create module error:', error);
    res.status(400).json({
      success: false,
      message: 'Error creating module',
      error: error.message,
    });
  }
};

/**
 * Update module
 */
export const updateModule = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    if (updateData.module_code) {
      updateData.module_code = updateData.module_code.toUpperCase();
      // Check if new module_code conflicts
      const existingModule = await Module.findOne({
        module_code: updateData.module_code,
        _id: { $ne: id },
      });
      if (existingModule) {
        return res.status(400).json({
          success: false,
          message: 'Module with this code already exists',
        });
      }
    }

    const module = await Module.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    });

    if (!module) {
      return res.status(404).json({
        success: false,
        message: 'Module not found',
      });
    }

    res.json({
      success: true,
      message: 'Module updated successfully',
      data: module,
    });
  } catch (error) {
    console.error('Update module error:', error);
    res.status(400).json({
      success: false,
      message: 'Error updating module',
      error: error.message,
    });
  }
};

/**
 * Delete module
 */
export const deleteModule = async (req, res) => {
  try {
    const { id } = req.params;

    const module = await Module.findByIdAndDelete(id);
    if (!module) {
      return res.status(404).json({
        success: false,
        message: 'Module not found',
      });
    }

    res.json({
      success: true,
      message: 'Module deleted successfully',
    });
  } catch (error) {
    console.error('Delete module error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting module',
      error: error.message,
    });
  }
};

