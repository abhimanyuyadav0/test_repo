import express from 'express';
import {
  getAllThemes,
  getTheme,
  createCustomTheme,
} from '../../../shared/utils/constants.js';
import { authMiddleware, optionalAuthMiddleware } from '../../../shared/middleware/auth.js';

const router = express.Router();

/**
 * @swagger
 * /api/themes:
 *   get:
 *     summary: Get all available themes
 *     tags: [Themes]
 *     responses:
 *       200:
 *         description: List of available themes
 */
router.get('/', optionalAuthMiddleware, (req, res) => {
  try {
    const themes = getAllThemes();
    res.json({
      success: true,
      data: themes,
    });
  } catch (error) {
    console.error('Error fetching themes:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching themes',
      error: error.message,
    });
  }
});

/**
 * @swagger
 * /api/themes/:name:
 *   get:
 *     summary: Get theme by name
 *     tags: [Themes]
 *     parameters:
 *       - in: path
 *         name: name
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Theme retrieved successfully
 */
router.get('/:name', optionalAuthMiddleware, (req, res) => {
  try {
    const { name } = req.params;
    const theme = getTheme(name);

    if (!theme) {
      return res.status(404).json({
        success: false,
        message: `Theme "${name}" not found`,
      });
    }

    res.json({
      success: true,
      data: theme,
    });
  } catch (error) {
    console.error('Error fetching theme:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching theme',
      error: error.message,
    });
  }
});

/**
 * @swagger
 * /api/themes/custom:
 *   post:
 *     summary: Create custom theme from color codes
 *     tags: [Themes]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               primary:
 *                 type: string
 *               secondary:
 *                 type: string
 *               accent:
 *                 type: string
 *               backgroundBase:
 *                 type: string
 *               backgroundSurface:
 *                 type: string
 *               textPrimary:
 *                 type: string
 *               textSecondary:
 *                 type: string
 *               mode:
 *                 type: string
 *                 enum: [light, dark]
 *     responses:
 *       200:
 *         description: Custom theme created successfully
 */
router.post('/custom', authMiddleware, (req, res) => {
  try {
    const { mode = 'light', ...colors } = req.body;

    if (!colors.primary) {
      return res.status(400).json({
        success: false,
        message: 'Primary color is required',
      });
    }

    const customTheme = createCustomTheme(colors, mode);

    res.json({
      success: true,
      message: 'Custom theme created successfully',
      data: customTheme,
    });
  } catch (error) {
    console.error('Error creating custom theme:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating custom theme',
      error: error.message,
    });
  }
});

export default router;

