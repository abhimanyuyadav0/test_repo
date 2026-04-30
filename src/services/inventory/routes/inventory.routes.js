import express from 'express';
import { authMiddleware } from '../../../shared/middleware/auth.js';
import {
  getSummary,
  listItems,
  getItem,
  createItem,
  updateItem,
  deleteItem,
  importItems,
} from '../controllers/inventory.controller.js';

const router = express.Router();

/** GET /api/inventory/summary?presetId=materials */
router.get('/summary', authMiddleware, getSummary);

/** POST /api/inventory/items/import — must be before /items/:id */
router.post('/items/import', authMiddleware, importItems);

router.get('/items', authMiddleware, listItems);
router.post('/items', authMiddleware, createItem);
router.get('/items/:id', authMiddleware, getItem);
router.patch('/items/:id', authMiddleware, updateItem);
router.delete('/items/:id', authMiddleware, deleteItem);

export default router;
