import { ENUMS } from '../data/enums.js';
import AppProduct from '../../superadmin/models/appProduct.model.js';
import Inquiry from '../models/inquiry.model.js';
import { User } from '../../../shared/models/index.js';
import { ROLES } from '../../../constants/index.js';
import { sendInquiryNotificationEmail } from '../../../shared/services/email.service.js';

/**
 * GET /api/common/enums?app=<appId>
 * Returns enums for the given app. No auth required – loaded on page init.
 * Supports: task-deck, community, managements, etc.
 */
export function getEnums(req, res) {
  try {
    const app = String(req.query.app || '').trim();
    if (!app) {
      return res.status(400).json({
        success: false,
        message: 'Query param "app" is required (e.g. ?app=task-deck)',
      });
    }
    const enums = ENUMS[app];
    if (!enums) {
      return res.status(404).json({
        success: false,
        message: `No enums found for app "${app}"`,
      });
    }
    res.json({
      success: true,
      data: enums,
    });
  } catch (error) {
    console.error('Common getEnums error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load enums',
    });
  }
}

/**
 * GET /api/common/apps
 * Returns the shared app list for App Switcher. Sourced from AppProduct (single source of truth).
 */
export async function getApps(req, res) {
  try {
    // App Switcher should only show apps explicitly enabled by platform admin.
    const products = await AppProduct.find({ isActive: true, isPublic: true })
      .sort({ order: 1, name: 1 })
      .lean();
    const apps = products.map((p) => ({
      id: p.appId,
      name: p.name,
      path: p.path || '',
      description: p.description || '',
      color: p.color || '',
      external: !!p.external,
      icon: p.icon || 'circle',
      order: p.order ?? 99,
      topics: Array.isArray(p.topics) ? p.topics : [],
      showInProductPages: p.showInProductPages !== false,
    }));
    res.json({
      success: true,
      data: { apps },
    });
  } catch (error) {
    console.error('Common getApps error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load apps',
    });
  }
}

/**
 * POST /api/common/inquiries
 * Public endpoint – submit contact/inquiry form. Saves to DB and emails superadmin(s).
 */
export async function submitInquiry(req, res) {
  try {
    const { name, email, subject, message, inquiryType } = req.body || {};

    if (!name?.trim() || !email?.trim() || !subject?.trim() || !message?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, subject, and message are required',
      });
    }

    const inquiry = await Inquiry.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      subject: subject.trim(),
      message: message.trim(),
      inquiryType: inquiryType?.trim() || null,
      source: 'footer',
    });

    // Get superadmin emails and send notification
    const superadmins = await User.find({ role: ROLES.SUPERADMIN }).select('email').lean();
    const superadminEmails = superadmins.map((u) => u.email).filter(Boolean);

    if (superadminEmails.length) {
      try {
        await sendInquiryNotificationEmail(
          { name: inquiry.name, email: inquiry.email, subject: inquiry.subject, message: inquiry.message, inquiryType: inquiry.inquiryType },
          superadminEmails
        );
      } catch (emailErr) {
        console.error('[Inquiry] Failed to send superadmin email:', emailErr);
      }
    }

    res.status(201).json({
      success: true,
      message: 'Thank you for reaching out. We will get back to you soon.',
      data: { id: inquiry._id },
    });
  } catch (error) {
    console.error('submitInquiry error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit inquiry. Please try again.',
    });
  }
}

/**
 * GET /api/common/inquiries
 * Superadmin only – list all inquiries.
 */
export async function getInquiries(req, res) {
  try {
    const inquiries = await Inquiry.find()
      .sort({ createdAt: -1 })
      .lean();
    res.json({
      success: true,
      data: inquiries,
    });
  } catch (error) {
    console.error('getInquiries error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch inquiries',
    });
  }
}
