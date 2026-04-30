// Centralized environment configuration helper.
// Use this instead of reading process.env everywhere.
// In production, required vars are validated on first access.

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

function requireInProduction(value, name) {
  if (isProduction && (!value || value === 'your_jwt_secret_here' || value === '')) {
    throw new Error(
      `[env] ${name} is required in production. Set it in .env or environment.`
    );
  }
  return value || (name === 'JWT_SECRET' ? 'your_jwt_secret_here' : '');
}

export const env = {
  nodeEnv,
  isProduction,
  port: parseInt(process.env.PORT || '5001', 10),
  get mongoUri() {
    const v = process.env.MONGODB_URI || '';
    requireInProduction(v, 'MONGODB_URI');
    return v;
  },
  corsOrigin: process.env.CORS_ORIGIN || '*',
  get jwtSecret() {
    const v = process.env.JWT_SECRET || 'your_jwt_secret_here';
    requireInProduction(v, 'JWT_SECRET');
    return v;
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  // Optional: tune rate limit so multiple apps / dev don't hit 429 (default 100/15min)
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10), // 15 min
  rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),

  // Payload encryption: only when ENCRYPTION=true (same in development and production)
  get encryptionEnabled() {
    return process.env.ENCRYPTION === 'true' || process.env.ENCRYPTION === '1';
  },
  get encryptionKey() {
    return process.env.ENCRYPTION_KEY || '';
  },

  // SMTP for email verification
  smtp: {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || process.env.SMTP_USER || 'noreply@developerguilds.com',
  },
  // Frontend URL for verification links (e.g. https://developerguilds.com)
  frontendUrl: process.env.FRONTEND_URL || 'https://developerguilds.com',
};

