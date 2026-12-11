import mongoose from 'mongoose';

export const customerSchema = new mongoose.Schema(
  {
    customerName: { type: String, required: true, trim: true },
    contactPerson: { type: String, required: true, trim: true },
    mobileNumber: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true, default: '' },
    address: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: '' },
    state: { type: String, trim: true, default: '' },
    gstNumber: { type: String, trim: true, uppercase: true, default: '' },
    remarks: { type: String, trim: true, default: '' },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, default: null },
    labelIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'CustomLabel' }],
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, required: true }
  },
  { timestamps: true }
);

customerSchema.index({ customerName: 'text', contactPerson: 'text', mobileNumber: 'text' });
customerSchema.index({ mobileNumber: 1 });
customerSchema.index({ assignedTo: 1 });
customerSchema.index({ labelIds: 1 });

