import { z } from 'zod';

const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

const addressSchema = z.object({
  street: z.string().trim().optional().default(''),
  city: z.string().trim().optional().default(''),
  state: z.string().trim().optional().default(''),
  pincode: z.string().trim().optional().default('')
});

const bankDetailsSchema = z.object({
  bankName: z.string().trim().optional().default(''),
  accountName: z.string().trim().optional().default(''),
  accountType: z.string().trim().optional().default('Current Account'),
  accountNumber: z.string().trim().optional().default(''),
  ifscCode: z.string().trim().toUpperCase().optional().default(''),
  swiftCode: z.string().trim().toUpperCase().optional().default(''),
  branch: z.string().trim().optional().default(''),
  branchAddress: z.string().trim().optional().default('')
});

export const createCompanySchema = z.object({
  name: z.string().trim().min(2, 'Company name is required'),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, 'Slug can only contain lowercase letters, numbers, and hyphens')
    .optional(),
  codePrefix: z
    .string()
    .trim()
    .toUpperCase()
    .min(2)
    .max(6, 'Code prefix must be 2-6 characters'),
  sharedGroup: z.string().trim().toLowerCase().optional(),
  dataDbName: z.string().trim().toLowerCase().optional(),
  quotationSeriesPrefix: z.string().trim().toUpperCase().optional(),
  quotationStartNumber: z.coerce.number().int().min(1).optional(),
  defaultDeliveryTime: z.string().trim().optional(),
  gstNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(gstRegex, 'Invalid 15-character GSTIN format'),
  address: addressSchema.optional().default({}),
  phone: z.string().trim().optional().default(''),
  email: z.string().trim().email('Invalid email').or(z.literal('')).optional().default(''),
  website: z.string().trim().optional().default(''),
  headerImagePath: z.string().trim().optional(),
  footerImagePath: z.string().trim().optional(),
  bankDetails: bankDetailsSchema.optional().default({}),
  termsAndConditions: z.string().trim().optional()
});

export const updateCompanySchema = createCompanySchema.partial().extend({
  isActive: z.boolean().optional()
});

