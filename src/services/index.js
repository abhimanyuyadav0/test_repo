import express from 'express';
import communityRoutes from './community/index.js';
import commonRouter from './common/index.js';
import deviceSimulatorRouter from './deviceSimulator/index.js';
import managementRouter from './management/index.js';
import messengerRouter from './messenger/index.js';
import portfolioRouter from './portfolio/index.js';
import widgetRouter from './widget/index.js';
import taskDeckRouter from './task-deck/index.js';
import cloudDockRouter from './cloud-dock/index.js';
import authRouter from './auth/index.js';
import inventoryRouter from './inventory/index.js';
import projexaRouter from './projexa/index.js';

const allRoutes = express.Router();

// Auth aliases: POST /api/auth/login (same as POST /api/users/auth/login)
allRoutes.use('/auth', authRouter);

// Inventory (multi-purpose items per user — materials, construction, expenses, general)
allRoutes.use('/inventory', inventoryRouter);

// Common (shared app list, enums, config for all frontend apps)
allRoutes.use('/', commonRouter);

// Task Deck (projects, tickets - Jira-like)
allRoutes.use('/task-deck', taskDeckRouter);

// Device Simulator - isolated device profiles & session launching
allRoutes.use('/', deviceSimulatorRouter);

// Unified Management APIs (users, companies, jobs, HR, etc.)
allRoutes.use('/', managementRouter);

// Messenger (chats + messenger user directory/requests)
allRoutes.use('/', messengerRouter);

// Cloud Dock - cloud storage service (files, folders, sharing)
allRoutes.use('/cloud-dock', cloudDockRouter);

// Other unified APIs
allRoutes.use('/', portfolioRouter); // Blogs and testimonials (portfolio)
allRoutes.use('/', widgetRouter); // Themes (widget)
allRoutes.use('/', communityRoutes); // Community posts/comments/follow APIs
allRoutes.use('/', projexaRouter); // Projexa (public project sharing)

// Health check
allRoutes.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Master Backend API jj',
    version: '1.0.0',
    endpoints: {
      common: '/api/common/apps',
      auth: '/api/auth (login POST /api/auth/login, register, refresh, me)',
      inventory: '/api/inventory (items CRUD + summary + import — Bearer auth)',
      users: '/api/users (same auth under /api/users/auth/*)',
      blogs: '/api/blogs',
      companies: '/api/companies',
      jobs: '/api/jobs',
      chats: '/api/chats',
      roles: '/api/roles',
      modules: '/api/modules',
      attendance: '/api/attendance',
      'job-applications': '/api/job-applications',
      'task-deck': '/api/task-deck/projects, /api/task-deck/tickets',
      projexa: '/api/projects (public list/detail)',
      tickets: '/api/tickets',
      files: '/api/files',
      subscriptions: '/api/subscriptions',
      salary: '/api/salary',
      posts: '/api/posts',
      comments: '/api/comments',
      follow: '/api/follow',
      themes: '/api/themes',
      testimonials: '/api/testimonials',
      'device-simulator': '/api/device-simulator',
      'cloud-dock': '/api/cloud-dock (files, folders, shared)',
      setup: '/api/setup (temporary)',
    },
  });
});

export default allRoutes;
