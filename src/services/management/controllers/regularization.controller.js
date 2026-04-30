import Regularization from '../models/regularization.model.js';
import Attendance from '../models/attendance.model.js';
import { User } from '../../../shared/models/index.js';
import { ROLES } from '../../../constants/index.js';

/**
 * Request regularization (employee) - for a day they forgot to mark
 */
export const requestRegularization = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    if (user.role !== ROLES.EMPLOYEE) {
      return res.status(403).json({ success: false, message: 'Only employees can request regularization' });
    }
    if (!user.company) {
      return res.status(403).json({ success: false, message: 'You must be assigned to a company' });
    }

    const { date, checkIn, checkOut, reason } = req.body;
    if (!date || !reason || !reason.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Date and reason are required',
      });
    }
    if (!checkIn || !checkOut) {
      return res.status(400).json({
        success: false,
        message: 'Check-in and check-out times are required',
      });
    }

    const reqDate = new Date(date);
    reqDate.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Can only request for past dates (up to 30 days)
    const maxPast = new Date(today);
    maxPast.setDate(maxPast.getDate() - 30);
    if (reqDate >= today) {
      return res.status(400).json({ success: false, message: 'Can only request regularization for past dates' });
    }
    if (reqDate < maxPast) {
      return res.status(400).json({ success: false, message: 'Cannot request for dates older than 30 days' });
    }

    // Check if attendance already exists with complete sessions (block reg)
    // Allow reg if no attendance, or if attendance has incomplete session (check-in only, no check-out = loss of pay)
    const existing = await Attendance.findOne({ user: req.user.userId, date: reqDate });
    if (existing && existing.sessions?.length > 0) {
      const hasCompleteSession = existing.sessions.some((s) => s.checkIn && s.checkOut);
      if (hasCompleteSession) {
        return res.status(400).json({
          success: false,
          message: 'Attendance already recorded for this date',
        });
      }
    }

    // Check for duplicate request
    const duplicate = await Regularization.findOne({
      user: req.user.userId,
      date: reqDate,
      status: 'pending',
    });
    if (duplicate) {
      return res.status(400).json({
        success: false,
        message: 'A regularization request already exists for this date',
      });
    }

    // Parse checkIn/checkOut - expect "HH:mm" or "HH:mm:ss" or ISO string
    const parseTime = (dateStr, timeStr) => {
      const d = new Date(reqDate);
      if (typeof timeStr === 'string' && timeStr.includes(':')) {
        const [h, m, s] = timeStr.split(':').map(Number);
        d.setHours(h || 0, m || 0, s || 0, 0);
        return d;
      }
      return new Date(timeStr);
    };
    const checkInDt = parseTime(reqDate, checkIn);
    const checkOutDt = parseTime(reqDate, checkOut);
    if (checkInDt >= checkOutDt) {
      return res.status(400).json({
        success: false,
        message: 'Check-out time must be after check-in time',
      });
    }

    const reg = await Regularization.create({
      user: req.user.userId,
      company: user.company,
      date: reqDate,
      checkIn: checkInDt,
      checkOut: checkOutDt,
      reason: reason.trim(),
      status: 'pending',
    });

    res.status(201).json({
      success: true,
      message: 'Regularization request submitted',
      data: reg,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'A regularization request already exists for this date',
      });
    }
    console.error('Request regularization error:', error);
    res.status(500).json({
      success: false,
      message: 'Error submitting regularization request',
      error: error.message,
    });
  }
};

/**
 * Batch request regularization - multiple dates in one call
 */
export const requestRegularizationBatch = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (user.role !== ROLES.EMPLOYEE) {
      return res.status(403).json({ success: false, message: 'Only employees can request regularization' });
    }
    if (!user.company) {
      return res.status(403).json({ success: false, message: 'You must be assigned to a company' });
    }

    const { requests } = req.body;
    if (!Array.isArray(requests) || requests.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one request is required' });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const maxPast = new Date(today);
    maxPast.setDate(maxPast.getDate() - 30);

    const parseTime = (reqDate, timeStr) => {
      const d = new Date(reqDate);
      if (typeof timeStr === 'string' && timeStr.includes(':')) {
        const [h, m, s] = timeStr.split(':').map(Number);
        d.setHours(h || 0, m || 0, s || 0, 0);
        return d;
      }
      return new Date(timeStr);
    };

    const created = [];
    const errors = [];

    for (const r of requests) {
      const { date, checkIn, checkOut, reason } = r;
      if (!date || !reason || !reason.trim() || !checkIn || !checkOut) {
        errors.push({ date: date || '?', message: 'Date, reason, checkIn, and checkOut required' });
        continue;
      }
      const reqDate = new Date(date);
      reqDate.setHours(0, 0, 0, 0);
      if (reqDate >= today) {
        errors.push({ date, message: 'Can only request for past dates' });
        continue;
      }
      if (reqDate < maxPast) {
        errors.push({ date, message: 'Cannot request for dates older than 30 days' });
        continue;
      }
      const existing = await Attendance.findOne({ user: req.user.userId, date: reqDate });
      if (existing && existing.sessions?.length > 0) {
        const hasCompleteSession = existing.sessions.some((s) => s.checkIn && s.checkOut);
        if (hasCompleteSession) {
          errors.push({ date, message: 'Attendance already recorded' });
          continue;
        }
      }
      const duplicate = await Regularization.findOne({
        user: req.user.userId,
        date: reqDate,
        status: 'pending',
      });
      if (duplicate) {
        errors.push({ date, message: 'Request already exists' });
        continue;
      }
      const checkInDt = parseTime(reqDate, checkIn);
      const checkOutDt = parseTime(reqDate, checkOut);
      if (checkInDt >= checkOutDt) {
        errors.push({ date, message: 'Check-out must be after check-in' });
        continue;
      }
      try {
        const reg = await Regularization.create({
          user: req.user.userId,
          company: user.company,
          date: reqDate,
          checkIn: checkInDt,
          checkOut: checkOutDt,
          reason: reason.trim(),
          status: 'pending',
        });
        created.push(reg);
      } catch (e) {
        if (e.code === 11000) errors.push({ date, message: 'Duplicate request' });
        else errors.push({ date, message: e.message });
      }
    }

    res.status(201).json({
      success: true,
      message: `${created.length} request(s) submitted`,
      data: { created, errors },
    });
  } catch (error) {
    console.error('Batch regularization error:', error);
    res.status(500).json({
      success: false,
      message: 'Error submitting regularization requests',
      error: error.message,
    });
  }
};

/**
 * Get my regularization requests (employee)
 */
export const getMyRegularizationRequests = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (user.role !== ROLES.EMPLOYEE) {
      return res.status(403).json({ success: false, message: 'Only employees can view their requests' });
    }

    const { status } = req.query;
    const query = { user: req.user.userId };
    if (status) query.status = status;

    const requests = await Regularization.find(query)
      .sort({ date: -1 })
      .lean();

    res.json({ success: true, data: requests });
  } catch (error) {
    console.error('Get my regularization error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching regularization requests',
      error: error.message,
    });
  }
};

/**
 * Get company's regularization requests (company/superadmin) - for approval
 */
export const getCompanyRegularizationRequests = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (user.role !== ROLES.COMPANY && user.role !== ROLES.SUPERADMIN) {
      return res.status(403).json({ success: false, message: 'Only company admins can view regularization requests' });
    }

    const companyId = user.role === ROLES.SUPERADMIN ? req.query.companyId : user.company;
    if (!companyId) {
      return res.status(400).json({ success: false, message: 'Company context required' });
    }

    const { status = 'pending' } = req.query;
    const query = { company: companyId };
    if (status) query.status = status;

    const requests = await Regularization.find(query)
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, data: requests });
  } catch (error) {
    console.error('Get company regularization error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching regularization requests',
      error: error.message,
    });
  }
};

/**
 * Approve regularization (company/superadmin)
 */
export const approveRegularization = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (user.role !== ROLES.COMPANY && user.role !== ROLES.SUPERADMIN) {
      return res.status(403).json({ success: false, message: 'Only company admins can approve regularization' });
    }

    const { id } = req.params;
    const { remarks } = req.body || {};
    const reg = await Regularization.findById(id);
    if (!reg) {
      return res.status(404).json({ success: false, message: 'Regularization request not found' });
    }
    if (reg.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'Request is not pending' });
    }

    const companyId = user.role === ROLES.SUPERADMIN ? req.query.companyId : user.company;
    if (String(reg.company) !== String(companyId)) {
      return res.status(403).json({ success: false, message: 'Not authorized to approve this request' });
    }

    reg.status = 'approved';
    reg.approvedBy = req.user.userId;
    reg.approvedAt = new Date();
    if (remarks) reg.approverRemarks = remarks;
    await reg.save();

    // Create or update attendance record using employee's checkIn/checkOut
    const reqDate = new Date(reg.date);
    reqDate.setHours(0, 0, 0, 0);
    const sessionCheckIn = reg.checkIn ? new Date(reg.checkIn) : (() => {
      const d = new Date(reqDate);
      d.setHours(9, 0, 0, 0);
      return d;
    })();
    const sessionCheckOut = reg.checkOut ? new Date(reg.checkOut) : (() => {
      const d = new Date(reqDate);
      d.setHours(18, 0, 0, 0);
      return d;
    })();
    const totalHours = (sessionCheckOut - sessionCheckIn) / (1000 * 60 * 60);
    // Mark as half-day if less than 4 hours
    const status = totalHours < 4 ? 'half-day' : 'regularized';
    let attendance = await Attendance.findOne({ user: reg.user, date: reqDate });
    if (!attendance) {
      attendance = await Attendance.create({
        user: reg.user,
        date: reqDate,
        company: reg.company,
        sessions: [{ checkIn: sessionCheckIn, checkOut: sessionCheckOut, notes: 'Regularized (approved)' }],
        status,
        totalHours,
        remarks: 'Approved via regularization request',
      });
    } else {
      attendance.sessions = attendance.sessions || [];
      const incompleteIdx = attendance.sessions.findIndex((s) => s.checkIn && !s.checkOut);
      if (incompleteIdx >= 0) {
        // Complete the existing incomplete session with reg's checkOut
        const existingSession = attendance.sessions[incompleteIdx];
        const existingCheckIn = existingSession.checkIn ? new Date(existingSession.checkIn) : sessionCheckIn;
        attendance.sessions[incompleteIdx] = {
          checkIn: existingCheckIn,
          checkOut: sessionCheckOut,
          notes: existingSession.notes ? `${existingSession.notes}; Regularized (approved)` : 'Regularized (approved)',
        };
        const sessionHrs = (sessionCheckOut - existingCheckIn) / (1000 * 60 * 60);
        attendance.totalHours = sessionHrs;
        const lateThresholdMins = 10 * 60;
        const checkInMinsOfDay = existingCheckIn.getHours() * 60 + existingCheckIn.getMinutes();
        attendance.status = sessionHrs < 4 ? 'half-day' : checkInMinsOfDay > lateThresholdMins ? 'late' : 'regularized';
      } else {
        attendance.sessions.push({ checkIn: sessionCheckIn, checkOut: sessionCheckOut, notes: 'Regularized (approved)' });
        attendance.totalHours = (attendance.totalHours || 0) + totalHours;
        attendance.status = status;
      }
      attendance.remarks = attendance.remarks ? `${attendance.remarks}; Regularized` : 'Approved via regularization request';
      await attendance.save();
    }

    res.json({
      success: true,
      message: 'Regularization approved',
      data: reg,
    });
  } catch (error) {
    console.error('Approve regularization error:', error);
    res.status(500).json({
      success: false,
      message: 'Error approving regularization',
      error: error.message,
    });
  }
};

/**
 * Reject regularization (company/superadmin)
 */
export const rejectRegularization = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (user.role !== ROLES.COMPANY && user.role !== ROLES.SUPERADMIN) {
      return res.status(403).json({ success: false, message: 'Only company admins can reject regularization' });
    }

    const { id } = req.params;
    const { remarks } = req.body || {};
    const reg = await Regularization.findById(id);
    if (!reg) {
      return res.status(404).json({ success: false, message: 'Regularization request not found' });
    }
    if (reg.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'Request is not pending' });
    }

    const companyId = user.role === ROLES.SUPERADMIN ? req.query.companyId : user.company;
    if (String(reg.company) !== String(companyId)) {
      return res.status(403).json({ success: false, message: 'Not authorized to reject this request' });
    }

    reg.status = 'rejected';
    reg.approvedBy = req.user.userId;
    reg.approvedAt = new Date();
    if (remarks) reg.approverRemarks = remarks;
    await reg.save();

    res.json({
      success: true,
      message: 'Regularization rejected',
      data: reg,
    });
  } catch (error) {
    console.error('Reject regularization error:', error);
    res.status(500).json({
      success: false,
      message: 'Error rejecting regularization',
      error: error.message,
    });
  }
};
