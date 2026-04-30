import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';
import { ROLES } from '../../constants/index.js';
import { env } from '../config/env.js';
import { decrypt } from '../utils/encryption.js';

/** Base64url decode (client sends encrypted token envelope as base64url in Bearer). */
function base64urlDecode(str) {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = base64.length % 4;
  if (pad) base64 += '='.repeat(4 - pad);
  return Buffer.from(base64, 'base64').toString('utf8');
}

/** Resolve Bearer value to plain JWT: if encryption is on, expect base64url(encrypted envelope) and decrypt. */
function resolveToken(bearerValue) {
  if (!bearerValue) return null;
  const encryptionOn =
    (env.encryptionEnabled && env.encryptionKey && env.encryptionKey.length >= 16);
  if (encryptionOn) {
    try {
      const decoded = base64urlDecode(bearerValue);
      if (decoded && typeof decoded === 'string' && decoded.startsWith('{')) {
        const plain = decrypt(decoded, env.encryptionKey);
        if (plain && typeof plain === 'string') return plain;
      }
    } catch {
      // Fall through to use raw value as JWT (e.g. old client or no encryption)
    }
  }
  return bearerValue;
}

/**
 * Authentication middleware - verifies JWT token (required). Decrypts Bearer value when encryption is enabled.
 */
export const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return res.status(401).json({
        success: false,
        message: 'No token provided',
      });
    }

    const bearerValue = authHeader.split(' ')[1];
    if (!bearerValue) {
      return res.status(401).json({
        success: false,
        message: 'No token provided',
      });
    }

    const token = resolveToken(bearerValue);

    try {
      const decoded = jwt.verify(token, env.jwtSecret);
      req.user = decoded;
      next();
    } catch (error) {
      const message =
        error.name === 'TokenExpiredError'
          ? 'Token expired'
          : error.name === 'JsonWebTokenError'
            ? 'Invalid token'
            : 'Invalid or expired token';
      return res.status(401).json({
        success: false,
        message,
      });
    }
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Authentication error',
      error: error.message,
    });
  }
};

/**
 * Optional authentication middleware - sets req.user if token is provided, but doesn't fail if missing
 */
export const optionalAuthMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      // No token provided, continue without authentication
      req.user = null;
      return next();
    }

    const bearerValue = authHeader.split(' ')[1];
    if (!bearerValue) {
      req.user = null;
      return next();
    }

    const token = resolveToken(bearerValue);

    try {
      const decoded = jwt.verify(token, env.jwtSecret);
      req.user = decoded;
      next();
    } catch (error) {
      req.user = null;
      next();
    }
  } catch (error) {
    req.user = null;
    next();
  }
};

/**
 * Role-based authorization middleware
 */
export const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient permissions',
      });
    }

    next();
  };
};

/**
 * Module-based access control middleware
 */
export const requireModule = (moduleCode) => {
  return async (req, res, next) => {
    try {
      // Superadmin bypass
      if (req.user.role === ROLES.SUPERADMIN) {
        return next();
      }

      // Get user with populated modules
      const user = await User.findById(req.user.userId)
        .populate('assigned_modules', 'module_code name route')
        .select('assigned_modules company role');

      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found',
        });
      }

      // Find module
      const Module = (await import('../../services/management/models/module.model.js')).default;
      const module = await Module.findOne({ module_code: moduleCode, isActive: true });

      if (!module) {
        return res.status(404).json({
          success: false,
          message: 'Module not found',
        });
      }

      // Check if module is assigned to user
      const isAssigned = user.assigned_modules.some(
        (m) => String(m._id) === String(module._id)
      );

      if (!isAssigned) {
        return res.status(403).json({
          success: false,
          message: 'Module not assigned to user',
        });
      }

      // Check subscription if user has company
      if (user.company) {
        const CompanySubscription = (await import('../../services/management/models/companySubscription.model.js')).default;
        const companySubscription = await CompanySubscription.findOne({
          company: user.company,
          status: 'active',
        }).populate({
          path: 'plan',
          populate: {
            path: 'allowedModules',
            model: 'Module',
          },
        });

        if (!companySubscription?.plan) {
          return res.status(403).json({
            success: false,
            message: 'No active subscription found',
          });
        }

        const planModules = companySubscription.plan.allowedModules || [];
        const isInPlan = planModules.some(
          (m) => String(m._id) === String(module._id)
        );

        if (!isInPlan) {
          return res.status(403).json({
            success: false,
            message: 'Module not included in subscription plan',
          });
        }
      }

      req.module = module;
      next();
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: 'Module access check failed',
        error: error.message,
      });
    }
  };
};

/**
 * Check if user owns resource or is admin
 */
export const requireOwnershipOrAdmin = (resourceUserId) => {
  return (req, res, next) => {
    if (req.user.role === ROLES.SUPERADMIN || req.user.role === ROLES.ADMIN) {
      return next();
    }

    if (String(req.user.userId) === String(resourceUserId)) {
      return next();
    }

    return res.status(403).json({
      success: false,
      message: 'Access denied',
    });
  };
};


