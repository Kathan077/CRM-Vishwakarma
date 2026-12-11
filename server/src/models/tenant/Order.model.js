import mongoose from 'mongoose';
import { ORDER_STATUSES } from '../../config/constants.js';

export const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    quotationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Quotation', default: null, index: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    leadId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', default: null, index: true },
    items: { type: [mongoose.Schema.Types.Mixed], required: true },
    subtotal: { type: Number, required: true },
    totalGst: { type: Number, required: true },
    grandTotal: { type: Number, required: true },
    orderStatus: {
      type: String,
      enum: ORDER_STATUSES,
      default: 'CONFIRMED',
      index: true
    },
    expectedDeliveryDate: { type: Date, default: null },
    deliveryAddress: { type: String, trim: true, default: '' },
    remarks: { type: String, trim: true, default: '' },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, required: true }
  },
  { timestamps: true }
);

