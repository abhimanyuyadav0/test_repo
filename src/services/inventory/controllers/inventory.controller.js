import mongoose from 'mongoose';
import InventoryItem, { INVENTORY_PRESET_IDS } from '../models/inventoryItem.model.js';

function isValidPreset(presetId) {
  return INVENTORY_PRESET_IDS.includes(presetId);
}

function serializeItem(doc) {
  const o = doc.toObject ? doc.toObject() : doc;
  return {
    id: String(o._id),
    presetId: o.presetId,
    name: o.name,
    category: o.category ?? '',
    quantity: o.quantity ?? 0,
    unit: o.unit ?? 'ea',
    unitCost: o.unitCost,
    location: o.location ?? '',
    project: o.project ?? '',
    vendor: o.vendor ?? '',
    expenseDate: o.expenseDate ? new Date(o.expenseDate).toISOString() : undefined,
    notes: o.notes ?? '',
    updatedAt: (o.updatedAt && new Date(o.updatedAt).toISOString()) || new Date().toISOString(),
    createdAt: o.createdAt ? new Date(o.createdAt).toISOString() : undefined,
  };
}

function userFilter(req) {
  return { user: new mongoose.Types.ObjectId(String(req.user.userId)) };
}

/**
 * GET /api/inventory/summary?presetId=materials
 */
export const getSummary = async (req, res) => {
  try {
    const { presetId } = req.query;
    if (!presetId || !isValidPreset(presetId)) {
      return res.status(400).json({
        success: false,
        message: 'Query presetId is required and must be one of: ' + INVENTORY_PRESET_IDS.join(', '),
      });
    }

    const base = { ...userFilter(req), presetId };
    const items = await InventoryItem.find(base).lean();
    const totalValue = items.reduce((sum, i) => sum + (Number(i.unitCost) || 0) * (Number(i.quantity) || 0), 0);
    const categories = [...new Set(items.map((i) => i.category).filter(Boolean))];

    return res.json({
      success: true,
      data: {
        presetId,
        count: items.length,
        totalValue,
        categoryCount: categories.length,
        lastUpdated: items.length
          ? new Date(
              items.reduce((latest, i) => {
                const t = i.updatedAt ? new Date(i.updatedAt).getTime() : 0;
                return t > latest ? t : latest;
              }, 0)
            ).toISOString()
          : null,
      },
    });
  } catch (error) {
    console.error('inventory getSummary:', error);
    return res.status(500).json({ success: false, message: 'Failed to load summary', error: error.message });
  }
};

/**
 * GET /api/inventory/items
 */
export const listItems = async (req, res) => {
  try {
    const { presetId, category, search, page = 1, limit = 100 } = req.query;

    if (!presetId || !isValidPreset(presetId)) {
      return res.status(400).json({
        success: false,
        message: 'Query presetId is required and must be one of: ' + INVENTORY_PRESET_IDS.join(', '),
      });
    }

    const query = { ...userFilter(req), presetId };
    if (category) query.category = category;
    if (search && String(search).trim()) {
      const term = String(search).trim();
      const regex = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ name: { $regex: regex } }, { notes: { $regex: regex } }];
    }

    const skip = (Math.max(1, parseInt(page, 10)) - 1) * Math.min(200, Math.max(1, parseInt(limit, 10)));
    const take = Math.min(200, Math.max(1, parseInt(limit, 10)));

    const [rows, total] = await Promise.all([
      InventoryItem.find(query).sort({ updatedAt: -1 }).skip(skip).limit(take),
      InventoryItem.countDocuments(query),
    ]);

    return res.json({
      success: true,
      data: {
        items: rows.map(serializeItem),
        pagination: {
          page: parseInt(page, 10) || 1,
          limit: take,
          total,
          pages: Math.ceil(total / take) || 1,
        },
      },
    });
  } catch (error) {
    console.error('inventory listItems:', error);
    return res.status(500).json({ success: false, message: 'Failed to list items', error: error.message });
  }
};

/**
 * GET /api/inventory/items/:id
 */
export const getItem = async (req, res) => {
  try {
    const item = await InventoryItem.findOne({ _id: req.params.id, ...userFilter(req) });
    if (!item) {
      return res.status(404).json({ success: false, message: 'Item not found' });
    }
    return res.json({ success: true, data: { item: serializeItem(item) } });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({ success: false, message: 'Invalid item id' });
    }
    console.error('inventory getItem:', error);
    return res.status(500).json({ success: false, message: 'Failed to get item', error: error.message });
  }
};

/**
 * POST /api/inventory/items
 */
export const createItem = async (req, res) => {
  try {
    const body = req.body || {};
    const { presetId, name, category, quantity, unit, unitCost, location, project, vendor, expenseDate, notes } =
      body;

    if (!presetId || !isValidPreset(presetId)) {
      return res.status(400).json({
        success: false,
        message: 'presetId is required and must be one of: ' + INVENTORY_PRESET_IDS.join(', '),
      });
    }
    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: 'name is required' });
    }

    const doc = await InventoryItem.create({
      ...userFilter(req),
      presetId,
      name: String(name).trim(),
      category: category != null ? String(category) : '',
      quantity: quantity != null ? Number(quantity) : 0,
      unit: unit != null ? String(unit) : 'ea',
      unitCost: unitCost != null && unitCost !== '' ? Number(unitCost) : undefined,
      location: location != null ? String(location) : '',
      project: project != null ? String(project) : '',
      vendor: vendor != null ? String(vendor) : '',
      expenseDate: expenseDate ? new Date(expenseDate) : undefined,
      notes: notes != null ? String(notes) : '',
    });

    return res.status(201).json({ success: true, data: { item: serializeItem(doc) } });
  } catch (error) {
    console.error('inventory createItem:', error);
    return res.status(500).json({ success: false, message: 'Failed to create item', error: error.message });
  }
};

/**
 * PATCH /api/inventory/items/:id
 */
export const updateItem = async (req, res) => {
  try {
    const item = await InventoryItem.findOne({ _id: req.params.id, ...userFilter(req) });
    if (!item) {
      return res.status(404).json({ success: false, message: 'Item not found' });
    }

    const body = req.body || {};
    const fields = [
      'name',
      'category',
      'quantity',
      'unit',
      'unitCost',
      'location',
      'project',
      'vendor',
      'notes',
    ];
    for (const f of fields) {
      if (body[f] !== undefined) {
        if (f === 'quantity') item.quantity = Number(body.quantity);
        else if (f === 'unitCost')
          item.unitCost = body.unitCost === '' || body.unitCost == null ? undefined : Number(body.unitCost);
        else if (f === 'name') item.name = String(body.name).trim();
        else item[f] = body[f];
      }
    }
    if (body.expenseDate !== undefined) {
      item.expenseDate = body.expenseDate ? new Date(body.expenseDate) : undefined;
    }
    if (body.presetId !== undefined && isValidPreset(body.presetId)) {
      item.presetId = body.presetId;
    }

    await item.save();
    return res.json({ success: true, data: { item: serializeItem(item) } });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({ success: false, message: 'Invalid item id' });
    }
    console.error('inventory updateItem:', error);
    return res.status(500).json({ success: false, message: 'Failed to update item', error: error.message });
  }
};

/**
 * DELETE /api/inventory/items/:id
 */
export const deleteItem = async (req, res) => {
  try {
    const result = await InventoryItem.deleteOne({ _id: req.params.id, ...userFilter(req) });
    if (result.deletedCount === 0) {
      return res.status(404).json({ success: false, message: 'Item not found' });
    }
    return res.json({ success: true, message: 'Deleted' });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({ success: false, message: 'Invalid item id' });
    }
    console.error('inventory deleteItem:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete item', error: error.message });
  }
};

/**
 * POST /api/inventory/items/import
 * body: { presetId, mode?: 'merge' | 'replace', items: [...] }
 */
export const importItems = async (req, res) => {
  try {
    const { presetId, mode = 'merge', items: rawItems } = req.body || {};

    if (!presetId || !isValidPreset(presetId)) {
      return res.status(400).json({
        success: false,
        message: 'presetId is required and must be one of: ' + INVENTORY_PRESET_IDS.join(', '),
      });
    }
    if (!Array.isArray(rawItems)) {
      return res.status(400).json({ success: false, message: 'items must be an array' });
    }

    const uid = userFilter(req).user;

    if (mode === 'replace') {
      await InventoryItem.deleteMany({ user: uid, presetId });
    }

    const created = [];
    const updated = [];

    for (const row of rawItems) {
      if (!row || !row.name) continue;

      const payload = {
        presetId,
        name: String(row.name).trim(),
        category: row.category != null ? String(row.category) : '',
        quantity: row.quantity != null ? Number(row.quantity) : 0,
        unit: row.unit != null ? String(row.unit) : 'ea',
        unitCost: row.unitCost != null && row.unitCost !== '' ? Number(row.unitCost) : undefined,
        location: row.location != null ? String(row.location) : '',
        project: row.project != null ? String(row.project) : '',
        vendor: row.vendor != null ? String(row.vendor) : '',
        expenseDate: row.expenseDate ? new Date(row.expenseDate) : undefined,
        notes: row.notes != null ? String(row.notes) : '',
      };

      if (mode === 'merge' && row.id && mongoose.isValidObjectId(row.id)) {
        const existing = await InventoryItem.findOne({ _id: row.id, user: uid });
        if (existing) {
          Object.assign(existing, payload);
          await existing.save();
          updated.push(serializeItem(existing));
          continue;
        }
      }

      const doc = await InventoryItem.create({ ...payload, user: uid });
      created.push(serializeItem(doc));
    }

    return res.json({
      success: true,
      data: {
        created: created.length,
        updated: updated.length,
        items: [...created, ...updated],
      },
    });
  } catch (error) {
    console.error('inventory importItems:', error);
    return res.status(500).json({ success: false, message: 'Failed to import items', error: error.message });
  }
};
