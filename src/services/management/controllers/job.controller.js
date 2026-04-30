import Job from '../models/job.model.js';
import { User } from '../../../shared/models/index.js';
import { ROLES } from '../../../constants/index.js';

/**
 * Get all jobs with filtering and pagination
 */
export const getAllJobs = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      company,
      status,
      type,
      location,
      search,
      publicOnly,
    } = req.query;

    const query = {};

    // Check if this is a public endpoint (originalUrl includes '/public')
    const isPublicEndpoint = req.originalUrl?.includes('/public');
    
    // Public jobs only for public endpoint or when publicOnly is true or no user
    if (isPublicEndpoint || publicOnly === 'true' || !req.user) {
      query.isPublic = true;
      query.status = 'published';
    }

    // Company filter
    if (company) {
      query.company = company;
    }

    // Status filter
    if (status) {
      query.status = status;
    }

    // Type filter
    if (type) {
      query.type = type;
    }

    // Location filter
    if (location) {
      query.location = { $regex: location, $options: 'i' };
    }

    // Search functionality
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { skills: { $in: [new RegExp(search, 'i')] } },
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [jobs, total] = await Promise.all([
      Job.find(query)
        .populate('company', 'name profileImg')
        .populate('postedBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Job.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        jobs,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error('Get all jobs error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching jobs',
      error: error.message,
    });
  }
};

/**
 * Get job by ID
 */
export const getJobById = async (req, res) => {
  try {
    const { id } = req.params;

    const job = await Job.findById(id)
      .populate('company', 'name profileImg website')
      .populate('postedBy', 'name email');

    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found',
      });
    }

    // Check if this is a public endpoint (originalUrl includes '/public')
    const isPublicEndpoint = req.originalUrl?.includes('/public');
    
    // For public endpoint, only allow public jobs
    if (isPublicEndpoint) {
      if (!job.isPublic || job.status !== 'published') {
        return res.status(404).json({
          success: false,
          message: 'Job not found',
        });
      }
    } else {
      // Check access for non-public jobs on regular endpoint
      if (!job.isPublic && req.user?.role !== ROLES.COMPANY && req.user?.role !== ROLES.SUPERADMIN) {
        return res.status(403).json({
          success: false,
          message: 'Access denied',
        });
      }
    }

    // Increment views
    job.views += 1;
    await job.save();

    res.json({
      success: true,
      data: job,
    });
  } catch (error) {
    console.error('Get job by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching job',
      error: error.message,
    });
  }
};

/**
 * Create new job
 */
export const createJob = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);

    if (!user.company) {
      return res.status(403).json({
        success: false,
        message: 'Only company users can create jobs',
      });
    }

    const jobData = {
      ...req.body,
      company: user.company,
      postedBy: req.user.userId,
    };

    const job = await Job.create(jobData);

    res.status(201).json({
      success: true,
      message: 'Job created successfully',
      data: job,
    });
  } catch (error) {
    console.error('Create job error:', error);
    res.status(400).json({
      success: false,
      message: 'Error creating job',
      error: error.message,
    });
  }
};

/**
 * Update job
 */
export const updateJob = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const job = await Job.findById(id);
    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found',
      });
    }

    // Check permissions
    const user = await User.findById(req.user.userId);
    if (req.user.role !== ROLES.SUPERADMIN && String(job.postedBy) !== String(req.user.userId)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
      });
    }

    const updatedJob = await Job.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    })
      .populate('company', 'name profileImg')
      .populate('postedBy', 'name email');

    res.json({
      success: true,
      message: 'Job updated successfully',
      data: updatedJob,
    });
  } catch (error) {
    console.error('Update job error:', error);
    res.status(400).json({
      success: false,
      message: 'Error updating job',
      error: error.message,
    });
  }
};

/**
 * Delete job
 */
export const deleteJob = async (req, res) => {
  try {
    const { id } = req.params;

    const job = await Job.findById(id);
    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found',
      });
    }

    // Check permissions
    if (req.user.role !== ROLES.SUPERADMIN && String(job.postedBy) !== String(req.user.userId)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
      });
    }

    await Job.findByIdAndDelete(id);

    res.json({
      success: true,
      message: 'Job deleted successfully',
    });
  } catch (error) {
    console.error('Delete job error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting job',
      error: error.message,
    });
  }
};

