/**
 * Playwright launcher - opens target URL in isolated browser context
 * Each profile gets unique: userDataDir (cookies, storage), fingerprint (UA, screen, etc.)
 * Same profile = restored session; different profile = fresh identity
 */
import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';

const [userDataDir, targetUrl, fingerprintArg] = process.argv.slice(2);
let fingerprint = {};
if (fingerprintArg) {
  try {
    if (fingerprintArg.startsWith('{')) {
      fingerprint = JSON.parse(fingerprintArg);
    } else {
      fingerprint = JSON.parse(fs.readFileSync(fingerprintArg, 'utf8'));
    }
  } catch (_) {}
}

if (!userDataDir || !targetUrl) {
  console.error('Usage: node launchBrowser.js <userDataDir> <targetUrl> [fingerprintJson]');
  process.exit(1);
}

const dir = path.resolve(userDataDir);
fs.mkdirSync(dir, { recursive: true });

(async () => {
  try {
  const context = await chromium.launchPersistentContext(dir, {
    headless: false,
    viewport: fingerprint.screenWidth && fingerprint.screenHeight
      ? { width: fingerprint.screenWidth, height: fingerprint.screenHeight }
      : { width: 1280, height: 720 },
    userAgent: fingerprint.userAgent || undefined,
    locale: fingerprint.locale || 'en-US',
    timezoneId: fingerprint.timezone || 'UTC',
    permissions: ['geolocation'],
  });

  const page = await context.newPage();

  await page.goto(targetUrl, { waitUntil: 'domcontentloaded' });

  // Keep browser open - user closes manually
  await context.waitForEvent('close').catch(() => {});
  } catch (err) {
    console.error('[launchBrowser]', err.message);
    process.exit(1);
  }
})();
