import express from 'express';
import {
  checkLaunchReady,
  closeSession,
  createOrRestoreProfile,
  generateDeviceIds,
  getProfiles,
  getProfile,
  getSessionLogs,
  getSessionScreenshot,
  launchSession,
  launchSessionsBatch,
  seedDemoProfiles,
  streamSessionLogs,
  updateProfile,
  deleteProfile,
} from '../controllers/deviceProfile.controller.js';

const router = express.Router();

router.get('/generate-device-id', generateDeviceIds);
router.get('/launch/ready', checkLaunchReady);
router.post('/profiles', createOrRestoreProfile);
router.post('/profiles/seed-demo', seedDemoProfiles);
router.get('/profiles', getProfiles);
router.get('/profiles/:id', getProfile);
router.patch('/profiles/:id', updateProfile);
router.delete('/profiles/:id', deleteProfile);
router.post('/launch', launchSession);
router.post('/launch/batch', launchSessionsBatch);
router.get('/session/:sessionId/screenshot', getSessionScreenshot);
router.get('/session/:sessionId/logs', getSessionLogs);
router.get('/session/:sessionId/logs/stream', streamSessionLogs);
router.delete('/session/:sessionId', closeSession);

export default router;
