import mongoose from 'mongoose';
import { QUOTATION_STATUSES } from '../../config/constants.js';
import { subSectionSchema } from './Product.model.js';

const quotationItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },
    productName: { type: String, required: true, trim: true },
    hsnCode: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
    subSections: { type: [subSectionSchema], default: [] },
    quantity: { type: Number, required: true, min: 0.01 },
    unit: { type: String, trim: true, default: 'Pcs' },
    unitPrice: { type: Number, required: true, min: 0 },
    discountPercent: { type: Number, min: 0, max: 100, default: 0 },
    taxableAmount: { type: Number, required: true, min: 0 },
    gstRate: { type: Number, required: true, min: 0, max: 100 },
    cgstAmount: { type: Number, default: 0 },
    sgstAmount: { type: Number, default: 0 },
    igstAmount: { type: Number, default: 0 },
    lineTotal: { type: Number, required: true, min: 0 }
  },
  { _id: false }
);

export const quotationSchema = new mongoose.Schema(
  {
    quotationNumber: { type: String, required: true, unique: true },
    customRefNo: { type: String, trim: true, default: '' },
    parentQuotationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quotation',
      default: null
    },
    rootQuotationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quotation',
      default: null,
      index: true
    },
    revisionNumber: { type: Number, min: 0, default: 0 },
    revisionType: {
      type: String,
      enum: ['STANDARD', 'REQUOTE', 'BALANCE_PI'],
      default: 'STANDARD'
    },
    showDiscount: { type: Boolean, default: false },
    quotationDate: { type: Date, default: Date.now },
    validForLabel: { type: String, trim: true, default: '30 Days' },
    leadId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', default: null, index: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null, index: true },
    recipientType: {
      type: String,
      enum: ['CUSTOMER', 'LEAD'],
      default: 'CUSTOMER'
    },
    companySnapshot: {
      name: String,
      gstNumber: String,
      address: mongoose.Schema.Types.Mixed,
      phone: String,
      email: String,
      website: String,
      logoPath: String,
      headerImagePath: String,
      footerImagePath: String,
      logoDisplay: {
        type: String,
        enum: ['logo', 'both', 'text'],
        default: 'logo'
      },
      bankDetails: mongoose.Schema.Types.Mixed,
      termsAndConditions: String
    },
    customerSnapshot: {
      customerName: String,
      contactPerson: String,
      mobileNumber: String,
      email: String,
      address: String,
      city: String,
      state: String,
      gstNumber: String
    },
    items: { type: [quotationItemSchema], required: true },
    isInterState: { type: Boolean, default: false },
    subtotal: { type: Number, required: true },
    totalTaxableAmount: { type: Number, required: true },
    packingPercent: { type: Number, min: 0, max: 100, default: 0 },
    packingAmount: { type: Number, min: 0, default: 0 },
    subTotalWithPacking: { type: Number, min: 0, default: 0 },
    totalCgst: { type: Number, default: 0 },
    totalSgst: { type: Number, default: 0 },
    totalIgst: { type: Number, default: 0 },
    totalGst: { type: Number, required: true },
    roundOff: { type: Number, default: 0 },
    grandTotal: { type: Number, required: true },
    receivedAmount: { type: Number, min: 0, default: 0 },
    balanceAmount: { type: Number, min: 0, default: 0 },
    paymentTerms: {
      type: String,
      trim: true,
      default: '50% advance along with Order & Balance 50% against Performa Invoice before dispatch.'
    },
    deliveryTime: {
      type: String,
      trim: true,
      default: '30-35 Days from the date of Advance Payment with Purchase Order or Written Confirmation.'
    },
    termsAndConditions: { type: String, trim: true, default: '' },
    closingNote: { type: String, trim: true, default: '' },
    signatoryName: { type: String, trim: true, default: '' },
    signatoryPhone: { type: String, trim: true, default: '' },
    signatoryEmail: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: QUOTATION_STATUSES,
      default: 'DRAFT',
      index: true
    },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    approvedAt: { type: Date, default: null },
    validUntil: { type: Date, default: null },
    pdfPath: { type: String, default: '' },
    lastSharedWhatsAppAt: { type: Date, default: null },
    notes: { type: String, trim: true, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, required: true, index: true }
  },
  { timestamps: true }
);
