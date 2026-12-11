import { z } from 'zod';

export const createCustomerSchema = z.object({
  customerName: z.string().trim().min(2, 'Customer / Company name is required'),
  contactPerson: z.string().trim().min(2, 'Contact person name is required'),
  mobileNumber: z.string().trim().min(8, 'Valid mobile number is required'),
  email: z.string().trim().email('Invalid email').or(z.literal('')).optional().default(''),
  address: z.string().trim().optional().default(''),
  city: z.string().trim().optional().default(''),
  state: z.string().trim().optional().default(''),
  gstNumber: z.string().trim().toUpperCase().optional().default(''),
  remarks: z.string().trim().optional().default(''),
  assignedTo: z.string().nullable().optional(),
  labelIds: z.array(z.string()).optional().default([])
});

export const updateCustomerSchema = createCustomerSchema.partial().extend({
  isActive: z.boolean().optional()
});

export const assignCustomerSchema = z.object({
  assignedTo: z.string().min(1, 'Assigned employee ID is required')
});

