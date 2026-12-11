import { z } from 'zod';

export const subSectionInputSchema = z.object({
  heading: z.string().trim().optional().default(''),
  specs: z
    .array(
      z.object({
        label: z.string().trim().optional().default(''),
        value: z.string().trim().optional().default('')
      })
    )
    .optional()
    .default([])
});

export const createProductSchema = z.object({
  name: z.string().trim().min(2, 'Product name is required'),
  sku: z.string().trim().toUpperCase().min(2, 'Product SKU/code is required'),
  hsnCode: z.string().trim().optional().default(''),
  description: z.string().trim().optional().default(''),
  subSections: z.array(subSectionInputSchema).optional().default([]),
  unit: z.string().trim().optional().default('Pcs'),
  basePrice: z.coerce.number().min(0, 'Price must be zero or positive'),
  gstRate: z.coerce.number().min(0).max(100).default(18),
  isActive: z.boolean().optional().default(true)
});

export const updateProductSchema = createProductSchema.partial();

export const createSpecPresetSchema = z.object({
  title: z.string().trim().min(2, 'Specification preset name is required').max(140),
  category: z.string().trim().toUpperCase().optional().default('GENERAL'),
  hsnCode: z.string().trim().optional().default(''),
  subSections: z.array(subSectionInputSchema).optional().default([]),
  description: z.string().trim().optional().default('')
});

export const createPaymentTermSchema = z.object({
  label: z.string().trim().min(3, 'Payment term text is required').max(300)
});

