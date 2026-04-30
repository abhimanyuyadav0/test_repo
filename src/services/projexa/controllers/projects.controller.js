import ProjexaProject from '../models/project.model.js';

function normalizeList(value) {
  const arr = Array.isArray(value) ? value : [];
  return arr
    .map((v) => String(v ?? '').trim())
    .filter(Boolean);
}

function normalizeTags(value) {
  const arr = normalizeList(value);
  const cleaned = arr
    .flatMap((v) => v.split(/[,\s]+/g))
    .map((v) => v.trim())
    .filter(Boolean)
    .map((v) => (v.startsWith('#') ? v.slice(1) : v))
    .map((v) => v.toLowerCase());
  return Array.from(new Set(cleaned));
}

function pickProject(p) {
  return {
    id: String(p._id),
    title: p.title,
    description: p.description,
    repoUrl: p.repoUrl,
    techStack: Array.isArray(p.techStack) ? p.techStack : [],
    tags: Array.isArray(p.tags) ? p.tags : [],
    author: p.createdBy
      ? {
          id: String(p.createdBy?._id || ''),
          name: p.createdBy?.name,
        }
      : undefined,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export async function listPublicProjects(req, res) {
  try {
    const { q = '', tech, tag, limit = 50 } = req.query;

    const safeLimit = Math.min(Math.max(parseInt(String(limit), 10) || 50, 1), 100);

    const query = { isPublic: true };
    if (tech) query.techStack = String(tech);
    if (tag) query.tags = String(tag).trim().toLowerCase().replace(/^#/, '');

    let cursor = ProjexaProject.find(query)
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 })
      .limit(safeLimit);

    const trimmed = String(q).trim();
    if (trimmed) {
      // Use text index when possible; fallback regex is avoided for performance.
      cursor = ProjexaProject.find({ ...query, $text: { $search: trimmed } })
        .populate('createdBy', 'name email')
        .sort({ score: { $meta: 'textScore' }, createdAt: -1 })
        .limit(safeLimit);
    }

    const projects = await cursor;
    return res.json({ success: true, data: projects.map(pickProject) });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to list projects', error: error.message });
  }
}

export async function getPublicProjectById(req, res) {
  try {
    const { id } = req.params;
    const project = await ProjexaProject.findOne({ _id: id, isPublic: true }).populate(
      'createdBy',
      'name email'
    );
    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });
    return res.json({ success: true, data: pickProject(project) });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch project', error: error.message });
  }
}

export async function createProject(req, res) {
  try {
    const { title, description, repoUrl, techStack, tags, isPublic = true } = req.body || {};
    if (!title || !repoUrl) {
      return res.status(400).json({ success: false, message: 'title and repoUrl are required' });
    }

    const project = await ProjexaProject.create({
      title: String(title).trim(),
      description: description ? String(description).trim() : '',
      repoUrl: String(repoUrl).trim(),
      techStack: normalizeList(techStack),
      tags: normalizeTags(tags),
      isPublic: Boolean(isPublic),
      createdBy: req.user?.userId,
    });

    const hydrated = await ProjexaProject.findById(project._id).populate('createdBy', 'name email');
    return res.status(201).json({ success: true, data: pickProject(hydrated) });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to create project', error: error.message });
  }
}

export async function listMyProjects(req, res) {
  try {
    const { q = '', tech, tag, limit = 50 } = req.query;
    const safeLimit = Math.min(Math.max(parseInt(String(limit), 10) || 50, 1), 100);

    const query = { createdBy: req.user?.userId };
    if (tech) query.techStack = String(tech);
    if (tag) query.tags = String(tag).trim().toLowerCase().replace(/^#/, '');

    let cursor = ProjexaProject.find(query)
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 })
      .limit(safeLimit);

    const trimmed = String(q).trim();
    if (trimmed) {
      cursor = ProjexaProject.find({ ...query, $text: { $search: trimmed } })
        .populate('createdBy', 'name email')
        .sort({ score: { $meta: 'textScore' }, createdAt: -1 })
        .limit(safeLimit);
    }

    const projects = await cursor;
    return res.json({ success: true, data: projects.map(pickProject) });
  } catch (error) {
    return res
      .status(500)
      .json({ success: false, message: 'Failed to list my projects', error: error.message });
  }
}

