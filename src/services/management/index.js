import express from 'express';

// Management feature routes (users, companies, jobs, HR, etc.)
import userRoutes from './routes/user.routes.js';
import companyRoutes from './routes/company.routes.js';
import jobRoutes from './routes/job.routes.js';
import jobApplicationRoutes from './routes/jobApplication.routes.js';
import roleRoutes from './routes/role.routes.js';
import moduleRoutes from './routes/module.routes.js';
import attendanceRoutes from './routes/attendance.routes.js';
import fileRoutes from './routes/file.routes.js';
import subscriptionRoutes from './routes/subscription.routes.js';
import salaryRoutes from './routes/salary.routes.js';
import transactionRoutes from './routes/transaction.routes.js';
import setupRoutes from './routes/setup.routes.js';
import employeeDocumentRoutes from './routes/employeeDocument.routes.js';

const router = express.Router();

// Setup routes (temporary - remove after initial setup)
router.use('/setup', setupRoutes);

// Unified management APIs
router.use('/users', userRoutes);
router.use('/companies', companyRoutes);
router.use('/jobs', jobRoutes);
router.use('/roles', roleRoutes);
router.use('/modules', moduleRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/job-applications', jobApplicationRoutes);
router.use('/files', fileRoutes);
router.use('/subscriptions', subscriptionRoutes);
router.use('/salary', salaryRoutes);
router.use('/transactions', transactionRoutes);
router.use('/documents', employeeDocumentRoutes);

export default router;
