import Project from '../models/project.model.js';
import ProjectMember from '../models/projectMember.model.js';
import Ticket from '../models/ticket.model.js';
import ProjectBackendFlow from '../models/projectBackendFlow.model.js';
import CompanySubscription from '../../management/models/companySubscription.model.js';
import { User } from '../../../shared/models/index.js';
import { ROLES } from '../../../constants/index.js';
import { isWithinLimit, getPlanLimit } from '../../management/utils/usageHelpers.js';
import { getEffectiveBoardColumns } from '../utils/boardColumns.js';

const DEFAULT_BACKEND_FLOW = {
  nodes: [
    {
      id: 'user',
      label: 'User',
      entityType: 'model',
      fields: [
        { name: 'id', type: 'ObjectId' },
        { name: 'name', type: 'String' },
        { name: 'email', type: 'String' },
      ],
      position: { x: 60, y: 120 },
    },
    {
      id: 'order',
      label: 'Order',
      entityType: 'model',
      fields: [
        { name: 'id', type: 'ObjectId' },
        { name: 'userId', type: 'ObjectId' },
        { name: 'number', type: 'String' },
        { name: 'productId', type: 'ObjectId' },
      ],
      position: { x: 420, y: 120 },
    },
    {
      id: 'product',
      label: 'Product',
      entityType: 'model',
      fields: [
        { name: 'id', type: 'ObjectId' },
        { name: 'name', type: 'String' },
        { name: 'qty', type: 'Number' },
        { name: 'userId', type: 'ObjectId' },
      ],
      position: { x: 780, y: 120 },
    },
  ],
  edges: [
    {
      id: 'order-user',
      source: 'order',
      target: 'user',
      label: 'Order.userId -> User.id',
      relationType: 'belongs_to',
      sourceField: 'userId',
      targetField: 'id',
    },
    {
      id: 'order-product',
      source: 'order',
      target: 'product',
      label: 'Order.productId -> Product.id',
      relationType: 'belongs_to',
      sourceField: 'productId',
      targetField: 'id',
    },
    {
      id: 'product-user',
      source: 'product',
      target: 'user',
      label: 'Product.userId -> User.id',
      relationType: 'belongs_to',
      sourceField: 'userId',
      targetField: 'id',
    },
  ],
};

const ensureValidBackendFlow = (flow) => {
  const nodes = Array.isArray(flow?.nodes) ? flow.nodes : [];
  const edges = Array.isArray(flow?.edges) ? flow.edges : [];

  const cleanedNodes = nodes
    .map((node) => ({
      id: node?.id ? String(node.id).trim() : '',
      label: node?.label ? String(node.label).trim() : '',
      entityType: node?.entityType ? String(node.entityType).trim() : 'entity',
      fields: Array.isArray(node?.fields)
        ? node.fields
            .map((field) => ({
              name: field?.name ? String(field.name).trim() : '',
              type: field?.type ? String(field.type).trim() : '',
            }))
            .filter((field) => field.name)
        : [],
      position: {
        x: Number.isFinite(Number(node?.position?.x)) ? Number(node.position.x) : 0,
        y: Number.isFinite(Number(node?.position?.y)) ? Number(node.position.y) : 0,
      },
    }))
    .filter((node) => node.id && node.label);

  const nodeIdSet = new Set(cleanedNodes.map((node) => node.id));
  const cleanedEdges = edges
    .map((edge) => ({
      id: edge?.id ? String(edge.id).trim() : '',
      source: edge?.source ? String(edge.source).trim() : '',
      target: edge?.target ? String(edge.target).trim() : '',
      label: edge?.label ? String(edge.label).trim() : '',
      relationType: edge?.relationType ? String(edge.relationType).trim() : 'reference',
      sourceField: edge?.sourceField ? String(edge.sourceField).trim() : '',
      targetField: edge?.targetField ? String(edge.targetField).trim() : '',
    }))
    .filter((edge) => edge.id && edge.source && edge.target);

  for (const edge of cleanedEdges) {
    if (!nodeIdSet.has(edge.source) || !nodeIdSet.has(edge.target)) {
      throw new Error(`Invalid edge "${edge.id}": source/target node not found`);
    }
  }

  return { nodes: cleanedNodes, edges: cleanedEdges };
};

const checkProjectAccess = async ({ req, projectId }) => {
  const user = await User.findById(req.user.userId).select('company');
  const project = await Project.findById(projectId).populate('company', 'name');
  if (!project) return { error: { status: 404, message: 'Project not found' } };

  const projectCompanyId = project.company?._id ?? project.company;
  const isCompanyOrSuperadmin = req.user.role === ROLES.SUPERADMIN || req.user.role === ROLES.COMPANY;
  const sameOrg = String(projectCompanyId) === String(user?.company);

  if (!isCompanyOrSuperadmin || !sameOrg) {
    if (req.user.role !== ROLES.EMPLOYEE) {
      return { error: { status: 403, message: 'Access denied' } };
    }
    const member = await ProjectMember.findOne({ project: projectId, user: req.user.userId }).select('_id');
    if (!member) return { error: { status: 403, message: 'Access denied' } };
  }

  return { project, user };
};

/**
 * Get all projects: company/superadmin see all org projects; employees see only projects they're invited to
 */
export const getAllProjects = async (req, res) => {
  try {
    const { page = 1, limit = 50, companyId } = req.query;
    const user = await User.findById(req.user.userId).select('company');

    let targetCompany = user?.company;
    if (companyId && (req.user.role === ROLES.SUPERADMIN || String(user?.company) === String(companyId))) {
      targetCompany = companyId;
    }

    if (!targetCompany) {
      return res.json({
        success: true,
        data: { projects: [], pagination: { page: 1, limit: parseInt(limit), total: 0, pages: 0 } },
      });
    }

    let query = { company: targetCompany };

    if (req.user.role === ROLES.EMPLOYEE) {
      const memberDocs = await ProjectMember.find({ user: req.user.userId }).select('project');
      const projectIds = memberDocs.map((m) => m.project);
      if (projectIds.length === 0) {
        return res.json({
          success: true,
          data: { projects: [], pagination: { page: 1, limit: parseInt(limit), total: 0, pages: 0 } },
        });
      }
      query._id = { $in: projectIds };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [projects, total] = await Promise.all([
      Project.find(query)
        .populate('company', 'name')
        .populate('createdBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Project.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        projects,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error('Get all projects error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching projects',
      error: error.message,
    });
  }
};

/**
 * Get project by ID
 */
export const getProjectById = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(req.user.userId).select('company');

    const project = await Project.findById(id)
      .populate('company', 'name')
      .populate('createdBy', 'name email');

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found',
      });
    }

    const projectCompanyId = project.company?._id ?? project.company;
    const isCompanyOrSuperadmin = req.user.role === ROLES.SUPERADMIN || req.user.role === ROLES.COMPANY;
    const sameOrg = String(projectCompanyId) === String(user?.company);

    if (isCompanyOrSuperadmin && sameOrg) {
      return res.json({ success: true, data: project });
    }

    if (req.user.role === ROLES.EMPLOYEE) {
      const member = await ProjectMember.findOne({ project: id, user: req.user.userId });
      if (member) {
        return res.json({ success: true, data: project });
      }
    }

    return res.status(403).json({
      success: false,
      message: 'Access denied',
    });
  } catch (error) {
    console.error('Get project error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching project',
      error: error.message,
    });
  }
};

/**
 * Create project (organization/company only)
 */
export const createProject = async (req, res) => {
  try {
    const { name, key, description } = req.body;
    const user = await User.findById(req.user.userId).select('company');

    if (!user?.company) {
      return res.status(400).json({
        success: false,
        message: 'You must belong to an organization to create projects',
      });
    }

    if (req.user.role !== ROLES.SUPERADMIN && req.user.role !== ROLES.COMPANY) {
      return res.status(403).json({
        success: false,
        message: 'Only the organization (company) can create projects. Employees cannot create projects.',
      });
    }

    const projectKey = (key || name?.slice(0, 4) || 'PROJ').toUpperCase().replace(/\s+/g, '').slice(0, 10);
    const existing = await Project.findOne({ company: user.company, key: projectKey });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `Project key "${projectKey}" already exists in your organization`,
      });
    }

    if (req.user.role !== ROLES.SUPERADMIN) {
      const subscription = await CompanySubscription.findOne({
        company: user.company,
        status: 'active',
      })
        .populate('plan')
        .lean();
      if (subscription?.plan) {
        const withinLimit = await isWithinLimit(
          'company',
          user.company,
          subscription.plan,
          null,
          'projects',
          1
        );
        if (!withinLimit) {
          const limit = getPlanLimit(subscription.plan, 'projects');
          return res.status(403).json({
            success: false,
            message: `Project limit reached (${limit} projects). Upgrade your plan to create more.`,
          });
        }
      }
    }

    const project = await Project.create({
      name: name || projectKey,
      key: projectKey,
      description: description || '',
      company: user.company,
      createdBy: req.user.userId,
    });

    const populated = await Project.findById(project._id)
      .populate('company', 'name')
      .populate('createdBy', 'name email');

    res.status(201).json({
      success: true,
      message: 'Project created successfully',
      data: populated,
    });
  } catch (error) {
    console.error('Create project error:', error);
    res.status(400).json({
      success: false,
      message: 'Error creating project',
      error: error.message,
    });
  }
};

/**
 * Update project
 */
export const updateProject = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, boardColumns } = req.body;
    const user = await User.findById(req.user.userId).select('company');

    const project = await Project.findById(id);
    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found',
      });
    }

    if (req.user.role !== ROLES.SUPERADMIN && String(project.company) !== String(user?.company)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
      });
    }

    if (name) project.name = name;
    if (description !== undefined) project.description = description;
    if (boardColumns !== undefined) {
      if (!Array.isArray(boardColumns)) {
        return res.status(400).json({
          success: false,
          message: 'boardColumns must be an array of { id, label }',
        });
      }
      const seen = new Set();
      const valid = [];
      for (const col of boardColumns) {
        const id = col?.id ? String(col.id).trim().toLowerCase().replace(/\s+/g, '-') : null;
        const label = col?.label ? String(col.label).trim() : null;
        if (!id || !label) continue;
        if (seen.has(id)) continue;
        seen.add(id);
        valid.push({ id, label });
      }
      const newIds = new Set(valid.map((c) => c.id));
      const currentCols = await getEffectiveBoardColumns(id);
      const removedIds = currentCols.filter((c) => !newIds.has(c.id)).map((c) => c.id);
      if (removedIds.length > 0) {
        for (const statusId of removedIds) {
          const count = await Ticket.countDocuments({
            project: id,
            status: statusId,
            isDeleted: { $ne: true },
          });
          if (count > 0) {
            const col = currentCols.find((c) => c.id === statusId);
            const label = col?.label ?? statusId;
            return res.status(400).json({
              success: false,
              message: `Cannot remove "${label}" – ${count} ticket(s) are in this column. Move or resolve them first.`,
            });
          }
        }
      }
      project.boardColumns = valid.length > 0 ? valid : undefined;
    }
    await project.save();

    const updated = await Project.findById(id)
      .populate('company', 'name')
      .populate('createdBy', 'name email');

    res.json({
      success: true,
      message: 'Project updated successfully',
      data: updated,
    });
  } catch (error) {
    console.error('Update project error:', error);
    res.status(400).json({
      success: false,
      message: 'Error updating project',
      error: error.message,
    });
  }
};

/**
 * Get project members (employees invited to this project). Company/superadmin only, or members can list.
 */
export const getProjectMembers = async (req, res) => {
  try {
    const { id: projectId } = req.params;
    const user = await User.findById(req.user.userId).select('company');

    const project = await Project.findById(projectId).select('company');
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const isCompanyOrSuperadmin = req.user.role === ROLES.SUPERADMIN || req.user.role === ROLES.COMPANY;
    const sameOrg = String(project.company) === String(user?.company);
    const isMember = await ProjectMember.findOne({ project: projectId, user: req.user.userId });

    if (!isCompanyOrSuperadmin || !sameOrg) {
      if (req.user.role !== ROLES.EMPLOYEE || !isMember) {
        return res.status(403).json({ success: false, message: 'Access denied' });
      }
    }

    const members = await ProjectMember.find({ project: projectId })
      .populate('user', 'name email')
      .populate('addedBy', 'name email');

    res.json({
      success: true,
      data: { members: members.map((m) => ({ _id: m._id, user: m.user, addedBy: m.addedBy })) },
    });
  } catch (error) {
    console.error('Get project members error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching project members',
      error: error.message,
    });
  }
};

/**
 * Invite employee to project. Company/superadmin only.
 */
export const addProjectMember = async (req, res) => {
  try {
    const { id: projectId } = req.params;
    const { userId } = req.body;
    const user = await User.findById(req.user.userId).select('company');

    if (req.user.role !== ROLES.SUPERADMIN && req.user.role !== ROLES.COMPANY) {
      return res.status(403).json({
        success: false,
        message: 'Only the organization can invite employees to a project',
      });
    }

    if (!userId) {
      return res.status(400).json({ success: false, message: 'userId is required' });
    }

    const project = await Project.findById(projectId).select('company');
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    if (String(project.company) !== String(user?.company)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const toAdd = await User.findById(userId).select('company role');
    if (!toAdd || String(toAdd.company) !== String(project.company)) {
      return res.status(400).json({
        success: false,
        message: 'User must belong to the same organization',
      });
    }

    const existing = await ProjectMember.findOne({ project: projectId, user: userId });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'User is already a member of this project',
      });
    }

    const member = await ProjectMember.create({
      project: projectId,
      user: userId,
      addedBy: req.user.userId,
    });

    const populated = await ProjectMember.findById(member._id)
      .populate('user', 'name email')
      .populate('addedBy', 'name email');

    res.status(201).json({
      success: true,
      message: 'Member added to project',
      data: populated,
    });
  } catch (error) {
    console.error('Add project member error:', error);
    res.status(400).json({
      success: false,
      message: 'Error adding member',
      error: error.message,
    });
  }
};

/**
 * Remove member from project. Company/superadmin only.
 */
export const removeProjectMember = async (req, res) => {
  try {
    const { id: projectId, userId } = req.params;
    const user = await User.findById(req.user.userId).select('company');

    if (req.user.role !== ROLES.SUPERADMIN && req.user.role !== ROLES.COMPANY) {
      return res.status(403).json({
        success: false,
        message: 'Only the organization can remove members from a project',
      });
    }

    const project = await Project.findById(projectId).select('company');
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    if (String(project.company) !== String(user?.company)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const deleted = await ProjectMember.findOneAndDelete({ project: projectId, user: userId });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Member not found in this project' });
    }

    res.json({
      success: true,
      message: 'Member removed from project',
    });
  } catch (error) {
    console.error('Remove project member error:', error);
    res.status(500).json({
      success: false,
      message: 'Error removing member',
      error: error.message,
    });
  }
};

/**
 * Get project flow graph data (project + tickets + relations)
 */
export const getProjectFlow = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(req.user.userId).select('company');

    const project = await Project.findById(id).populate('company', 'name');
    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found',
      });
    }

    const projectCompanyId = project.company?._id ?? project.company;
    const isCompanyOrSuperadmin = req.user.role === ROLES.SUPERADMIN || req.user.role === ROLES.COMPANY;
    const sameOrg = String(projectCompanyId) === String(user?.company);

    if (!isCompanyOrSuperadmin || !sameOrg) {
      if (req.user.role !== ROLES.EMPLOYEE) {
        return res.status(403).json({ success: false, message: 'Access denied' });
      }
      const member = await ProjectMember.findOne({ project: id, user: req.user.userId }).select('_id');
      if (!member) {
        return res.status(403).json({ success: false, message: 'Access denied' });
      }
    }

    const tickets = await Ticket.find({ project: id, isDeleted: { $ne: true } })
      .select('_id code title status priority parent relatedTickets assignedTo reporter createdAt')
      .populate('assignedTo', 'name email')
      .populate('reporter', 'name email')
      .lean();

    const ticketIds = new Set(tickets.map((t) => String(t._id)));
    const parent = [];
    const related = [];
    const contains = [];

    for (const t of tickets) {
      const hasValidParent = t.parent && ticketIds.has(String(t.parent));
      if (hasValidParent) {
        parent.push({ from: String(t.parent), to: String(t._id) });
      } else {
        contains.push({ from: String(project._id), to: String(t._id) });
      }
      for (const rel of t.relatedTickets || []) {
        const relId = String(rel);
        if (!ticketIds.has(relId) || relId === String(t._id)) continue;
        const a = String(t._id);
        const b = relId;
        const key = a < b ? `${a}::${b}` : `${b}::${a}`;
        related.push({ key, from: a, to: b });
      }
    }

    const seen = new Set();
    const dedupedRelated = related
      .filter((r) => {
        if (seen.has(r.key)) return false;
        seen.add(r.key);
        return true;
      })
      .map(({ from, to }) => ({ from, to }));

    res.json({
      success: true,
      data: {
        project: {
          _id: project._id,
          key: project.key,
          name: project.name,
          description: project.description,
          company: project.company,
        },
        tickets,
        relations: {
          contains,
          parent,
          related: dedupedRelated,
        },
      },
    });
  } catch (error) {
    console.error('Get project flow error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching project flow',
      error: error.message,
    });
  }
};

/**
 * Get editable backend architecture flow for a project.
 */
export const getProjectBackendFlow = async (req, res) => {
  try {
    const { id } = req.params;
    const access = await checkProjectAccess({ req, projectId: id });
    if (access.error) {
      return res.status(access.error.status).json({ success: false, message: access.error.message });
    }

    const doc = await ProjectBackendFlow.findOne({ project: id }).lean();
    const flow = doc ?? { project: id, ...DEFAULT_BACKEND_FLOW };

    res.json({
      success: true,
      data: {
        project: {
          _id: access.project._id,
          key: access.project.key,
          name: access.project.name,
          description: access.project.description,
          company: access.project.company,
        },
        flow: {
          nodes: flow.nodes ?? [],
          edges: flow.edges ?? [],
        },
        source: doc ? 'saved' : 'default',
      },
    });
  } catch (error) {
    console.error('Get project backend flow error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching backend flow',
      error: error.message,
    });
  }
};

/**
 * Save editable backend architecture flow for a project.
 */
export const updateProjectBackendFlow = async (req, res) => {
  try {
    const { id } = req.params;
    const access = await checkProjectAccess({ req, projectId: id });
    if (access.error) {
      return res.status(access.error.status).json({ success: false, message: access.error.message });
    }

    const { flow } = req.body || {};
    if (!flow || typeof flow !== 'object') {
      return res.status(400).json({
        success: false,
        message: 'flow object is required',
      });
    }

    const validFlow = ensureValidBackendFlow(flow);
    const updated = await ProjectBackendFlow.findOneAndUpdate(
      { project: id },
      {
        $set: {
          nodes: validFlow.nodes,
          edges: validFlow.edges,
          updatedBy: req.user.userId,
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean();

    res.json({
      success: true,
      message: 'Backend flow updated successfully',
      data: {
        project: {
          _id: access.project._id,
          key: access.project.key,
          name: access.project.name,
          description: access.project.description,
          company: access.project.company,
        },
        flow: {
          nodes: updated?.nodes ?? [],
          edges: updated?.edges ?? [],
        },
      },
    });
  } catch (error) {
    console.error('Update project backend flow error:', error);
    res.status(400).json({
      success: false,
      message: 'Error updating backend flow',
      error: error.message,
    });
  }
};
