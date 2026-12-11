import mongoose from 'mongoose';

export const subSpecSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, default: '' },
    value: { type: String, trim: true, default: '' }
  },
  { _id: false }
);

export const subSectionSchema = new mongoose.Schema(
  {
    heading: { type: String, trim: true, default: '' },
    specs: { type: [subSpecSchema], default: [] }
  },
  { _id: false }
);

export const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    hsnCode: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
    subSections: { type: [subSectionSchema], default: [] },
    unit: { type: String, trim: true, default: 'Pcs' },
    basePrice: { type: Number, required: true, min: 0 },
    gstRate: { type: Number, required: true, min: 0, max: 100, default: 18 },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, required: true }
  },
  { timestamps: true }
);

productSchema.index({ name: 1, isActive: 1 });

