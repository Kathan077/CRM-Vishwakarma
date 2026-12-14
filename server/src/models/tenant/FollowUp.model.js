import mongoose from 'mongoose';
import { FOLLOWUP_STATUSES } from '../../config/constants.js';

export const followUpSchema = new mongoose.Schema(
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
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true
    },
    assignedToIds: [{ type: mongoose.Schema.Types.ObjectId }],
    scheduledAt: {
      type: Date,
      required: true,
      index: true
    },
    status: {
      type: String,
      enum: FOLLOWUP_STATUSES,
      default: 'PENDING'
    },
    reminderNote: { type: String, required: true, trim: true },
    outcomeRemarks: { type: String, trim: true, default: '' },
    completedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, required: true }
  },
  { timestamps: true }
);

followUpSchema.index({ assignedTo: 1, status: 1, scheduledAt: 1 });
followUpSchema.index({ assignedToIds: 1, status: 1, scheduledAt: 1 });

