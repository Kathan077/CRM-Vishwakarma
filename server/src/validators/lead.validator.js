import { z } from 'zod';
import { LEAD_STATUSES } from '../config/constants.js';

const baseLeadObject = z.object({
  creationDate: z.union([z.string(), z.date()]).optional(),
  customerOrCompanyName: z.string().trim().optional().default(''),
  contactPerson: z.string().trim().optional().default(''),
  mobileNumber: z.string().trim().optional().default(''),
  email: z.string().trim().email('Invalid email').or(z.literal('')).optional().default(''),
  address: z.string().trim().optional().default(''),
  city: z.string().trim().optional().default(''),
  state: z.string().trim().optional().default(''),
  source: z.string().trim().optional().default('Direct'),
  industryType: z.string().trim().optional().default(''),
  status: z.enum(LEAD_STATUSES).optional(),
  enteredBy: z.string().nullable().optional(),
  assignedTo: z.string().nullable().optional(),
  assignedToIds: z.array(z.string().min(1)).optional(),
  customerId: z.string().nullable().optional(),
  contactId: z.string().nullable().optional(),
  labelIds: z.array(z.string()).optional().default([]),
  remarks: z.string().trim().optional().default(''),
  nextFollowUpDate: z.union([z.string(), z.date(), z.null()]).optional()
});

export const createLeadSchema = baseLeadObject.superRefine((data, ctx) => {
  if (data.contactId) return;
  if (!data.customerOrCompanyName || data.customerOrCompanyName.trim().length < 2) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['customerOrCompanyName'],
      message: 'Customer or company name is required'
    });
  }
  if (!data.contactPerson || data.contactPerson.trim().length < 2) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['contactPerson'],
      message: 'Contact person name is required'
    });
  }
  if (!data.mobileNumber || data.mobileNumber.trim().length < 8) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['mobileNumber'],
      message: 'Valid mobile number is required'
    });
  }
  if (!data.city || data.city.trim().length < 2) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['city'],
      message: 'City is required'
    });
  }
  if (!data.state || data.state.trim().length < 2) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['state'],
      message: 'State is required'
    });
  }
});

export const updateLeadSchema = baseLeadObject.partial().extend({
  lostReason: z.string().trim().optional()
});

export const createLeadSourceSchema = z.object({
  label: z.string().trim().min(1, 'Source label is required').max(100)
});

export const updateLeadStatusSchema = z.object({
  status: z.enum(LEAD_STATUSES),
  remark: z.string().trim().optional().default(''),
  lostReason: z.string().trim().optional().default('')
});

export const assignLeadSchema = z.object({
  assignedTo: z.string().min(1, 'Employee ID is required'),
  remark: z.string().trim().optional().default('')
});

export const addLeadRemarkSchema = z.object({
  remark: z.string().trim().min(1, 'Remark cannot be empty')
});

