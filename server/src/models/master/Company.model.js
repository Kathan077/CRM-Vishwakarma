import mongoose from 'mongoose';

const addressSchema = new mongoose.Schema(
  {
    street: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: '' },
    state: { type: String, trim: true, default: '' },
    pincode: { type: String, trim: true, default: '' }
  },
  { _id: false }
);

const bankDetailsSchema = new mongoose.Schema(
  {
    bankName: { type: String, trim: true, default: '' },
    accountName: { type: String, trim: true, default: '' },
    accountType: { type: String, trim: true, default: 'Current Account' },
    accountNumber: { type: String, trim: true, default: '' },
    ifscCode: { type: String, trim: true, uppercase: true, default: '' },
    swiftCode: { type: String, trim: true, uppercase: true, default: '' },
    branch: { type: String, trim: true, default: '' },
    branchAddress: { type: String, trim: true, default: '' }
  },
  { _id: false }
);

export const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    codePrefix: { type: String, required: true, unique: true, uppercase: true, trim: true },
    dbName: { type: String, required: true, unique: true, lowercase: true, trim: true },
    dataDbName: { type: String, lowercase: true, trim: true, default: '' },
    sharedGroup: { type: String, lowercase: true, trim: true, default: '' },
    quotationSeriesPrefix: { type: String, trim: true, uppercase: true, default: '' },
    quotationStartNumber: { type: Number, min: 1, default: 1 },
    defaultDeliveryTime: { type: String, trim: true, default: '4-6 Weeks' },
    gstNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    address: { type: addressSchema, default: () => ({}) },
    phone: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, lowercase: true, default: '' },
    website: { type: String, trim: true, default: '' },
    logoPath: { type: String, trim: true, default: '' },
    headerImagePath: { type: String, trim: true, default: '' },
    footerImagePath: { type: String, trim: true, default: '' },
    bankDetails: { type: bankDetailsSchema, default: () => ({}) },
    termsAndConditions: {
      type: String,
      trim: true,
      default: '1. Prices are valid for 15 days from quotation date.\n2. GST extra as applicable.'
    },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

companySchema.index({ isActive: 1 });

