import Ticket from '../models/ticket.model.js';
import Project from '../models/project.model.js';
import ProjectMember from '../models/projectMember.model.js';
import { User } from '../../../shared/models/index.js';
import { ROLES } from '../../../constants/index.js';
import { getEffectiveBoardColumns, computeSubTaskProgress } from '../utils/boardColumns.js';

async function getEmployeeAllowedProjectIds(userId) {
  const memberDocs = await ProjectMember.find({ user: userId }).select('project');
  return memberDocs.map((m) => m.project);
}

/**
 * Get all tickets with filtering (project, status, etc.)
 * Employees see only tickets in projects they're invited to.
 */
export const getAllTickets = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      priority,
      category,
      assignedTo,
      reporter: reporterId,
      backlog,
      project: projectId,
      parent: parentId,
      search: searchQ,
    } = req.query;

    const query = { isDeleted: { $ne: true } };
    const user = await User.findById(req.user.userId);

    if (req.user.role === ROLES.EMPLOYEE) {
      const allowedProjectIds = await getEmployeeAllowedProjectIds(req.user.userId);
      if (allowedProjectIds.length === 0) {
        return res.json({
          success: true,
          data: { tickets: [], pagination: { page: 1, limit: parseInt(limit), total: 0, pages: 0 } },
        });
      }
      if (projectId) {
        if (!allowedProjectIds.some((p) => String(p) === String(projectId))) {
          return res.status(403).json({
            success: false,
            message: 'Access denied to this project',
          });
        }
        query.project = projectId;
      } else {
        query.project = { $in: allowedProjectIds };
      }
    } else if (user?.company) {
      query.company = user.company;
      if (projectId) query.project = projectId;
    }
    if (backlog === 'true' || backlog === '1') {
      query.status = { $nin: ['resolved', 'closed'] };
    } else if (status) {
      query.status = status;
    }
    if (priority) query.priority = priority;
    if (category) query.category = category;
    if (assignedTo) query.assignedTo = assignedTo === 'me' ? req.user.userId : assignedTo;
    if (reporterId) query.reporter = reporterId === 'me' ? req.user.userId : reporterId;
    if (parentId !== undefined) query.parent = parentId === '' || parentId === 'null' ? null : parentId;
    if (searchQ && String(searchQ).trim()) {
      const term = String(searchQ).trim();
      const regex = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [
        { title: { $regex: regex } },
        { description: { $regex: regex } },
        { code: { $regex: regex } },
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [tickets, total] = await Promise.all([
      Ticket.find(query)
        .populate('createdBy', 'name email')
        .populate('assignedTo', 'name email')
        .populate('reporter', 'name email')
        .populate('company', 'name')
        .populate('project', 'name key')
        .populate('parent', '_id title')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Ticket.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        tickets,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error('Get all tickets error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching tickets',
      error: error.message,
    });
  }
};

/**
 * Get ticket by ID
 */
export const getTicketById = async (req, res) => {
  try {
    const { id } = req.params;

    const ticket = await Ticket.findById(id)
      .populate('createdBy', 'name email')
      .populate('assignedTo', 'name email')
      .populate('reporter', 'name email')
      .populate('company', 'name')
      .populate('project', 'name key')
      .populate('parent', '_id title')
      .populate('messages.sender', 'name email')
      .populate('messages.performedBy', 'name email')
      .populate('workLogs.user', 'name email');

    if (!ticket || ticket.isDeleted) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found',
      });
    }

    if (req.user.role === ROLES.EMPLOYEE) {
      const allowedProjectIds = await getEmployeeAllowedProjectIds(req.user.userId);
      const ticketProjectId = ticket.project?._id ?? ticket.project;
      if (!ticketProjectId || !allowedProjectIds.some((id) => String(id) === String(ticketProjectId))) {
        return res.status(403).json({
          success: false,
          message: 'Access denied',
        });
      }
    }

    /** Fetch sub-tasks for parent tickets (exclude deleted) */
    const subTasks = await Ticket.find({ parent: id, isDeleted: { $ne: true } })
      .populate('createdBy', 'name email')
      .populate('assignedTo', 'name email')
      .populate('reporter', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    const ticketProjectId = ticket.project?._id ?? ticket.project;
    const boardColumns = await getEffectiveBoardColumns(ticketProjectId);
    const subTaskProgress = computeSubTaskProgress(subTasks, boardColumns);
    const progressPercent = subTaskProgress ? subTaskProgress.percent : null;

    const response = ticket.toObject ? ticket.toObject() : ticket;
    response.subTasks = subTasks;
    response.progressPercent = progressPercent;
    response.subTaskProgress = subTaskProgress;

    res.json({
      success: true,
      data: response,
    });
  } catch (error) {
    console.error('Get ticket by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching ticket',
      error: error.message,
    });
  }
};

/**
 * Create new ticket
 */
export const createTicket = async (req, res) => {
  try {
    const {
      title,
      description,
      category,
      priority,
      project: projectId,
      parent: parentId,
      relatedTickets,
      assignedTo,
      reporter: reporterId,
      startDate,
      dueDate,
      labels,
    } = req.body;

    if (!title || !description) {
      return res.status(400).json({
        success: false,
        message: 'Title and description are required',
      });
    }

    const user = await User.findById(req.user.userId);
    if (!user?.company) {
      return res.status(400).json({
        success: false,
        message: 'You must belong to an organization to create tickets',
      });
    }

    if (req.user.role === ROLES.EMPLOYEE && projectId) {
      const allowedProjectIds = await getEmployeeAllowedProjectIds(req.user.userId);
      if (!allowedProjectIds.some((id) => String(id) === String(projectId))) {
        return res.status(403).json({
          success: false,
          message: 'You can only create tickets in projects you are a member of',
        });
      }
    }

    /** When creating a sub-task, parent must exist and belong to same project */
    let projectToUse = projectId;
    if (parentId) {
      const parentTicket = await Ticket.findById(parentId).populate('project', '_id');
      if (!parentTicket) {
        return res.status(400).json({
          success: false,
          message: 'Parent ticket not found',
        });
      }
      const parentProjectId = parentTicket.project?._id ?? parentTicket.project;
      if (!parentProjectId) {
        return res.status(400).json({
          success: false,
          message: 'Parent ticket must belong to a project',
        });
      }
      projectToUse = String(parentProjectId);
      if (req.user.role === ROLES.EMPLOYEE) {
        const allowedProjectIds = await getEmployeeAllowedProjectIds(req.user.userId);
        if (!allowedProjectIds.some((id) => String(id) === String(projectToUse))) {
          return res.status(403).json({
            success: false,
            message: 'Access denied to parent ticket project',
          });
        }
      }
    }

    let validatedRelatedTicketIds = [];
    if (relatedTickets !== undefined) {
      if (!Array.isArray(relatedTickets)) {
        return res.status(400).json({
          success: false,
          message: 'relatedTickets must be an array of ticket ids',
        });
      }
      const uniqueIds = [...new Set(relatedTickets.map((id) => String(id).trim()).filter(Boolean))];
      const relationQuery = {
        _id: { $in: uniqueIds },
        isDeleted: { $ne: true },
      };
      if (projectToUse) relationQuery.project = projectToUse;
      const relationTickets = await Ticket.find(relationQuery).select('_id').lean();
      if (relationTickets.length !== uniqueIds.length) {
        return res.status(400).json({
          success: false,
          message: 'All related tickets must exist and belong to the same project',
        });
      }
      validatedRelatedTicketIds = relationTickets.map((t) => t._id);
    }

    let ticketCode = null;
    if (projectToUse) {
      const project = await Project.findByIdAndUpdate(
        projectToUse,
        { $inc: { ticketCounter: 1 } },
        { new: true }
      )
        .select('key ticketCounter')
        .lean();
      if (project?.key != null) {
        const num = project.ticketCounter ?? 1;
        ticketCode = `${String(project.key).toUpperCase()}-${num}`;
      }
    }

    let defaultReporter = reporterId;
    if (!defaultReporter && user.company) {
      const companyUser = await User.findOne({ company: user.company, role: ROLES.COMPANY })
        .select('_id')
        .lean();
      defaultReporter = companyUser?._id ?? req.user.userId;
    }
    if (!defaultReporter) defaultReporter = req.user.userId;

    const ticket = await Ticket.create({
      code: ticketCode,
      title,
      description,
      category: category || 'other',
      priority: priority || 'medium',
      createdBy: req.user.userId,
      reporter: defaultReporter,
      company: user.company,
      project: projectToUse || undefined,
      parent: parentId || undefined,
      relatedTickets: validatedRelatedTicketIds,
      assignedTo: assignedTo || undefined,
      startDate: startDate ? new Date(startDate) : undefined,
      dueDate: dueDate ? new Date(dueDate) : undefined,
      labels: Array.isArray(labels) ? labels.filter(Boolean).map((l) => String(l).trim()) : [],
      status: 'open',
    });

    ticket.messages.push({
      isActivity: true,
      performedBy: req.user.userId,
      text: 'Ticket created',
    });
    await ticket.save();

    const populatedTicket = await Ticket.findById(ticket._id)
      .populate('createdBy', 'name email')
      .populate('reporter', 'name email')
      .populate('company', 'name')
      .populate('project', 'name key')
      .populate('messages.performedBy', 'name email');

    res.status(201).json({
      success: true,
      message: 'Ticket created successfully',
      data: populatedTicket,
    });
  } catch (error) {
    console.error('Create ticket error:', error);
    res.status(400).json({
      success: false,
      message: 'Error creating ticket',
      error: error.message,
    });
  }
};

/**
 * Update ticket
 */
export const updateTicket = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      status,
      title,
      description,
      priority,
      assignedTo,
      progress,
      relatedTickets,
      reporter: reporterId,
      startDate,
      dueDate,
      labels,
    } = req.body;

    const ticket = await Ticket.findById(id);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found',
      });
    }

    const projectId = ticket.project?._id ?? ticket.project;
    let effectiveBoardColumns = [];

    /** Validate status against project's board columns */
    if (status) {
      effectiveBoardColumns = await getEffectiveBoardColumns(projectId);
      const validStatuses = effectiveBoardColumns.map((c) => c.id);
      if (!validStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: `Status "${status}" is not valid for this project. Valid: ${validStatuses.join(', ')}`,
        });
      }
    } else if (projectId) {
      effectiveBoardColumns = await getEffectiveBoardColumns(projectId);
    }

    const statusLabels = Object.fromEntries(effectiveBoardColumns.map((c) => [c.id, c.label]));

    /** Parent cannot move to last column until all sub-tasks are in the last column */
    if (status && effectiveBoardColumns.length > 0) {
      const lastColId = effectiveBoardColumns[effectiveBoardColumns.length - 1]?.id;
      if (status === lastColId) {
        const subTasks = await Ticket.find({ parent: id }).select('status').lean();
        if (subTasks.length > 0) {
          const incompleteCount = subTasks.filter((st) => st.status !== lastColId).length;
          if (incompleteCount > 0) {
            return res.status(400).json({
              success: false,
              message: `Cannot move parent to "${status}" until all ${subTasks.length} sub-task(s) are in the last column. ${incompleteCount} remaining.`,
            });
          }
        }
      }
    }

    if (req.user.role === ROLES.EMPLOYEE) {
      const allowedProjectIds = await getEmployeeAllowedProjectIds(req.user.userId);
      const ticketProjectId = ticket.project?._id ?? ticket.project;
      if (!ticketProjectId || !allowedProjectIds.some((p) => String(p) === String(ticketProjectId))) {
        return res.status(403).json({
          success: false,
          message: 'Access denied',
        });
      }
    }

    const priorityLabels = { low: 'Low', medium: 'Medium', high: 'High', urgent: 'Urgent' };
    const actor = await User.findById(req.user.userId).select('name email');
    const actorName = actor?.name || actor?.email || 'Someone';

    const activityLines = [];
    if (title !== undefined && String((ticket.title || '').trim()) !== String(title).trim()) {
      if (!String(title).trim()) {
        return res.status(400).json({
          success: false,
          message: 'Title cannot be empty',
        });
      }
      activityLines.push(`${actorName} updated the title`);
    }
    if (description !== undefined) {
      if (String(description).trim() === '') {
        return res.status(400).json({
          success: false,
          message: 'Description cannot be empty',
        });
      }
      if (String((ticket.description || '').trim()) !== String(description).trim()) {
        activityLines.push(`${actorName} updated the description`);
      }
    }
    if (status && String(ticket.status) !== String(status)) {
      activityLines.push(`${actorName} moved status from "${statusLabels[ticket.status] || ticket.status}" to "${statusLabels[status] || status}"`);
    }
    if (priority && String(ticket.priority) !== String(priority)) {
      activityLines.push(`${actorName} changed priority from "${priorityLabels[ticket.priority] || ticket.priority}" to "${priorityLabels[priority] || priority}"`);
    }
    if (assignedTo !== undefined) {
      const oldId = ticket.assignedTo ? String(ticket.assignedTo) : '';
      const newId = assignedTo ? String(assignedTo) : '';
      if (oldId !== newId) {
        if (!newId) {
          activityLines.push(`${actorName} unassigned this ticket`);
        } else {
          const assignee = await User.findById(assignedTo).select('name email');
          const assigneeName = assignee?.name || assignee?.email || 'someone';
          activityLines.push(`${actorName} assigned this ticket to ${assigneeName}`);
        }
      }
    }
    if (progress !== undefined && String((ticket.progress || '').trim()) !== String(progress).trim()) {
      activityLines.push(`${actorName} updated progress`);
    }
    if (reporterId !== undefined) {
      const oldId = ticket.reporter ? String(ticket.reporter) : '';
      const newId = reporterId ? String(reporterId) : '';
      if (oldId !== newId) {
        if (!newId) {
          activityLines.push(`${actorName} removed reporter`);
        } else {
          const reporter = await User.findById(reporterId).select('name email');
          const reporterName = reporter?.name || reporter?.email || 'someone';
          activityLines.push(`${actorName} changed reporter to ${reporterName}`);
        }
      }
    }
    if (startDate !== undefined) {
      const oldVal = ticket.startDate ? ticket.startDate.toISOString().slice(0, 10) : '';
      const newVal = startDate ? new Date(startDate).toISOString().slice(0, 10) : '';
      if (oldVal !== newVal) activityLines.push(`${actorName} updated start date`);
    }
    if (dueDate !== undefined) {
      const oldVal = ticket.dueDate ? ticket.dueDate.toISOString().slice(0, 10) : '';
      const newVal = dueDate ? new Date(dueDate).toISOString().slice(0, 10) : '';
      if (oldVal !== newVal) activityLines.push(`${actorName} updated due date`);
    }
    if (labels !== undefined) {
      const oldStr = (ticket.labels || []).sort().join(',');
      const newStr = (Array.isArray(labels) ? labels : []).filter(Boolean).map((l) => String(l).trim()).sort().join(',');
      if (oldStr !== newStr) activityLines.push(`${actorName} updated labels`);
    }

    const updateData = {};
    if (title !== undefined) updateData.title = String(title).trim();
    if (description !== undefined) updateData.description = String(description);
    if (status) {
      updateData.status = status;
      if (status === 'resolved') updateData.resolvedAt = new Date();
      if (status === 'closed') updateData.closedAt = new Date();
    }
    if (priority) updateData.priority = priority;
    if (assignedTo !== undefined) updateData.assignedTo = assignedTo || null;
    if (relatedTickets !== undefined) {
      if (!Array.isArray(relatedTickets)) {
        return res.status(400).json({
          success: false,
          message: 'relatedTickets must be an array of ticket ids',
        });
      }
      const uniqueIds = [...new Set(relatedTickets.map((x) => String(x).trim()).filter(Boolean))]
        .filter((x) => x !== String(ticket._id));
      const relationQuery = {
        _id: { $in: uniqueIds },
        isDeleted: { $ne: true },
      };
      if (projectId) relationQuery.project = projectId;
      const relationTickets = await Ticket.find(relationQuery).select('_id').lean();
      if (relationTickets.length !== uniqueIds.length) {
        return res.status(400).json({
          success: false,
          message: 'All related tickets must exist and belong to the same project',
        });
      }
      updateData.relatedTickets = relationTickets.map((t) => t._id);
      activityLines.push(`${actorName} updated related tickets`);
    }
    if (progress !== undefined) updateData.progress = progress;
    if (reporterId !== undefined) updateData.reporter = reporterId || null;
    if (startDate !== undefined) updateData.startDate = startDate ? new Date(startDate) : null;
    if (dueDate !== undefined) updateData.dueDate = dueDate ? new Date(dueDate) : null;
    if (labels !== undefined) updateData.labels = Array.isArray(labels) ? labels.filter(Boolean).map((l) => String(l).trim()) : [];

    for (const text of activityLines) {
      ticket.messages.push({
        isActivity: true,
        performedBy: req.user.userId,
        text,
      });
    }
    Object.assign(ticket, updateData);
    await ticket.save();

    const updatedTicket = await Ticket.findById(id)
      .populate('createdBy', 'name email')
      .populate('assignedTo', 'name email')
      .populate('reporter', 'name email')
      .populate('company', 'name')
      .populate('project', 'name key')
      .populate('messages.sender', 'name email')
      .populate('messages.performedBy', 'name email');

    res.json({
      success: true,
      message: 'Ticket updated successfully',
      data: updatedTicket,
    });
  } catch (error) {
    console.error('Update ticket error:', error);
    res.status(400).json({
      success: false,
      message: 'Error updating ticket',
      error: error.message,
    });
  }
};

/**
 * Add work log entry to ticket
 */
export const addWorkLog = async (req, res) => {
  try {
    const { id } = req.params;
    const { timeSpentMinutes: rawMinutes, comment } = req.body;
    const timeSpentMinutes = typeof rawMinutes === 'number' ? rawMinutes : parseInt(rawMinutes, 10);

    if (!Number.isFinite(timeSpentMinutes) || timeSpentMinutes < 1) {
      return res.status(400).json({
        success: false,
        message: 'Time spent (in minutes) is required and must be at least 1',
      });
    }

    const ticket = await Ticket.findById(id);
    if (!ticket || ticket.isDeleted) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found',
      });
    }

    if (req.user.role === ROLES.EMPLOYEE) {
      const allowedProjectIds = await getEmployeeAllowedProjectIds(req.user.userId);
      const ticketProjectId = ticket.project?._id ?? ticket.project;
      if (!ticketProjectId || !allowedProjectIds.some((p) => String(p) === String(ticketProjectId))) {
        return res.status(403).json({
          success: false,
          message: 'Access denied',
        });
      }
    }

    ticket.workLogs = ticket.workLogs || [];
    ticket.workLogs.push({
      user: req.user.userId,
      timeSpentMinutes: Math.round(timeSpentMinutes),
      comment: comment ? String(comment).trim() : '',
    });
    await ticket.save();

    const updatedTicket = await Ticket.findById(id)
      .populate('createdBy', 'name email')
      .populate('assignedTo', 'name email')
      .populate('reporter', 'name email')
      .populate('company', 'name')
      .populate('project', 'name key')
      .populate('messages.sender', 'name email')
      .populate('messages.performedBy', 'name email')
      .populate('workLogs.user', 'name email');

    res.status(201).json({
      success: true,
      message: 'Work log added successfully',
      data: updatedTicket,
    });
  } catch (error) {
    console.error('Add work log error:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding work log',
      error: error.message,
    });
  }
};

/**
 * Delete ticket (soft delete). Only company admins and superadmin can delete.
 */
export const deleteTicket = async (req, res) => {
  try {
    const { id } = req.params;

    if (req.user.role !== ROLES.COMPANY && req.user.role !== ROLES.SUPERADMIN) {
      return res.status(403).json({
        success: false,
        message: 'Only organization admins can delete tickets',
      });
    }

    const ticket = await Ticket.findById(id);
    if (!ticket || ticket.isDeleted) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found',
      });
    }

    const user = await User.findById(req.user.userId);
    if (req.user.role === ROLES.COMPANY && user?.company) {
      const ticketCompanyId = ticket.company?._id ?? ticket.company;
      if (!ticketCompanyId || String(ticketCompanyId) !== String(user.company)) {
        return res.status(403).json({
          success: false,
          message: 'You can only delete tickets in your organization',
        });
      }
    }

    const subTaskCount = await Ticket.countDocuments({
      parent: id,
      isDeleted: { $ne: true },
    });
    if (subTaskCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete parent ticket – it has ${subTaskCount} sub-task(s). Delete or reassign them first.`,
      });
    }

    ticket.isDeleted = true;
    await ticket.save();

    res.json({
      success: true,
      message: 'Ticket deleted successfully',
    });
  } catch (error) {
    console.error('Delete ticket error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting ticket',
      error: error.message,
    });
  }
};

/**
 * Add message to ticket
 */
export const addMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const { text, attachments } = req.body;

    if (!text) {
      return res.status(400).json({
        success: false,
        message: 'Message text is required',
      });
    }

    const ticket = await Ticket.findById(id);
    if (!ticket || ticket.isDeleted) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found',
      });
    }

    if (req.user.role === ROLES.EMPLOYEE) {
      const allowedProjectIds = await getEmployeeAllowedProjectIds(req.user.userId);
      const ticketProjectId = ticket.project?._id ?? ticket.project;
      if (!ticketProjectId || !allowedProjectIds.some((p) => String(p) === String(ticketProjectId))) {
        return res.status(403).json({
          success: false,
          message: 'Access denied',
        });
      }
    }

    ticket.messages.push({
      sender: req.user.userId,
      text,
      attachments: attachments || [],
    });

    if (ticket.status === 'closed') {
      ticket.status = 'open';
    }

    await ticket.save();

    const updatedTicket = await Ticket.findById(id)
      .populate('createdBy', 'name email')
      .populate('assignedTo', 'name email')
      .populate('messages.sender', 'name email')
      .populate('messages.performedBy', 'name email');

    res.json({
      success: true,
      message: 'Message added successfully',
      data: updatedTicket,
    });
  } catch (error) {
    console.error('Add message error:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding message',
      error: error.message,
    });
  }
};
