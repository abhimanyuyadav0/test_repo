import SubscriptionPlan from '../models/subscriptionPlan.model.js';
import CompanySubscription from '../models/companySubscription.model.js';
import Company from '../models/company.model.js';
import { User } from '../../../shared/models/index.js';
import { ROLES } from '../../../constants/index.js';

/**
 * Get all subscription plans
 */
export const getAllPlans = async (req, res) => {
  try {
    const { active, appProductId, appId } = req.query;
    const query = {};

    if (active !== undefined) {
      query.isActive = active === 'true';
    }
    if (appProductId) {
      query.$or = [
        { appProductId },
        { 'includedProducts.appProductId': appProductId },
      ];
    }
    if (appId) {
      const AppProduct = (await import('../../superadmin/models/appProduct.model.js')).default;
      const product = await AppProduct.findOne({ appId }).select('_id').lean();
      if (product) {
        query.$or = [
          { appProductId: product._id },
          { 'includedProducts.appProductId': product._id },
        ];
      }
    }

    const plans = await SubscriptionPlan.find(query)
      .populate('allowedModules', 'name module_code route')
      .populate('appProductId', 'appId name pricePerUser')
      .populate('includedProducts.appProductId', 'appId name pricePerUser')
      .sort({ pricePerUser: 1, price: 1 });

    res.json({
      success: true,
      data: plans,
    });
  } catch (error) {
    console.error('Get all plans error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching subscription plans',
      error: error.message,
    });
  }
};

/**
 * Get plan by ID
 */
export const getPlanById = async (req, res) => {
  try {
    const { id } = req.params;

    const plan = await SubscriptionPlan.findById(id)
      .populate('allowedModules', 'name module_code route')
      .populate('appProductId', 'appId name pricePerUser')
      .populate('includedProducts.appProductId', 'appId name pricePerUser');


    if (!plan) {
      return res.status(404).json({
        success: false,
        message: 'Subscription plan not found',
      });
    }

    res.json({
      success: true,
      data: plan,
    });
  } catch (error) {
    console.error('Get plan by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching subscription plan',
      error: error.message,
    });
  }
};

/**
 * Create new subscription plan (superadmin only)
 * Supports product bundles: includedProducts[{ appProductId, pricePerUser }]
 * pricePerUser = sum of included products (computed if not provided)
 */
export const createPlan = async (req, res) => {
  try {
    const planData = { ...req.body };

    const existingPlan = await SubscriptionPlan.findOne({ name: planData.name });
    if (existingPlan) {
      return res.status(400).json({
        success: false,
        message: 'Plan name already exists',
      });
    }

    // Compute pricePerUser from includedProducts if not provided
    if (planData.includedProducts?.length > 0) {
      const sum = planData.includedProducts.reduce((acc, p) => acc + (Number(p.pricePerUser) || 0), 0);
      planData.pricePerUser = planData.pricePerUser ?? sum;
    }
    if (planData.pricePerUser == null && planData.price != null) {
      planData.pricePerUser = planData.price;
    }

    const plan = await SubscriptionPlan.create(planData);

    const populated = await SubscriptionPlan.findById(plan._id)
      .populate('allowedModules', 'name module_code route')
      .populate('appProductId', 'appId name pricePerUser')
      .populate('includedProducts.appProductId', 'appId name pricePerUser');

    res.status(201).json({
      success: true,
      message: 'Subscription plan created successfully',
      data: populated || plan,
    });
  } catch (error) {
    console.error('Create plan error:', error);
    res.status(400).json({
      success: false,
      message: 'Error creating subscription plan',
      error: error.message,
    });
  }
};

/**
 * Update subscription plan (superadmin only)
 */
export const updatePlan = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    if (updateData.includedProducts?.length > 0) {
      const sum = updateData.includedProducts.reduce((acc, p) => acc + (Number(p.pricePerUser) || 0), 0);
      updateData.pricePerUser = updateData.pricePerUser ?? sum;
    }

    const plan = await SubscriptionPlan.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    })
      .populate('allowedModules', 'name module_code route')
      .populate('appProductId', 'appId name pricePerUser')
      .populate('includedProducts.appProductId', 'appId name pricePerUser');

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: 'Subscription plan not found',
      });
    }

    res.json({
      success: true,
      message: 'Subscription plan updated successfully',
      data: plan,
    });
  } catch (error) {
    console.error('Update plan error:', error);
    res.status(400).json({
      success: false,
      message: 'Error updating subscription plan',
      error: error.message,
    });
  }
};

/**
 * Delete subscription plan (superadmin only)
 */
export const deletePlan = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if plan is being used by any company
    const activeSubscriptions = await CompanySubscription.countDocuments({
      plan: id,
      status: 'active',
    });

    if (activeSubscriptions > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete plan that is currently in use',
      });
    }

    const plan = await SubscriptionPlan.findByIdAndDelete(id);

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: 'Subscription plan not found',
      });
    }

    res.json({
      success: true,
      message: 'Subscription plan deleted successfully',
    });
  } catch (error) {
    console.error('Delete plan error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting subscription plan',
      error: error.message,
    });
  }
};

/**
 * Get current company's subscription
 */
export const getCurrentCompanySubscription = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('company');

    if (!user || !user.company) {
      return res.status(404).json({
        success: false,
        message: 'User is not associated with a company',
      });
    }

    const subscription = await CompanySubscription.findOne({
      company: user.company,
    })
      .populate({
        path: 'plan',
        populate: [
          { path: 'appProductId', select: 'appId name pricePerUser' },
          { path: 'includedProducts.appProductId', select: 'appId name pricePerUser' },
        ],
      })
      .populate('company', 'name');

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: 'No subscription found for your company',
      });
    }

    res.json({
      success: true,
      data: subscription,
    });
  } catch (error) {
    console.error('Get current subscription error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching subscription',
      error: error.message,
    });
  }
};

/**
 * Get subscription for a specific company (superadmin only)
 */
export const getCompanySubscription = async (req, res) => {
  try {
    const { companyId } = req.params;

    const subscription = await CompanySubscription.findOne({
      company: companyId,
    })
      .populate({
        path: 'plan',
        populate: [
          { path: 'appProductId', select: 'appId name pricePerUser' },
          { path: 'includedProducts.appProductId', select: 'appId name pricePerUser' },
        ],
      })
      .populate('company', 'name');

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: 'No subscription found for this company',
      });
    }

    res.json({
      success: true,
      data: subscription,
    });
  } catch (error) {
    console.error('Get company subscription error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching company subscription',
      error: error.message,
    });
  }
};

/**
 * Assign/Update subscription for a company (superadmin only)
 */
export const assignCompanySubscription = async (req, res) => {
  try {
    const { companyId } = req.params;
    const { planId, autoRenew = true } = req.body;

    // Validate company exists
    const company = await Company.findById(companyId);
    if (!company) {
      return res.status(404).json({
        success: false,
        message: 'Company not found',
      });
    }

    // Validate plan exists
    const plan = await SubscriptionPlan.findById(planId);
    if (!plan) {
      return res.status(404).json({
        success: false,
        message: 'Subscription plan not found',
      });
    }

    // Calculate end date based on billing cycle
    const startDate = new Date();
    let endDate = new Date();
    if (plan.billingCycle === 'monthly') {
      endDate.setMonth(endDate.getMonth() + 1);
    } else if (plan.billingCycle === 'yearly') {
      endDate.setFullYear(endDate.getFullYear() + 1);
    }

    // Check if subscription already exists
    let subscription = await CompanySubscription.findOne({
      company: companyId,
    });

    if (subscription) {
      // Update existing subscription
      subscription.plan = planId;
      subscription.status = 'active';
      subscription.startDate = startDate;
      subscription.endDate = endDate;
      subscription.autoRenew = autoRenew;
      subscription.nextBillingDate = endDate;
      await subscription.save();
    } else {
      // Create new subscription
      subscription = await CompanySubscription.create({
        company: companyId,
        plan: planId,
        status: 'active',
        startDate,
        endDate,
        autoRenew,
        nextBillingDate: endDate,
      });
    }

    const populatedSubscription = await CompanySubscription.findById(
      subscription._id
    )
      .populate({
        path: 'plan',
        populate: [
          { path: 'appProductId', select: 'appId name pricePerUser' },
          { path: 'includedProducts.appProductId', select: 'appId name pricePerUser' },
        ],
      })
      .populate('company', 'name');

    res.json({
      success: true,
      message: 'Subscription assigned successfully',
      data: populatedSubscription,
    });
  } catch (error) {
    console.error('Assign subscription error:', error);
    res.status(500).json({
      success: false,
      message: 'Error assigning subscription',
      error: error.message,
    });
  }
};

/**
 * Get current company's usage (users, storage, projects)
 */
export const getCompanyUsage = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('company');
    if (!user || !user.company) {
      return res.status(404).json({
        success: false,
        message: 'User is not associated with a company',
      });
    }

    const { getUsage, getPlanProductId } = await import('../utils/usageHelpers.js');
    const subscription = await CompanySubscription.findOne({
      company: user.company,
      status: 'active',
    })
      .populate({
        path: 'plan',
        populate: { path: 'includedProducts.appProductId', select: 'appId name pricePerUser' },
      })
      .lean();

    const productId = getPlanProductId(subscription?.plan) || null;
    const usage = {
      users: await getUsage('company', user.company, productId, 'users'),
      storage_mb: await getUsage('company', user.company, productId, 'storage_mb'),
      projects: await getUsage('company', user.company, productId, 'projects'),
    };

    const plan = subscription?.plan;
    const limits = plan
      ? {
          users: plan.limits?.maxUsers ?? plan.maxUsers,
          storage_mb: plan.limits?.maxStorageMB ?? plan.maxStorage,
          projects: plan.limits?.maxProjects,
        }
      : null;

    res.json({
      success: true,
      data: {
        usage,
        limits,
        plan: plan
          ? {
              name: plan.name,
              slug: plan.slug,
              pricePerUser: plan.pricePerUser,
              includedProducts: plan.includedProducts,
            }
          : null,
      },
    });
  } catch (error) {
    console.error('Get company usage error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching usage',
      error: error.message,
    });
  }
};

