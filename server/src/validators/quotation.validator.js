import { z } from 'zod';
import { QUOTATION_STATUSES } from '../config/constants.js';
import { subSectionInputSchema } from './product.validator.js';

const quotationItemInputSchema = z.object({
  productId: z.string().nullable().optional(),
  productName: z.string().trim().min(1, 'Product name is required'),
  sku: z.string().trim().optional().default(''),
  hsnCode: z.string().trim().optional().default(''),
  description: z.string().trim().optional().default(''),
  subSections: z.array(subSectionInputSchema).optional().default([]),
  quantity: z.coerce.number().positive('Quantity must be greater than 0'),
  unit: z.string().trim().optional().default('Pcs'),
  unitPrice: z.coerce.number().min(0, 'Unit price cannot be negative'),
  discountPercent: z.coerce.number().min(0).max(100).optional().default(0),
  gstRate: z.coerce.number().min(0).max(100).optional().default(18),
  saveToCatalog: z.boolean().optional().default(true)
});

const customerSnapshotOverrideSchema = z
  .object({
    customerName: z.string().trim().optional(),
    contactPerson: z.string().trim().optional(),
    mobileNumber: z.string().trim().optional(),
    email: z.string().trim().optional(),
    address: z.string().trim().optional(),
    city: z.string().trim().optional(),
    state: z.string().trim().optional(),
    gstNumber: z.string().trim().optional()
  })
  .optional();

const bankDetailsOverrideSchema = z
  .object({
    accountName: z.string().trim().optional(),
    accountType: z.string().trim().optional(),
    bankName: z.string().trim().optional(),
    branch: z.string().trim().optional(),
    accountNumber: z.string().trim().optional(),
    ifscCode: z.string().trim().toUpperCase().optional(),
    swiftCode: z.string().trim().toUpperCase().optional(),
    branchAddress: z.string().trim().optional()
  })
  .optional();

export const createQuotationSchema = z
  .object({
    parentQuotationId: z.string().nullable().optional(),
    revisionType: z.enum(['STANDARD', 'REQUOTE', 'BALANCE_PI']).optional(),
    showDiscount: z.boolean().optional(),
    leadId: z.string().nullable().optional(),
    customerId: z.string().nullable().optional(),
    customRefNo: z.string().trim().optional().default(''),
    quotationDate: z.coerce.date().optional(),
    validForLabel: z.string().trim().optional(),
    customerSnapshot: customerSnapshotOverrideSchema,
    items: z.array(quotationItemInputSchema).min(1, 'At least one item is required'),
    packingPercent: z.coerce.number().min(0).max(100).optional().default(0),
    packingAmount: z.coerce.number().min(0).optional(),
    receivedAmount: z.coerce.number().min(0).optional().default(0),
    paymentTerms: z.string().trim().optional(),
    deliveryTime: z.string().trim().optional(),
    termsAndConditions: z.string().trim().optional(),
    closingNote: z.string().trim().optional(),
    signatoryName: z.string().trim().optional(),
    signatoryPhone: z.string().trim().optional(),
    signatoryEmail: z.string().trim().optional(),
    bankDetails: bankDetailsOverrideSchema,
    logoDisplay: z.enum(['logo', 'both', 'text']).optional(),
    logoPath: z.string().trim().optional(),
    headerImagePath: z.string().trim().optional(),
    footerImagePath: z.string().trim().optional(),
    validUntil: z.coerce.date().nullable().optional(),
    notes: z.string().trim().optional().default(''),
    status: z.enum(['DRAFT', 'PENDING_APPROVAL']).optional()
  })
  .refine((data) => Boolean(data.customerId || data.leadId), {
    message: 'Please select a Customer or a Lead for this quotation',
    path: ['customerId']
  });

export const updateQuotationSchema = z.object({
  customRefNo: z.string().trim().optional(),
  quotationDate: z.coerce.date().optional(),
  validForLabel: z.string().trim().optional(),
  customerSnapshot: customerSnapshotOverrideSchema,
  items: z.array(quotationItemInputSchema).min(1).optional(),
  packingPercent: z.coerce.number().min(0).max(100).optional(),
  packingAmount: z.coerce.number().min(0).optional(),
  receivedAmount: z.coerce.number().min(0).optional(),
  paymentTerms: z.string().trim().optional(),
  deliveryTime: z.string().trim().optional(),
  termsAndConditions: z.string().trim().optional(),
  closingNote: z.string().trim().optional(),
  signatoryName: z.string().trim().optional(),
  signatoryPhone: z.string().trim().optional(),
  signatoryEmail: z.string().trim().optional(),
  bankDetails: bankDetailsOverrideSchema,
  logoDisplay: z.enum(['logo', 'both', 'text']).optional(),
  logoPath: z.string().trim().optional(),
  headerImagePath: z.string().trim().optional(),
  footerImagePath: z.string().trim().optional(),
  showDiscount: z.boolean().optional(),
  validUntil: z.coerce.date().nullable().optional(),
  notes: z.string().trim().optional(),
  status: z.enum(QUOTATION_STATUSES).optional()
});

export const sendQuotationWhatsAppSchema = z.object({
  mobileNumber: z.string().trim().optional().default(''),
  message: z.string().trim().optional().default('')
});
