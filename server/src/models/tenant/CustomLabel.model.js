import mongoose from 'mongoose';

export const customLabelSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    scope: {
      type: String,
      enum: ['CONTACT', 'LEAD', 'CUSTOMER', 'ALL'],
      default: 'CONTACT',
      index: true
    },
    color: { type: String, trim: true, default: '#2563EB' },
    description: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, required: true }
  },
  { timestamps: true }
);

customLabelSchema.index({ name: 1, scope: 1 }, { unique: true });

