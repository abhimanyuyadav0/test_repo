import AppProduct from '../../superadmin/models/appProduct.model.js';

/**
 * Seed management plans – NO-OP. Free, Pro, Business plans must be created from guildadmin UI.
 * This endpoint ensures the management product exists; plans are created/edited via Subscriptions page.
 * POST /api/setup/seed-management-plans
 */
export const seedManagementPlans = async (req, res) => {
  try {
    const product = await AppProduct.findOne({ appId: 'management' });
    if (!product) {
      return res.status(400).json({
        success: false,
        message: 'Management app product not found. Run POST /api/setup/seed-app-products first.',
      });
    }

    res.json({
      success: true,
      message:
        'Use guildadmin Subscriptions to create Free, Pro, Business plans. Run seed-app-products first if products are missing.',
      data: { productId: product._id, productName: product.name },
    });
  } catch (error) {
    console.error('Seed management plans error:', error);
    res.status(500).json({
      success: false,
      message: 'Error checking management product',
      error: error.message,
    });
  }
};
