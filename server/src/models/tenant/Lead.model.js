import mongoose from 'mongoose';
import { LEAD_STATUSES, ASSIGNMENT_MODES } from '../../config/constants.js';

export const leadSchema = new mongoose.Schema(
  {
    leadNumber: { type: String, required: true, unique: true },
    creationDate: { type: Date, default: Date.now, index: true },
    customerOrCompanyName: { type: String, required: true, trim: true },
    contactPerson: { type: String, required: true, trim: true },
    mobileNumber: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true, default: '' },
    address: { type: String, trim: true, default: '' },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    source: { type: String, trim: true, default: 'Direct' },
    industryType: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: LEAD_STATUSES,
      default: 'New Enquiry'
    },
    enteredBy: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, default: null },
    // Equal-access assignees populated by Geo rules (or [assignedTo] on specific manual assignment)
    assignedToIds: [{ type: mongoose.Schema.Types.ObjectId }],
    assignmentMode: {
      type: String,
      enum: Object.values(ASSIGNMENT_MODES),
      default: ASSIGNMENT_MODES.MANUAL
    },
    nextFollowUpDate: { type: Date, default: null, index: true },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null
    },
    contactId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Contact',
      default: null,
      index: true
    },
    labelIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'CustomLabel' }],
    remarks: { type: String, trim: true, default: '' },
    lostReason: { type: String, trim: true, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, required: true }
  },
  { timestamps: true }
);

leadSchema.index({ status: 1, assignedTo: 1 });
leadSchema.index({ assignedToIds: 1, status: 1 });
leadSchema.index({ state: 1, city: 1 });
leadSchema.index({ labelIds: 1 });
leadSchema.index({ mobileNumber: 1 });
leadSchema.index({ customerId: 1 });
leadSchema.index({ industryType: 1 });

