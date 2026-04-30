// Decrypt request body and optionally encrypt response body when encryption is enabled.
// Only when ENCRYPTION=true (same in development and production). Uses ENCRYPTION_KEY.

import { env } from '../config/env.js';
import { encrypt, decrypt } from '../utils/encryption.js';

const ENCRYPTED_HEADER = 'x-payload-encrypted';

function getEncryptionEnabled() {
  if (!env.encryptionEnabled) return false;
  const key = env.encryptionKey;
  return Boolean(key && key.length >= 16);
}

/**
 * Middleware: decrypt request body when X-Payload-Encrypted is set and wrap res.json to encrypt response.
 * Mount after express.json(). Only applies when encryption is enabled and key is set.
 */
export function payloadEncryption(req, res, next) {
  const enabled = getEncryptionEnabled();
  const wantsEncrypted = (req.headers[ENCRYPTED_HEADER] || '').toLowerCase() === 'true';

  if (!enabled) {
    return next();
  }

  const key = env.encryptionKey;

  // Decrypt request body if client sent encrypted payload
  if (wantsEncrypted && req.body && typeof req.body === 'object' && typeof req.body.e === 'string') {
    try {
      const plaintext = decrypt(req.body.e, key);
      req.body = JSON.parse(plaintext);
      req._encryptResponse = true;
    } catch (err) {
      return next(Object.assign(err, { status: 400, message: 'Invalid encrypted payload' }));
    }
  } else if (wantsEncrypted) {
    req._encryptResponse = true;
  }

  // Wrap res.json to encrypt response when client requested it
  const originalJson = res.json.bind(res);
  res.json = function (body) {
    if (req._encryptResponse && body !== undefined && key) {
      try {
        const payload = typeof body === 'string' ? body : JSON.stringify(body);
        const encrypted = encrypt(payload, key);
        res.setHeader(ENCRYPTED_HEADER, 'true');
        return originalJson({ e: encrypted });
      } catch (err) {
        return originalJson({ success: false, message: 'Encryption failed' });
      }
    }
    return originalJson(body);
  };

  next();
}
