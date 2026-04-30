/**
 * In-memory session manager for embedded browser views
 * Runs Playwright headless, streams screenshots + logs to frontend
 */
import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';
import { generateGeo } from '../utils/locationGenerator.js';

const sessions = new Map();

const IGNORE_URL_PATTERNS = [
  'google-analytics.com',
  'googletagmanager.com',
  'googleadservices.com',
  'doubleclick.net',
  'facebook.com/tr',
  'analytics.',
  '/analytics',
  'hotjar.com',
  'segment.io',
  'mixpanel.com',
  'amplitude.com',
  'cdn-cgi/',
  '/cdn-cgi/rum',
];

function shouldIgnoreUrl(url) {
  try {
    const u = url.toLowerCase();
    return IGNORE_URL_PATTERNS.some((p) => u.includes(p.toLowerCase()));
  } catch {
    return false;
  }
}

function getFingerprint(profile) {
  const fp = profile.fingerprint;
  if (!fp) return {};
  return typeof fp.toObject === 'function' ? fp.toObject() : fp;
}

function getGeo(profile) {
  const g = profile.geo;
  const geo = g && typeof g.toObject === 'function' ? g.toObject() : (g || {});
  if (geo.latitude != null && geo.longitude != null) return geo;
  return generateGeo(profile.deviceId);
}

export async function createSession(profile, targetUrl) {
  const sessionId = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const logs = [];
  const maxLogs = 500;

  function addLog(level, ...args) {
    const msg = args.map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ');
    const entry = { ts: new Date().toISOString(), level, msg };
    logs.push(entry);
    if (logs.length > maxLogs) logs.shift();
    return entry;
  }

  const userDataDir = path.resolve(String(profile.userDataDir || ''));
  fs.mkdirSync(userDataDir, { recursive: true });
  const fingerprint = getFingerprint(profile);
  const geo = getGeo(profile);

  const launchOptions = {
    headless: true,
    viewport: fingerprint.screenWidth && fingerprint.screenHeight
      ? { width: fingerprint.screenWidth, height: fingerprint.screenHeight }
      : { width: 1280, height: 720 },
    userAgent: fingerprint.userAgent || undefined,
    locale: fingerprint.locale || 'en-US',
    timezoneId: geo.timezone || fingerprint.timezone || 'UTC',
    permissions: ['geolocation'],
  };

  // Optionally use a system-installed Chrome instead of Playwright's bundled browser.
  // Set PLAYWRIGHT_CHROME_PATH in .env to the Chrome executable path to enable this.
  const executablePath = process.env.PLAYWRIGHT_CHROME_PATH;
  if (executablePath) {
    launchOptions.executablePath = executablePath;
  }

  if (geo.latitude != null && geo.longitude != null) {
    launchOptions.geolocation = { latitude: geo.latitude, longitude: geo.longitude };
  }

  // Use proxy for real IP routing - server analytics see proxy IP, not backend IP
  // Skip placeholder proxies (auto-assigned on profile create; user updates with real proxy later)
  const proxy = profile.proxy && typeof profile.proxy.toObject === 'function'
    ? profile.proxy.toObject()
    : (profile.proxy || {});
  const isPlaceholder = proxy.server && (
    proxy.server.includes('placeholder') ||
    proxy.server.includes('example.com') ||
    proxy.server.endsWith('.local')
  );
  if (proxy.server && !isPlaceholder) {
    launchOptions.proxy = {
      server: proxy.server,
      ...(proxy.username && { username: proxy.username }),
      ...(proxy.password && { password: proxy.password }),
    };
  }

  const context = await chromium.launchPersistentContext(userDataDir, launchOptions);

  const page = await context.newPage();

  if (geo.latitude != null && geo.longitude != null) {
    await context.grantPermissions(['geolocation']);
  }

  page.on('console', (msg) => {
    const type = msg.type();
    const text = msg.text();
    if (type === 'error' && /failed to load resource.*status of \d+/i.test(text)) {
      return;
    }
    addLog(type === 'error' ? 'error' : type === 'warning' ? 'warn' : 'log', `[console.${type}] ${text}`);
  });

  page.on('requestfailed', (request) => {
    const url = request.url();
    if (!shouldIgnoreUrl(url)) {
      addLog('error', `Failed to load: ${url}`);
    }
  });

  page.on('response', (response) => {
    const status = response.status();
    if (status >= 400) {
      const url = response.url();
      if (!shouldIgnoreUrl(url)) {
        addLog('error', `${status} ${response.statusText()}: ${url}`);
      }
    }
  });

  addLog('info', `Navigating to ${targetUrl}`);
  page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 15000 })
    .then(() => addLog('info', `Page loaded: ${page.url()}`))
    .catch((err) => addLog('error', `Navigate failed: ${err.message}`));

  const session = {
    sessionId,
    context,
    page,
    logs,
    addLog,
  };
  sessions.set(sessionId, session);
  return sessionId;
}

export function getSession(sessionId) {
  return sessions.get(sessionId);
}

export async function getScreenshot(sessionId) {
  const s = sessions.get(sessionId);
  if (!s?.page) return null;
  try {
    return await s.page.screenshot({ type: 'png' });
  } catch (e) {
    s.addLog('error', `Screenshot failed: ${e.message}`);
    return null;
  }
}

export function getLogs(sessionId) {
  return sessions.get(sessionId)?.logs ?? [];
}

export async function closeSession(sessionId) {
  const s = sessions.get(sessionId);
  if (!s) return;
  sessions.delete(sessionId);
  try {
    await s.context.close();
  } catch (_) {}
}
