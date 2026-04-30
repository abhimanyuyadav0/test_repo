import { ROLES } from '../../../constants/index.js';
import Attendance from '../models/attendance.model.js';
import { User } from '../../../shared/models/index.js';

/**
 * Get all attendance records with filtering
 */
export const getAllAttendance = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      userId,
      companyId,
      date,
      status,
      startDate,
      endDate,
    } = req.query;

    const query = {};

    // Role-based filtering
    if (req.user.role === ROLES.EMPLOYEE) {
      query.user = req.user.userId;
    } else if (req.user.role === ROLES.COMPANY) {
      const user = await User.findById(req.user.userId);
      if (user.company) {
        query.company = user.company;
      }
    }

    if (userId) query.user = userId;
    if (companyId) query.company = companyId;
    if (status) query.status = status;

    if (date) {
      const startOfDay = new Date(date);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(date);
      endOfDay.setHours(23, 59, 59, 999);
      query.date = { $gte: startOfDay, $lte: endOfDay };
    } else if (startDate && endDate) {
      query.date = {
        $gte: new Date(startDate),
        $lte: new Date(endDate),
      };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [records, total] = await Promise.all([
      Attendance.find(query)
        .populate('user', 'name email')
        .populate('company', 'name')
        .sort({ date: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Attendance.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        records,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error('Get all attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching attendance records',
      error: error.message,
    });
  }
};

/**
 * Get my attendance (current user)
 */
export const getMyAttendance = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const query = { user: req.user.userId };

    if (startDate && endDate) {
      query.date = {
        $gte: new Date(startDate),
        $lte: new Date(endDate),
      };
    }

    const records = await Attendance.find(query)
      .populate('company', 'name')
      .sort({ date: -1 });

    res.json({
      success: true,
      data: records,
    });
  } catch (error) {
    console.error('Get my attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching attendance',
      error: error.message,
    });
  }
};

/**
 * Check in
 */
export const checkIn = async (req, res) => {
  try {
    const { location, notes } = req.body;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Get user details
    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Validate user role - only employees can check in
    if (user.role !== 'employee') {
      return res.status(403).json({
        success: false,
        message: 'Only employees can check in for attendance.',
      });
    }

    // Validate user has company
    if (!user.company) {
      return res.status(403).json({
        success: false,
        message: 'You must be assigned to a company to check in.',
      });
    }

    // For employees, allow check-in if they have any status except 'rejected' and 'inactive'
    // This allows pending employees to check in once they're hired
    if (user.status === 'rejected') {
      return res.status(403).json({
        success: false,
        message: 'Your account has been rejected. You cannot check in.',
      });
    }

    if (user.status === 'inactive') {
      return res.status(403).json({
        success: false,
        message: 'Your account is inactive. Please contact your administrator.',
      });
    }

    // Find or create today's attendance record
    let attendance = await Attendance.findOne({
      user: req.user.userId,
      date: today,
    });

    if (!attendance) {
      try {
        attendance = await Attendance.create({
          user: req.user.userId,
          date: today,
          company: user.company,
          sessions: [],
        });
      } catch (createError) {
        console.error('Error creating attendance record:', createError);
        return res.status(500).json({
          success: false,
          message: 'Error creating attendance record',
          error: createError.message,
        });
      }
    }

    // Check if already checked in (last session has no checkout)
    const lastSession = attendance.sessions[attendance.sessions.length - 1];
    if (lastSession && !lastSession.checkOut) {
      return res.status(400).json({
        success: false,
        message: 'Already checked in. Please check out first.',
      });
    }

    // Add new check-in session
    const sessionData = {
      checkIn: new Date(),
    };

    // Only add location if it has valid coordinates
    if (location && typeof location === 'object' &&
        (location.latitude !== undefined || location.longitude !== undefined)) {
      sessionData.location = {
        latitude: location.latitude,
        longitude: location.longitude,
      };
    }

    if (notes) {
      sessionData.notes = notes;
    }

    attendance.sessions.push(sessionData);

    // Incomplete until check-out - no check-out means loss of pay
    attendance.status = 'incomplete';
    try {
      await attendance.save();
    } catch (saveError) {
      console.error('Error saving attendance record:', saveError);
      return res.status(500).json({
        success: false,
        message: 'Error saving attendance record',
        error: saveError.message,
      });
    }

    res.status(201).json({
      success: true,
      message: 'Checked in successfully',
      data: attendance,
    });
  } catch (error) {
    console.error('Check in error:', error);
    res.status(500).json({
      success: false,
      message: 'Error checking in',
      error: error.message,
    });
  }
};

/**
 * Check out
 */
export const checkOut = async (req, res) => {
  try {
    const { notes } = req.body;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const attendance = await Attendance.findOne({
      user: req.user.userId,
      date: today,
    });

    if (!attendance) {
      return res.status(404).json({
        success: false,
        message: 'No check-in record found for today',
      });
    }

    const lastSession = attendance.sessions[attendance.sessions.length - 1];
    if (!lastSession || lastSession.checkOut) {
      return res.status(400).json({
        success: false,
        message: 'No active check-in session found',
      });
    }

    // Calculate hours worked
    lastSession.checkOut = new Date();
    if (lastSession.notes) {
      lastSession.notes += ` | ${notes || ''}`;
    } else {
      lastSession.notes = notes;
    }

    const hoursWorked = (lastSession.checkOut - lastSession.checkIn) / (1000 * 60 * 60);
    attendance.totalHours += hoursWorked;

    // Mark as 'present' or 'late' after check-out (complete session)
    const checkInHour = lastSession.checkIn.getHours();
    const checkInMins = lastSession.checkIn.getMinutes();
    const lateThresholdMins = 10 * 60; // 10:00 AM
    const checkInMinsOfDay = checkInHour * 60 + checkInMins;
    attendance.status = checkInMinsOfDay > lateThresholdMins ? 'late' : 'present';

    await attendance.save();

    res.json({
      success: true,
      message: 'Checked out successfully',
      data: attendance,
    });
  } catch (error) {
    console.error('Check out error:', error);
    res.status(500).json({
      success: false,
      message: 'Error checking out',
      error: error.message,
    });
  }
};

