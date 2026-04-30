// Simple in-memory rate limiter middleware.
// For production, replace with a Redis/cluster-safe implementation.
// Configurable via RATE_LIMIT_WINDOW_MS and RATE_LIMIT_MAX_REQUESTS so multiple
// apps (managements, messanger, master-frontend, etc.) can share the backend without hitting 429.

import { env } from '../config/env.js';

const ipStore = new Map();

/** Paths that do not count toward rate limit (health checks, root) */
const SKIP_PATHS = ['/', '/api/health'];

export function rateLimiter(req, res, next) {
  if (SKIP_PATHS.includes(req.path)) {
    return next();
  }

  const now = Date.now();
  const ip = req.ip || req.connection?.remoteAddress || 'unknown';
  const windowMs = env.rateLimitWindowMs;
  const maxRequests = env.rateLimitMax;

  const entry = ipStore.get(ip) || { count: 0, start: now };

  if (now - entry.start > windowMs) {
    entry.count = 1;
    entry.start = now;
  } else {
    entry.count += 1;
  }

  ipStore.set(ip, entry);

  if (entry.count > maxRequests) {
    return res.status(429).json({
      success: false,
      message: 'Too many requests, please try again later.',
    });
  }

  next();
}

