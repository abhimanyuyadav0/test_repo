import './src/shared/config/loadEnv.js';
import express from 'express';
import cors from 'cors';
import http from 'http';
import { Server as SocketIO } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { connectDB, getConnection } from './src/database/connection.js';
import { socketHandler } from './src/services/messenger/sockets/index.js';
import { setupSwagger } from './src/shared/config/swagger.js';
import { routeNotFound } from './src/shared/middleware/routeNotFound.js';
import { errorHandler } from './src/shared/middleware/errorHandler.js';
import { rateLimiter } from './src/shared/middleware/rateLimiter.js';
import { payloadEncryption } from './src/shared/middleware/payloadEncryption.js';
import allRoutes from './src/services/index.js';
import { env } from './src/shared/config/env.js';


// IMPORTANT: Load environment variables FIRST before importing any modules that use them
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = env.port;
const MONGO_URI = env.mongoUri;
const CORS_ORIGIN = env.corsOrigin;
const app = express();


// Create HTTP server
const server = http.createServer(app);

// Initialize Socket.IO
const io = new SocketIO(server, {
  cors: {
    origin: CORS_ORIGIN,
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type'],
    credentials: true,
  },
});

// Socket handler
socketHandler(io);

// Middleware – allow Authorization so frontend can send Bearer token
app.use(cors({
  origin: CORS_ORIGIN,
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Payload-Encrypted', 'X-Client'],
}));

// Security headers middleware to prevent clickjacking
app.use((req, res, next) => {
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Content-Security-Policy', "frame-ancestors 'none'");
  next();
});

app.use(morgan('dev'));
app.use(rateLimiter);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: false }));
app.use(payloadEncryption);
app.use(cookieParser());

// Static files
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Health check (root)
app.get('/', (req, res) => {
  res.json({
    message: 'Master Backend API is running',
    version: '1.0.0',
    endpoints: {
      auth: '/api/auth (login: POST /api/auth/login)',
      inventory: '/api/inventory',
      users: '/api/users',
      portfolio: '/api/portfolio',
      widget: '/api/widget',
      management: '/api/management',
      health: '/api/health',
    },
  });
});


// Health check with DB status (for load balancers / monitoring)
app.get('/api/health', (req, res) => {
  const conn = getConnection();
  const dbState = conn?.readyState ?? 0;
  const dbStatus =
    dbState === 1 ? 'connected' : dbState === 2 ? 'connecting' : 'disconnected';
  res.status(dbState === 1 ? 200 : 503).json({
    success: dbState === 1,
    status: dbState === 1 ? 'ok' : 'degraded',
    version: '1.0.0',
    db: dbStatus,
    timestamp: new Date().toISOString(),
  });
});

// API Routes with prefixes
app.use('/api', allRoutes); // Unified user API

// Swagger documentation
setupSwagger(app);

// 404 handler
app.use(routeNotFound);

// Global error handler (must be last)
app.use(errorHandler);

// Connect to database and start server
const connectDatabase = async () => {
  try {
    // Single MongoDB connection
    await connectDB(MONGO_URI);
    
    // Start server
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 Master Backend Server running on http://localhost:${PORT}`);
      console.log(`📚 API Documentation: http://localhost:${PORT}/api-docs`);
      console.log(`📚 API Health: http://localhost:${PORT}/api/health`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

connectDatabase();

export { app, io };

