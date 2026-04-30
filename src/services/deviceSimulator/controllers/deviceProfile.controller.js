import path from "path";
import DeviceProfile from "../models/deviceProfile.model.js";
import * as sessionManager from "../services/sessionManager.js";
import { generateFingerprint } from "../utils/fingerprintGenerator.js";
import { generateGeo } from "../utils/locationGenerator.js";
import {
  generateDeviceId,
  generateDeviceIds as generateIds,
} from "../utils/deviceIdGenerator.js";
import { fetchProxyForCountry } from "../utils/proxyFetcher.js";

function buildProfileQuery(id) {
  const query = [{ configId: id }, { deviceId: id }];
  if (/^[a-fA-F0-9]{24}$/.test(id)) {
    query.unshift({ _id: id });
  }
  return { $or: query };
}

/**
 * Create or restore device profile
 * Same configId = restore existing; new configId = fresh identity
 */
export const createOrRestoreProfile = async (req, res) => {
  try {
    const { configId, name } = req.body;

    if (!configId) {
      return res.status(400).json({
        success: false,
        message: "configId is required",
      });
    }

    let profile = await DeviceProfile.findOne({ configId });

    if (profile) {
      return res.json({
        success: true,
        message: "Restored existing profile",
        profile,
      });
    }

    const deviceId = generateDeviceId();
    const userDataDir = path.join(
      process.cwd(),
      "device-profiles",
      configId.replace(/[^a-zA-Z0-9-_]/g, "_"),
    );

    const fingerprint = generateFingerprint(deviceId);
    const geo = generateGeo(deviceId);
    fingerprint.timezone = geo.timezone;

    const citySlug = (geo.city || "unknown")
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9-]/g, "");
    let proxy = { server: `http://proxy-${citySlug}.placeholder.local:8080` };
    try {
      const realProxy = await fetchProxyForCountry(geo.country);
      if (realProxy?.server) proxy = realProxy;
    } catch (_) {
      /* keep placeholder */
    }

    profile = await DeviceProfile.create({
      configId,
      name: name || `Device ${configId.slice(0, 8)}`,
      deviceId,
      fingerprint,
      geo,
      userDataDir,
      ipAddress: geo.simulatedIp,
      proxy,
    });

    return res.status(201).json({
      success: true,
      message: "Created new profile",
      profile,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to create/restore profile",
      error: error.message,
    });
  }
};

/**
 * Seed demo profiles with real proxy data
 * Creates 5 profiles: Alex, Emma, Hans, Yuki, Priya - each with unique location + real proxy
 */
export const seedDemoProfiles = async (req, res) => {
  try {
    const DEMOS = [
      { configId: "alex_johnson", name: "Alex Johnson" },
      { configId: "emma_wilson", name: "Emma Wilson" },
      { configId: "hans_muller", name: "Hans Muller" },
      { configId: "yuki_tanaka", name: "Yuki Tanaka" },
      { configId: "priya_sharma", name: "Priya Sharma" },
      { configId: "li_wei", name: "Li Wei" },
      { configId: "maria_garcia", name: "Maria Garcia" },
      { configId: "john_smith", name: "John Smith" },
      { configId: "sophia_brown", name: "Sophia Brown" },
      { configId: "daniel_lee", name: "Daniel Lee" },
      { configId: "olivia_martin", name: "Olivia Martin" },
      { configId: "noah_clark", name: "Noah Clark" },
      { configId: "ava_rodriguez", name: "Ava Rodriguez" },
      { configId: "ethan_walker", name: "Ethan Walker" },
      { configId: "mia_hall", name: "Mia Hall" },
      { configId: "lucas_allen", name: "Lucas Allen" },
      { configId: "isabella_young", name: "Isabella Young" },
      { configId: "logan_hernandez", name: "Logan Hernandez" },
      { configId: "amelia_king", name: "Amelia King" },
      { configId: "james_wright", name: "James Wright" },
      { configId: "charlotte_lopez", name: "Charlotte Lopez" },
      { configId: "benjamin_hill", name: "Benjamin Hill" },
      { configId: "harper_scott", name: "Harper Scott" },
      { configId: "elijah_green", name: "Elijah Green" },
      { configId: "evelyn_adams", name: "Evelyn Adams" },
      { configId: "william_baker", name: "William Baker" },
      { configId: "abigail_gonzalez", name: "Abigail Gonzalez" },
      { configId: "michael_nelson", name: "Michael Nelson" },
      { configId: "emily_carter", name: "Emily Carter" },
      { configId: "alexander_mitchell", name: "Alexander Mitchell" },
      { configId: "ella_perez", name: "Ella Perez" },
      { configId: "jacob_roberts", name: "Jacob Roberts" },
      { configId: "scarlett_turner", name: "Scarlett Turner" },
      { configId: "sebastian_phillips", name: "Sebastian Phillips" },
      { configId: "victoria_campbell", name: "Victoria Campbell" },
      { configId: "jack_parker", name: "Jack Parker" },
      { configId: "aria_evans", name: "Aria Evans" },
      { configId: "owen_edwards", name: "Owen Edwards" },
      { configId: "luna_collins", name: "Luna Collins" },
      { configId: "gabriel_stewart", name: "Gabriel Stewart" },
      { configId: "chloe_sanchez", name: "Chloe Sanchez" },
      { configId: "henry_morris", name: "Henry Morris" },
      { configId: "zoe_rogers", name: "Zoe Rogers" },
      { configId: "samuel_reed", name: "Samuel Reed" },
      { configId: "nora_cook", name: "Nora Cook" },
      { configId: "david_morgan", name: "David Morgan" },
      { configId: "grace_bell", name: "Grace Bell" },
      { configId: "joseph_murphy", name: "Joseph Murphy" },
      { configId: "hannah_bailey", name: "Hannah Bailey" },
      { configId: "mateo_rivera", name: "Mateo Rivera" },
      { configId: "lily_cooper", name: "Lily Cooper" },
      { configId: "leo_richardson", name: "Leo Richardson" },
      { configId: "addison_cox", name: "Addison Cox" },
      { configId: "aiden_howard", name: "Aiden Howard" },
      { configId: "aubrey_ward", name: "Aubrey Ward" },
      { configId: "julian_torres", name: "Julian Torres" },
      { configId: "ella_peterson", name: "Ella Peterson" },
      { configId: "carter_gray", name: "Carter Gray" },
      { configId: "stella_ramirez", name: "Stella Ramirez" },
      { configId: "wyatt_james", name: "Wyatt James" },
      { configId: "violet_watson", name: "Violet Watson" },
      { configId: "asher_brooks", name: "Asher Brooks" },
      { configId: "hazel_kelly", name: "Hazel Kelly" },
      { configId: "jayden_sanders", name: "Jayden Sanders" },
      { configId: "aurora_price", name: "Aurora Price" },
      { configId: "lincoln_bennett", name: "Lincoln Bennett" },
      { configId: "savannah_wood", name: "Savannah Wood" },
      { configId: "levi_barnes", name: "Levi Barnes" },
      { configId: "penelope_ross", name: "Penelope Ross" },
      { configId: "nathan_henderson", name: "Nathan Henderson" },
      { configId: "claire_coleman", name: "Claire Coleman" },
      { configId: "isaac_jenkins", name: "Isaac Jenkins" },
      { configId: "paisley_perry", name: "Paisley Perry" },
      { configId: "caleb_powell", name: "Caleb Powell" },
      { configId: "riley_long", name: "Riley Long" },
      { configId: "theo_patterson", name: "Theo Patterson" },
      { configId: "elena_hughes", name: "Elena Hughes" },
      { configId: "aaron_flores", name: "Aaron Flores" },
      { configId: "naomi_washington", name: "Naomi Washington" },
      { configId: "adrian_butler", name: "Adrian Butler" },
      { configId: "madelyn_simmons", name: "Madelyn Simmons" },
      { configId: "hudson_foster", name: "Hudson Foster" },
      { configId: "bella_gonzales", name: "Bella Gonzales" },
      { configId: "jeremiah_bryant", name: "Jeremiah Bryant" },
      { configId: "skylar_alexander", name: "Skylar Alexander" },
      { configId: "christopher_russell", name: "Christopher Russell" },
      { configId: "lucy_griffin", name: "Lucy Griffin" },
      { configId: "andrew_diaz", name: "Andrew Diaz" },
      { configId: "sarah_hayes", name: "Sarah Hayes" },
      { configId: "joshua_myers", name: "Joshua Myers" },
      { configId: "kennedy_ford", name: "Kennedy Ford" },
      { configId: "thomas_hamilton", name: "Thomas Hamilton" },
      { configId: "layla_graham", name: "Layla Graham" },
      { configId: "dylan_sullivan", name: "Dylan Sullivan" },
      { configId: "eva_wallace", name: "Eva Wallace" },
      { configId: "ryan_wells", name: "Ryan Wells" },
    ];

    const created = [];
    for (const { configId, name } of DEMOS) {
      const existing = await DeviceProfile.findOne({ configId });
      if (existing) continue;

      const deviceId = generateDeviceId();
      const userDataDir = path.join(
        process.cwd(),
        "device-profiles",
        configId.replace(/[^a-zA-Z0-9-_]/g, "_"),
      );
      const fingerprint = generateFingerprint(deviceId);
      const geo = generateGeo(deviceId);
      fingerprint.timezone = geo.timezone;

      const citySlug = (geo.city || "unknown")
        .toLowerCase()
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9-]/g, "");
      let proxy = { server: `http://proxy-${citySlug}.placeholder.local:8080` };
      try {
        const realProxy = await fetchProxyForCountry(geo.country);
        if (realProxy?.server) proxy = realProxy;
      } catch (_) {}

      const profile = await DeviceProfile.create({
        configId,
        name,
        deviceId,
        fingerprint,
        geo,
        userDataDir,
        ipAddress: geo.simulatedIp,
        proxy,
      });
      created.push(profile);
    }

    return res.json({
      success: true,
      message: `Created ${created.length} demo profile(s)`,
      profiles: created,
      total: created.length,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to seed demo profiles",
      error: error.message,
    });
  }
};

/**
 * Generate device ID(s) on demand
 */
export const generateDeviceIds = async (req, res) => {
  try {
    const { format, prefix, count = 1, hexLength } = req.query;
    const n = Math.min(Math.max(parseInt(count, 10) || 1, 1), 100);

    const ids = generateIds(n, {
      format: format || undefined,
      prefix: prefix || undefined,
      hexLength: hexLength ? parseInt(hexLength, 10) : undefined,
    });

    return res.json({
      success: true,
      deviceIds: ids.length === 1 ? ids[0] : ids,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to generate device ID",
      error: error.message,
    });
  }
};

/**
 * Get all profiles
 */
export const getProfiles = async (req, res) => {
  try {
    const profiles = await DeviceProfile.find()
      .sort({ lastUsedAt: -1, createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      profiles,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch profiles",
      error: error.message,
    });
  }
};

/**
 * Get profile by ID or configId
 */
export const getProfile = async (req, res) => {
  try {
    const { id } = req.params;
    const profile = await DeviceProfile.findOne(buildProfileQuery(id)).lean();

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: "Profile not found",
      });
    }

    return res.json({
      success: true,
      profile,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch profile",
      error: error.message,
    });
  }
};

/**
 * Update profile
 */
export const updateProfile = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, ipAddress, proxy } = req.body;
    const update = { updatedAt: new Date() };
    if (name !== undefined) update.name = name;
    if (ipAddress !== undefined) update.ipAddress = ipAddress;
    if (proxy !== undefined) update.proxy = proxy;

    const profile = await DeviceProfile.findOneAndUpdate(
      buildProfileQuery(id),
      { $set: update },
      { new: true },
    );

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: "Profile not found",
      });
    }

    return res.json({
      success: true,
      profile,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update profile",
      error: error.message,
    });
  }
};

/**
 * Delete profile
 */
export const deleteProfile = async (req, res) => {
  try {
    const { id } = req.params;

    const profile = await DeviceProfile.findOneAndDelete(buildProfileQuery(id));

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: "Profile not found",
      });
    }

    return res.json({
      success: true,
      message: "Profile deleted",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to delete profile",
      error: error.message,
    });
  }
};

/**
 * Check if Playwright Chromium is available for launching
 */
export const checkLaunchReady = async (req, res) => {
  try {
    const { chromium } = await import("playwright");
    const launchOptions = { headless: true };

    // Prefer system Chrome if PLAYWRIGHT_CHROME_PATH is configured.
    const executablePath = process.env.PLAYWRIGHT_CHROME_PATH;
    if (executablePath) {
      launchOptions.executablePath = executablePath;
    }

    const browser = await chromium.launch(launchOptions);
    await browser.close();
    return res.json({ success: true, ready: true });
  } catch (err) {
    const hasCustomChrome = !!process.env.PLAYWRIGHT_CHROME_PATH;
    return res.json({
      success: true,
      ready: false,
      hint: hasCustomChrome
        ? 'Check PLAYWRIGHT_CHROME_PATH points to a valid Chrome executable'
        : 'Either set PLAYWRIGHT_CHROME_PATH to a Chrome executable or run "npx playwright install chromium" in the backend directory',
    });
  }
};

/**
 * Launch browser - runs Playwright headless, streams view + logs to frontend
 */
export const launchSession = async (req, res) => {
  try {
    const { profileId, targetUrl } = req.body;

    if (!profileId || !targetUrl) {
      return res.status(400).json({
        success: false,
        message: "profileId and targetUrl are required",
      });
    }

    const profile = await DeviceProfile.findOne(buildProfileQuery(profileId));

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: "Profile not found",
      });
    }

    await DeviceProfile.updateOne(
      { _id: profile._id },
      { $set: { lastUsedAt: new Date() } },
    );

    const sessionId = await sessionManager.createSession(profile, targetUrl);

    const fingerprint =
      profile.fingerprint && typeof profile.fingerprint.toObject === "function"
        ? profile.fingerprint.toObject()
        : profile.fingerprint || {};
    const geo =
      profile.geo && typeof profile.geo.toObject === "function"
        ? profile.geo.toObject()
        : profile.geo || {};

    const { generateGeo } = await import("../utils/locationGenerator.js");
    const profileGeo = geo.location ? geo : generateGeo(profile.deviceId);

    if (!profile.geo?.location) {
      await DeviceProfile.updateOne(
        { _id: profile._id },
        { $set: { geo: profileGeo, ipAddress: profileGeo.simulatedIp } },
      );
    }

    return res.json({
      success: true,
      message: "Session started",
      sessionId,
      profileId: profile.configId,
      profileName: profile.name,
      deviceId: profile.deviceId,
      ipAddress: profile.ipAddress || profileGeo.simulatedIp || null,
      location: profileGeo.location || null,
      userAgent: fingerprint.userAgent || null,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to launch session",
      error: error.message,
    });
  }
};

/**
 * Launch multiple sessions in one request - one per selected profile
 */
const BATCH_LAUNCH_CONCURRENCY = 1;

async function runWithConcurrency(tasks, concurrency) {
  const results = [];
  const executing = new Set();
  for (const task of tasks) {
    const p = Promise.resolve().then(() => task());
    results.push(p);
    const e = p.then(() => executing.delete(e));
    executing.add(e);
    if (executing.size >= concurrency) {
      await Promise.race(executing);
    }
  }
  return Promise.all(results);
}

export const launchSessionsBatch = async (req, res) => {
  try {
    const { profileIds, targetUrl } = req.body;
    const concurrency = Math.min(
      parseInt(req.body.concurrency, 1) || BATCH_LAUNCH_CONCURRENCY,
      20
    );

    if (!Array.isArray(profileIds) || profileIds.length === 0 || !targetUrl) {
      return res.status(400).json({
        success: false,
        message: "profileIds (array) and targetUrl are required",
      });
    }

    const sessions = [];
    const errors = [];

    const tasks = profileIds.map((profileId) => async () => {
      try {
        const profile = await DeviceProfile.findOne(
          buildProfileQuery(profileId)
        );
        if (!profile) {
          errors.push({ profileId, message: "Profile not found" });
          return;
        }

        await DeviceProfile.updateOne(
          { _id: profile._id },
          { $set: { lastUsedAt: new Date() } }
        );

        const sessionId = await sessionManager.createSession(
          profile,
          targetUrl
        );

        const fingerprint =
          profile.fingerprint &&
          typeof profile.fingerprint.toObject === "function"
            ? profile.fingerprint.toObject()
            : profile.fingerprint || {};
        const geo =
          profile.geo && typeof profile.geo.toObject === "function"
            ? profile.geo.toObject()
            : profile.geo || {};

        const { generateGeo } = await import("../utils/locationGenerator.js");
        const profileGeo = geo.location ? geo : generateGeo(profile.deviceId);

        if (!profile.geo?.location) {
          await DeviceProfile.updateOne(
            { _id: profile._id },
            { $set: { geo: profileGeo, ipAddress: profileGeo.simulatedIp } }
          );
        }

        sessions.push({
          sessionId,
          profileId: profile.configId,
          profileName: profile.name,
          deviceId: profile.deviceId,
          ipAddress: profile.ipAddress || profileGeo.simulatedIp || null,
          location: profileGeo.location || null,
          userAgent: fingerprint.userAgent || null,
        });
      } catch (err) {
        errors.push({ profileId, message: err.message || "Launch failed" });
      }
    });

    await runWithConcurrency(tasks, concurrency);

    return res.json({
      success: true,
      sessions,
      ...(errors.length > 0 && { errors }),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to launch sessions batch",
      error: error.message,
    });
  }
};

export const getSessionScreenshot = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const png = await sessionManager.getScreenshot(sessionId);
    if (!png) {
      return res
        .status(404)
        .json({
          success: false,
          message: "Session not found or screenshot failed",
        });
    }
    res.set("Content-Type", "image/png");
    res.send(png);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

export const getSessionLogs = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const logs = sessionManager.getLogs(sessionId);
    return res.json({ success: true, logs });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

export const streamSessionLogs = async (req, res) => {
  const { sessionId } = req.params;
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const s = sessionManager.getSession(sessionId);
  if (!s) {
    res.write(
      `data: ${JSON.stringify({ type: "error", msg: "Session not found" })}\n\n`,
    );
    return res.end();
  }

  let lastIdx = 0;
  const interval = setInterval(() => {
    const logs = s.logs;
    for (let i = lastIdx; i < logs.length; i++) {
      res.write(`data: ${JSON.stringify(logs[i])}\n\n`);
    }
    lastIdx = logs.length;
  }, 200);

  req.on("close", () => clearInterval(interval));
};

export const closeSession = async (req, res) => {
  try {
    const { sessionId } = req.params;
    await sessionManager.closeSession(sessionId);
    return res.json({ success: true, message: "Session closed" });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
};
