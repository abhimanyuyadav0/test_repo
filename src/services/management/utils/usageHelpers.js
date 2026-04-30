import UsageRecord from '../models/usageRecord.model.js';
import { User } from '../../../shared/models/index.js';
import Project from '../../task-deck/models/project.model.js';

/**
 * Get or create usage record for an entity
 */
export async function getUsage(entityType, entityId, productId, metric) {
  let record = await UsageRecord.findOne({
    entityType,
    entityId,
    productId: productId || null,
    metric,
  }).lean();

  if (!record) {
    const actual = await computeUsage(entityType, entityId, metric);
    record = await UsageRecord.findOneAndUpdate(
      { entityType, entityId, productId: productId || null, metric },
      { value: actual },
      { upsert: true, new: true }
    ).lean();
  }
  return record?.value ?? 0;
}

/**
 * Compute current usage from DB (no cache)
 */
export async function computeUsage(entityType, entityId, metric) {
  if (entityType === 'company') {
    if (metric === 'users') {
      const count = await User.countDocuments({ company: entityId });
      return count;
    }
    if (metric === 'projects') {
      const count = await Project.countDocuments({ company: entityId });
      return count;
    }
    if (metric === 'storage_mb') {
      const File = (await import('../models/file.model.js')).default;
      const result = await File.aggregate([
        { $match: { company: entityId } },
        { $group: { _id: null, total: { $sum: '$size' } } },
      ]);
      const bytes = result[0]?.total ?? 0;
      return Math.ceil(bytes / (1024 * 1024));
    }
  }
  return 0;
}

/**
 * Sync usage record with actual computed value
 */
export async function syncUsage(entityType, entityId, productId, metric) {
  const value = await computeUsage(entityType, entityId, metric);
  await UsageRecord.findOneAndUpdate(
    { entityType, entityId, productId: productId || null, metric },
    { value },
    { upsert: true }
  );
  return value;
}

/**
 * Get plan limit for a metric (uses limits object or legacy fields)
 */
const METRIC_TO_LIMIT_KEY = {
  users: 'maxUsers',
  storage_mb: 'maxStorageMB',
  projects: 'maxProjects',
  tickets: 'maxTicketsPerProject',
};

export function getPlanLimit(plan, metric) {
  if (!plan) return null;
  const key = METRIC_TO_LIMIT_KEY[metric];
  if (plan.limits && key && plan.limits[key] !== undefined) return plan.limits[key];
  if (metric === 'users') return plan.maxUsers ?? null;
  if (metric === 'storage_mb') return plan.maxStorage ?? null;
  return null;
}

/**
 * Get primary product ID from plan (for usage scoping).
 * For bundle plans: first included product. For legacy: appProductId.
 */
export function getPlanProductId(plan) {
  if (!plan) return null;
  if (plan.includedProducts?.length > 0) {
    const first = plan.includedProducts[0];
    return first?.appProductId?._id ?? first?.appProductId ?? null;
  }
  return plan.appProductId?._id ?? plan.appProductId ?? null;
}

/**
 * Check if entity is within limit
 */
export async function isWithinLimit(entityType, entityId, plan, productId, metric, delta = 0) {
  const limit = getPlanLimit(plan, metric);
  if (limit === null) return true;
  const pid = productId ?? getPlanProductId(plan);
  const current = await getUsage(entityType, entityId, pid, metric);
  return current + delta <= limit;
}
