// AES-256-GCM payload encryption. Key derived from ENCRYPTION_KEY via SHA-256.
// Used only when encryption is enabled (production or ENCRYPTION=true).

import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;

/**
 * Derive a 32-byte key from the raw ENCRYPTION_KEY string (same as frontend).
 * @param {string} rawKey - ENCRYPTION_KEY from env
 * @returns {Buffer}
 */
function deriveKey(rawKey) {
  if (!rawKey || typeof rawKey !== 'string') {
    throw new Error('[encryption] ENCRYPTION_KEY is required when encryption is enabled');
  }
  return crypto.createHash('sha256').update(rawKey, 'utf8').digest();
}

/**
 * Encrypt a string. Returns JSON string of { iv, tag, data } (all base64).
 * @param {string} plaintext
 * @param {string} rawKey - ENCRYPTION_KEY
 * @returns {string}
 */
export function encrypt(plaintext, rawKey) {
  const key = deriveKey(rawKey);
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH });
  const enc = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  const envelope = {
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: enc.toString('base64'),
  };
  return JSON.stringify(envelope);
}

/**
 * Decrypt an envelope string (JSON with iv, tag, data).
 * @param {string} encrypted - JSON string from encrypt()
 * @param {string} rawKey - ENCRYPTION_KEY
 * @returns {string} plaintext
 */
export function decrypt(encrypted, rawKey) {
  const key = deriveKey(rawKey);
  let envelope;
  try {
    envelope = JSON.parse(encrypted);
  } catch {
    throw new Error('[encryption] Invalid encrypted payload format');
  }
  if (!envelope.iv || !envelope.tag || !envelope.data) {
    throw new Error('[encryption] Invalid encrypted payload structure');
  }
  const iv = Buffer.from(envelope.iv, 'base64');
  const tag = Buffer.from(envelope.tag, 'base64');
  const data = Buffer.from(envelope.data, 'base64');
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH });
  decipher.setAuthTag(tag);
  return decipher.update(data, undefined, 'utf8') + decipher.final('utf8');
}
