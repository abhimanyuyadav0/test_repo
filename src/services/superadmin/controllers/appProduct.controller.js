import AppProduct from '../models/appProduct.model.js';

/**
 * Get all app products (optionally with plans when appProductId is set on plans)
 */
export const getProducts = async (req, res) => {
  try {
    const { active } = req.query;
    const query = active !== undefined ? { isActive: active === 'true' } : {};

    const products = await AppProduct.find(query)
      .populate('defaultPlan', 'name slug price currency')
      .sort({ order: 1, name: 1 })
      .lean();

    res.json({
      success: true,
      data: products,
    });
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching app products',
      error: error.message,
    });
  }
};

/**
 * Get product by appId
 */
export const getProductByAppId = async (req, res) => {
  try {
    const { appId } = req.params;

    const product = await AppProduct.findOne({ appId }).populate('defaultPlan', 'name slug price').lean();

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'App product not found',
      });
    }

    res.json({
      success: true,
      data: product,
    });
  } catch (error) {
    console.error('Get product by appId error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching app product',
      error: error.message,
    });
  }
};

/**
 * Create app product (superadmin only)
 * POST /api/subscriptions/products
 */
export const createProduct = async (req, res) => {
  try {
    const {
      appId,
      name,
      description,
      path,
      icon,
      color,
      external,
      order,
      topics,
      showInProductPages,
      billingEntity,
      isPublic,
      pricePerUser,
      includeInSubscription,
    } = req.body;
    if (!appId || !name || !appId.trim() || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'appId and name are required',
      });
    }
    const existing = await AppProduct.findOne({ appId: appId.trim() });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `Product with appId "${appId}" already exists`,
      });
    }
    const product = await AppProduct.create({
      appId: appId.trim(),
      name: name.trim(),
      description: description?.trim(),
      path: path?.trim() || '',
      icon: icon?.trim() || 'circle',
      color: color?.trim() || '',
      external: external !== false,
      order: order != null ? Number(order) : 0,
      topics: Array.isArray(topics) ? topics : [],
      showInProductPages: showInProductPages !== false,
      billingEntity: billingEntity || 'company',
      isPublic: !!isPublic,
      pricePerUser: pricePerUser != null ? Math.max(0, Number(pricePerUser)) : 0,
      includeInSubscription: includeInSubscription === true,
    });
    res.status(201).json({
      success: true,
      message: 'App product created',
      data: product,
    });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(400).json({
      success: false,
      message: 'Error creating app product',
      error: error.message,
    });
  }
};

/**
 * Update app product (superadmin only)
 * PATCH /api/subscriptions/products/:id
 */
export const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const payload = { ...(req.body || {}) };
    delete payload.id;
    // Only allow metadata updates that do not affect billing/plan logic.
    const allowedKeys = [
      'name',
      'description',
      'path',
      'icon',
      'color',
      'external',
      'order',
      'isPublic',
      'pricePerUser',
      'topics',
      'showInProductPages',
      'includeInSubscription',
    ];
    const updates = Object.fromEntries(
      Object.entries(payload).filter(([key]) => allowedKeys.includes(key))
    );
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No editable fields provided',
      });
    }
    const mongoose = await import('mongoose');
    const isObjectId = mongoose.default.Types.ObjectId.isValid(id) && String(new mongoose.default.Types.ObjectId(id)) === id;
    const product = isObjectId
      ? await AppProduct.findByIdAndUpdate(id, { $set: updates }, { new: true }).lean()
      : await AppProduct.findOneAndUpdate({ appId: id }, { $set: updates }, { new: true }).lean();
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'App product not found',
      });
    }
    res.json({
      success: true,
      message: 'App product updated',
      data: product,
    });
  } catch (error) {
    console.error('Update product error:', error);
    res.status(400).json({
      success: false,
      message: 'Error updating app product',
      error: error.message,
    });
  }
};

/**
 * Delete app product (superadmin only). Fails if any plan references it.
 * DELETE /api/subscriptions/products/:id  (id = MongoDB _id or appId)
 */
export const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const mongoose = await import('mongoose');
    const isObjectId = mongoose.default.Types.ObjectId.isValid(id) && String(new mongoose.default.Types.ObjectId(id)) === id;
    const productToDelete = isObjectId
      ? await AppProduct.findById(id)
      : await AppProduct.findOne({ appId: id });
    if (!productToDelete) {
      return res.status(404).json({
        success: false,
        message: 'App product not found',
      });
    }
    const SubscriptionPlan = (await import('../../management/models/subscriptionPlan.model.js')).default;
    const usedByPlan = await SubscriptionPlan.findOne({
      $or: [
        { appProductId: productToDelete._id },
        { 'includedProducts.appProductId': productToDelete._id },
      ],
    });
    if (usedByPlan) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete product: it is used by one or more subscription plans. Remove it from plans first.',
      });
    }
    await AppProduct.findByIdAndDelete(productToDelete._id);
    res.json({
      success: true,
      message: 'App product deleted',
    });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting app product',
      error: error.message,
    });
  }
};

/**
 * Seed app products (idempotent – skips existing)
 * POST /api/setup/seed-app-products
 * Body: { products: [...] } – guildadmin sends DEFAULT_APP_PRODUCTS
 */
export const seedAppProducts = async (req, res) => {
  try {
    const products = Array.isArray(req.body?.products) ? req.body.products : [];
    const created = [];
    const skipped = [];

    for (const item of products) {
      const existing = await AppProduct.findOne({ appId: item.appId });
      if (existing) {
        let updated = false;
        if (item.pricePerUser != null) {
          existing.pricePerUser = Number(item.pricePerUser) || 0;
          updated = true;
        }
        if (item.path != null && item.path !== '') {
          existing.path = String(item.path);
          updated = true;
        }
        if (item.icon != null && item.icon !== '') {
          existing.icon = String(item.icon);
          updated = true;
        }
        if (item.color != null && item.color !== '') {
          existing.color = String(item.color);
          updated = true;
        }
        if (item.external !== undefined) {
          existing.external = !!item.external;
          updated = true;
        }
        if (item.order != null) {
          existing.order = Number(item.order) ?? 0;
          updated = true;
        }
        if (Array.isArray(item.topics)) {
          existing.topics = item.topics;
          updated = true;
        }
        if (item.showInProductPages !== undefined) {
          existing.showInProductPages = !!item.showInProductPages;
          updated = true;
        }
        if (item.description != null) {
          existing.description = String(item.description || '');
          updated = true;
        }
        if (item.includeInSubscription !== undefined) {
          existing.includeInSubscription = !!item.includeInSubscription;
          updated = true;
        }
        if (updated) await existing.save();
        if (updated) created.push({ appId: existing.appId, updated: true });
        else skipped.push(item.appId);
        continue;
      }
      const product = await AppProduct.create(item);
      created.push({ appId: product.appId, name: product.name });
    }

    res.json({
      success: true,
      message: 'App products seed completed',
      data: { created, skipped },
    });
  } catch (error) {
    console.error('Seed app products error:', error);
    res.status(500).json({
      success: false,
      message: 'Error seeding app products',
      error: error.message,
    });
  }
};
