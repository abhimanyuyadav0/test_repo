import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * Device Profile - Represents an isolated "virtual device" identity
 * Same config = restore previous environment; new config = fresh identity
 */
const deviceProfileSchema = new mongoose.Schema(
  {
    configId: {
      type: String,
      required: true,
      unique: true,
      default: () => uuidv4(),
    },
    name: {
      type: String,
      default: 'Unnamed Device',
    },
    deviceId: {
      type: String,
      required: true,
      unique: true,
      default: () => `dev_${uuidv4().replace(/-/g, '')}`,
    },
    ipAddress: {
      type: String,
      default: null,
      // Simulated IP - for proxy integration, stores the assigned IP
    },
    fingerprint: {
      userAgent: { type: String },
      platform: { type: String },
      language: { type: String },
      screenWidth: { type: Number },
      screenHeight: { type: Number },
      timezone: { type: String },
      locale: { type: String },
      hardwareConcurrency: { type: Number },
      deviceMemory: { type: Number },
    },
    geo: {
      latitude: { type: Number },
      longitude: { type: Number },
      city: { type: String },
      country: { type: String },
      timezone: { type: String },
      location: { type: String },
      simulatedIp: { type: String },
    },
    userDataDir: {
      type: String,
      required: true,
      unique: true,
      // Path for Playwright persistent context - isolates cookies, storage, cache
    },
    proxy: {
      server: { type: String },
      username: { type: String },
      password: { type: String },
    },
    lastUsedAt: { type: Date },
    metadata: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: true }
);

deviceProfileSchema.index({ lastUsedAt: -1 });

const dbConnection = getConnection();
const DeviceProfile =
  dbConnection.models.DeviceProfile ||
  dbConnection.model('DeviceProfile', deviceProfileSchema);

export default DeviceProfile;
