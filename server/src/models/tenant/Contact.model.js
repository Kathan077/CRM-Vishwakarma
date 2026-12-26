import mongoose from 'mongoose';
import { CONTACT_STATUSES } from '../../config/constants.js';

const phoneEntrySchema = new mongoose.Schema(
  {
    countryCode: { type: String, trim: true, default: '+91' },
    number: { type: String, required: true, trim: true }
  },
  { _id: false }
);

const additionalContactPersonSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    designation: { type: String, trim: true, default: '' },
    mobileNumbers: { type: [phoneEntrySchema], default: [] },
    email: { type: String, trim: true, lowercase: true, default: '' }
  },
  { _id: false }
);

export const contactSchema = new mongoose.Schema(
  {
    contactNumber: { type: String, trim: true, default: '', index: true },
    creationDate: { type: Date, default: Date.now, index: true },
    companyName: { type: String, required: true, trim: true },
    contactPerson: { type: String, required: true, trim: true },
    designation: { type: String, trim: true, default: '' },
    countryCode: { type: String, trim: true, default: '+91' },
    mobileNumber: { type: String, required: true, trim: true },
    mobileNumbers: { type: [phoneEntrySchema], default: [] },
    normalizedPhones: { type: [String], default: [], index: true },
    email: { type: String, trim: true, lowercase: true, default: '' },
    additionalContacts: { type: [additionalContactPersonSchema], default: [] },
    website: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    factoryAddress: { type: String, trim: true, default: '' },
    sameAsCompanyAddress: { type: Boolean, default: false },
    city: { type: String, trim: true, default: '' },
    state: { type: String, trim: true, default: '' },
    country: { type: String, trim: true, default: 'India' },
    industryType: { type: String, trim: true, default: '' },
    industryTypes: { type: [String], default: [] },
    gstNumber: { type: String, trim: true, uppercase: true, default: '' },
    source: { type: String, trim: true, default: 'Direct' },
    sourceDetails: { type: [String], default: [] },
    labelIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'CustomLabel' }],
    notes: { type: String, trim: true, default: '' },
    enteredBy: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, default: null },
    // Equal-access assignees populated by Geo rules (or [assignedTo] on specific manual assignment)
    assignedToIds: [{ type: mongoose.Schema.Types.ObjectId }],
    assignmentMode: {
      type: String,
      enum: ['AUTO', 'MANUAL'],
      default: 'MANUAL'
    },
    status: {
      type: String,
      enum: CONTACT_STATUSES,
      default: 'NEW',
      index: true
    },
    convertedLeadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      default: null,
      index: true
    },
    convertedAt: { type: Date, default: null },
    phoneSyncedBy: {
      type: [mongoose.Schema.Types.ObjectId],
      default: []
    },
    lastPhoneSyncedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, required: true }
  },
  { timestamps: true }
);

contactSchema.index({ status: 1, createdAt: -1 });
contactSchema.index({ mobileNumber: 1 });
contactSchema.index({ assignedTo: 1 });
contactSchema.index({ assignedToIds: 1 });
contactSchema.index({ labelIds: 1 });
contactSchema.index({ phoneSyncedBy: 1 });
contactSchema.index({ sourceDetails: 1 });
contactSchema.index({ city: 1, state: 1, country: 1 });
contactSchema.index({ industryType: 1 });

