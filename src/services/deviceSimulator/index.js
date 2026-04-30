import express from 'express';
import deviceSimulatorRoutes from './routes/deviceSimulator.routes.js';

const router = express.Router();

router.use('/device-simulator', deviceSimulatorRoutes);

export default router;
