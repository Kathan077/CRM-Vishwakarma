import { z } from 'zod';

export const createLabelSchema = z.object({
  name: z.string().trim().min(1, 'Label name is required').max(40, 'Max 40 characters'),
  scope: z.enum(['CONTACT', 'LEAD', 'CUSTOMER', 'ALL']).optional().default('CONTACT'),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a 6-digit hex value like #2563EB')
    .optional()
    .default('#2563EB'),
  description: z.string().trim().optional().default('')
});

export const updateLabelSchema = createLabelSchema.partial().extend({
  isActive: z.boolean().optional()
});

