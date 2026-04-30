import express from 'express';
import {
  createEmployeeDocument,
  getCompanyEmployeeDocuments,
  getMyEmployeeDocuments,
  downloadEmployeeDocumentPdf,
  previewEmployeeDocument,
  previewEmployeeDocumentPdf,
  deleteEmployeeDocument,
} from '../controllers/employeeDocument.controller.js';
import { authMiddleware, requireRole } from '../../../shared/middleware/auth.js';
import { ROLES } from '../../../constants/index.js';

const router = express.Router();

router.post('/', authMiddleware, requireRole(ROLES.COMPANY, ROLES.SUPERADMIN), createEmployeeDocument);
router.post('/preview', authMiddleware, requireRole(ROLES.COMPANY, ROLES.SUPERADMIN), previewEmployeeDocument);
router.post('/preview-pdf', authMiddleware, requireRole(ROLES.COMPANY, ROLES.SUPERADMIN), previewEmployeeDocumentPdf);
router.get('/company', authMiddleware, requireRole(ROLES.COMPANY, ROLES.SUPERADMIN), getCompanyEmployeeDocuments);
router.get('/my', authMiddleware, requireRole(ROLES.EMPLOYEE, ROLES.SUPERADMIN), getMyEmployeeDocuments);
router.get('/:id/download', authMiddleware, downloadEmployeeDocumentPdf);
router.delete('/:id', authMiddleware, requireRole(ROLES.COMPANY, ROLES.SUPERADMIN), deleteEmployeeDocument);

export default router;
