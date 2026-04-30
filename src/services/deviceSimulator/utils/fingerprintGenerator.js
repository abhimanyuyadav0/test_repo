/**
 * Generates consistent device fingerprint for a profile
 * Used to simulate different systems/users
 */
const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15',
];

const PLATFORMS = ['Win32', 'MacIntel', 'Linux x86_64'];
const TIMEZONES = ['America/New_York', 'America/Los_Angeles', 'Europe/London', 'Europe/Paris', 'Asia/Tokyo', 'Asia/Kolkata', 'UTC'];
// Timezone is also set by locationGenerator for consistency with geo
const LOCALES = ['en-US', 'en-GB', 'en-IN', 'fr-FR', 'de-DE', 'ja-JP', 'zh-CN'];

const SCREEN_PRESETS = [
  { width: 1920, height: 1080 },
  { width: 1366, height: 768 },
  { width: 1536, height: 864 },
  { width: 1440, height: 900 },
  { width: 2560, height: 1440 },
  { width: 1280, height: 720 },
  { width: 3840, height: 2160 },
];

/**
 * Deterministic hash from string - same input = same output
 */
function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

/**
 * Pick from array based on seed for deterministic results
 */
function pickFromSeed(arr, seed) {
  return arr[hashString(seed) % arr.length];
}

/**
 * Generate fingerprint from deviceId - consistent for same device
 */
export function generateFingerprint(deviceId) {
  const seed = deviceId;
  const screen = pickFromSeed(SCREEN_PRESETS, seed + 'screen');
  return {
    userAgent: pickFromSeed(USER_AGENTS, seed + 'ua'),
    platform: pickFromSeed(PLATFORMS, seed + 'platform'),
    language: pickFromSeed(LOCALES, seed + 'lang'),
    screenWidth: screen.width,
    screenHeight: screen.height,
    timezone: pickFromSeed(TIMEZONES, seed + 'tz'),
    locale: pickFromSeed(LOCALES, seed + 'locale'),
    hardwareConcurrency: [2, 4, 8, 16][hashString(seed + 'cpu') % 4],
    deviceMemory: [4, 8, 16, 32][hashString(seed + 'mem') % 4],
  };
}
