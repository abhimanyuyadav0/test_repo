import mongoose from 'mongoose';
import { getConnection } from '../../../database/connection.js';

export const INVENTORY_PRESET_IDS = ['materials', 'construction', 'expenses', 'general'];

const inventoryItemSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    presetId: {
      type: String,
      required: true,
      enum: INVENTORY_PRESET_IDS,
    },
    name: { type: String, required: true, trim: true },
    category: { type: String, default: '', trim: true },
    quantity: { type: Number, default: 0 },
    unit: { type: String, default: 'ea', trim: true },
    unitCost: { type: Number, min: 0 },
    location: { type: String, trim: true },
    project: { type: String, trim: true },
    vendor: { type: String, trim: true },
    expenseDate: { type: Date },
    notes: { type: String, trim: true },
  },
  { timestamps: true }
);

inventoryItemSchema.index({ user: 1, presetId: 1, updatedAt: -1 });
inventoryItemSchema.index({ user: 1, presetId: 1, category: 1 });

const dbConnection = getConnection();
const InventoryItem =
  dbConnection.models.InventoryItem || dbConnection.model('InventoryItem', inventoryItemSchema);

export default InventoryItem;
