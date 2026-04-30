import JobApplication from '../models/jobApplication.model.js';
import Job from '../models/job.model.js';
import { User } from '../../../shared/models/index.js';
import { ROLES, USER_STATUS } from '../../../constants/index.js';

/**
 * Get all job applications with filtering
 */
export const getAllJobApplications = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      jobId,
      userId,
      companyId,
      status,
    } = req.query;

    const query = {};

    // Role-based filtering: employees and app users (role "user") see only their own applications
    if (req.user.role === ROLES.EMPLOYEE || req.user.role === ROLES.USER) {
      query.user = req.user.userId;
    } else if (req.user.role === ROLES.COMPANY) {
      const user = await User.findById(req.user.userId);
      if (user.company) {
        query.company = user.company;
      }
    }

    if (jobId) query.job = jobId;
    if (userId) query.user = userId;
    if (companyId) query.company = companyId;
    if (status) query.status = status;

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [applications, total] = await Promise.all([
      JobApplication.find(query)
        .populate('job', 'title description type location')
        .populate('user', 'name email')
        .populate('company', 'name')
        .populate('reviewedBy', 'name email')
        .sort({ appliedAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      JobApplication.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        applications,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error('Get all job applications error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching job applications',
      error: error.message,
    });
  }
};

/**
 * Apply to a job
 */
export const applyToJob = async (req, res) => {
  try {
    const { jobId, resume, coverLetter } = req.body;

    if (!jobId) {
      return res.status(400).json({
        success: false,
        message: 'jobId is required',
      });
    }

    // Check if job exists
    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found',
      });
    }

    // Check if already applied
    const existingApplication = await JobApplication.findOne({
      job: jobId,
      user: req.user.userId,
    });

    if (existingApplication) {
      return res.status(400).json({
        success: false,
        message: 'Already applied to this job',
      });
    }

    const user = await User.findById(req.user.userId);

    const application = await JobApplication.create({
      job: jobId,
      user: req.user.userId,
      company: job.company,
      resume,
      coverLetter,
      status: 'applied',
    });

    // Increment application count on job
    await Job.findByIdAndUpdate(jobId, {
      $inc: { applicationsCount: 1 },
    });

    const populatedApplication = await JobApplication.findById(application._id)
      .populate('job', 'title description')
      .populate('user', 'name email')
      .populate('company', 'name');

    res.status(201).json({
      success: true,
      message: 'Application submitted successfully',
      data: populatedApplication,
    });
  } catch (error) {
    console.error('Apply to job error:', error);
    res.status(500).json({
      success: false,
      message: 'Error applying to job',
      error: error.message,
    });
  }
};

/**
 * Update application status
 */
export const updateApplicationStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, notes, interviewDate, interviewNotes } = req.body;

    const application = await JobApplication.findById(id);
    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Application not found',
      });
    }

    // Check permissions
    const user = await User.findById(req.user.userId);
    if (req.user.role !== ROLES.SUPERADMIN && String(user.company) !== String(application.company)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
      });
    }

    const updateData = {
      status,
      reviewedAt: new Date(),
      reviewedBy: req.user.userId,
    };

    if (notes) updateData.notes = notes;
    if (interviewDate) updateData.interviewDate = interviewDate;
    if (interviewNotes) updateData.interviewNotes = interviewNotes;

    const updatedApplication = await JobApplication.findByIdAndUpdate(
      id,
      updateData,
      { new: true }
    )
      .populate('job', 'title description')
      .populate('user', 'name email')
      .populate('company', 'name')
      .populate('reviewedBy', 'name email');

    // If status is "hired", assign the user to the company and set isEmployed to true
    if (status === 'hired' && application.user) {
      const applicantUser = await User.findById(application.user);
      if (applicantUser) {
        applicantUser.company = application.company;
        applicantUser.isEmployed = true;
        applicantUser.role = ROLES.EMPLOYEE;
        applicantUser.status = USER_STATUS.APPROVED; // Auto-approve employees
        // Set joinedAt if not already set
        if (!applicantUser.joinedAt) {
          applicantUser.joinedAt = new Date();
        }
        await applicantUser.save();
      }
    }

    res.json({
      success: true,
      message: 'Application status updated successfully',
      data: updatedApplication,
    });
  } catch (error) {
    console.error('Update application status error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating application status',
      error: error.message,
    });
  }
};

/**
 * Get application by ID
 */
export const getApplicationById = async (req, res) => {
  try {
    const { id } = req.params;

    const application = await JobApplication.findById(id)
      .populate('job', 'title description type location salary')
      .populate('user', 'name email mobile')
      .populate('company', 'name')
      .populate('reviewedBy', 'name email');

    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Application not found',
      });
    }

    // Check access: employees and app users (role "user") can access their own applications only
    if (req.user.role === ROLES.EMPLOYEE || req.user.role === ROLES.USER) {
      // Allow access to own application only
      // Since user is populated, get the _id from the populated object
      const appUserId = String(application.user._id || application.user.id);
      const reqUserId = String(req.user.userId);

      console.log('🔍 Authorization check for employee:', {
        applicationId: id,
        applicationUserId: appUserId,
        requestUserId: reqUserId,
        idsMatch: appUserId === reqUserId,
        applicationUserType: typeof application.user,
        requestUserIdType: typeof req.user.userId
      });

      if (appUserId !== reqUserId) {
        console.log('❌ Access denied for employee - IDs do not match');
        return res.status(403).json({
          success: false,
          message: `Access denied: Application ${id} belongs to a different user`,
          debug: {
            applicationBelongsTo: appUserId,
            currentUser: reqUserId
          }
        });
      }
      console.log('✅ Access granted for employee');
    }
    // Companies and admins can access applications for their company
    // (Additional checks can be added here if needed)

    res.json({
      success: true,
      data: application,
    });
  } catch (error) {
    console.error('Get application by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching application',
      error: error.message,
    });
  }
};

