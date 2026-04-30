import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';

/**
 * Device ID generator - produces unique, consistent identifiers for virtual devices
 */

const FORMATS = {
  /** dev_<timestamp36>_<random> - compact, sortable */
  DEV: 'dev',
  /** UUID without hyphens - 32 hex chars */
  UUID: 'uuid',
  /** Hardware-style: HW-XXXX-XXXX */
  HARDWARE: 'hardware',
  /** Random hex string */
  HEX: 'hex',
};

/**
 * Generate a device ID
 * @param {Object} options
 * @param {string} [options.format='dev'] - 'dev' | 'uuid' | 'hardware' | 'hex'
 * @param {string} [options.prefix] - Custom prefix (e.g. 'mobile', 'desktop')
 * @param {number} [options.hexLength=16] - Length for hex format
 * @returns {string}
 */
export function generateDeviceId(options = {}) {
  const { format = FORMATS.DEV, prefix, hexLength = 16 } = options;

  let id;

  switch (format) {
    case FORMATS.UUID:
      id = uuidv4().replace(/-/g, '');
      break;
    case FORMATS.HARDWARE:
      id = `HW-${crypto.randomBytes(4).toString('hex').toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      break;
    case FORMATS.HEX:
      id = crypto.randomBytes(Math.ceil(hexLength / 2)).toString('hex').slice(0, hexLength);
      break;
    case FORMATS.DEV:
    default:
      id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      break;
  }

  if (prefix) {
    id = `${prefix}_${id}`;
  }

  return id;
}

/**
 * Generate multiple device IDs (ensures uniqueness)
 */
export function generateDeviceIds(count = 1, options = {}) {
  const ids = new Set();
  while (ids.size < count) {
    ids.add(generateDeviceId(options));
  }
  return [...ids];
}

export { FORMATS as DEVICE_ID_FORMATS };
