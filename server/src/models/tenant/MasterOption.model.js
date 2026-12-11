import mongoose from 'mongoose';
import { MASTER_OPTION_CATEGORIES } from '../../config/constants.js';

export const masterOptionSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      enum: MASTER_OPTION_CATEGORIES,
      required: true,
      index: true
    },
    label: { type: String, required: true, trim: true },
    value: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, default: null }
  },
  { timestamps: true }
);

masterOptionSchema.index({ category: 1, label: 1 }, { unique: true });

