import mongoose from 'mongoose';
import { subSectionSchema } from './Product.model.js';

export const techSpecPresetSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'GENERAL',
      index: true
    },
    hsnCode: { type: String, trim: true, default: '' },
    subSections: { type: [subSectionSchema], default: [] },
    description: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, default: null }
  },
  { timestamps: true }
);

techSpecPresetSchema.index({ title: 1, category: 1 }, { unique: true });

