import mongoose from 'mongoose';
import { ROLE_VALUES } from '../../config/constants.js';

export const userSchema = new mongoose.Schema(
  {
    loginId: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    name: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ROLE_VALUES,
      required: true
    },
    assignedCompanyIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Company'
      }
    ],
    // Module -> { view, add, edit, delete, assign, approve, export }
    permissions: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date, default: null }
  },
  { timestamps: true }
);

userSchema.index({ role: 1, isActive: 1 });
userSchema.index({ assignedCompanyIds: 1 });

