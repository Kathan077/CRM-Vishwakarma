import mongoose from 'mongoose';
import { LEAD_ACTIVITY_TYPES } from '../../config/constants.js';

export const leadActivitySchema = new mongoose.Schema(
  {
    leadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      default: null,
      index: true
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
      index: true
    },
    activityType: {
      type: String,
      enum: LEAD_ACTIVITY_TYPES,
      required: true
    },
    previousValue: { type: String, default: '' },
    newValue: { type: String, default: '' },
    remark: { type: String, trim: true, default: '' },
    performedBy: { type: mongoose.Schema.Types.ObjectId, required: true },
    performedByName: { type: String, default: '' }
  },
  { timestamps: true }
);

leadActivitySchema.index({ createdAt: -1 });

