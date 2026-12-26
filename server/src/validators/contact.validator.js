import { z } from 'zod';
import { CONTACT_STATUSES } from '../config/constants.js';

const phoneEntrySchema = z.object({
  countryCode: z.string().trim().optional().default('+91'),
  number: z.string().trim().min(5, 'Mobile number must be at least 5 digits')
});

const additionalContactPersonSchema = z.object({
  name: z.string().trim().min(1, 'Contact person name is required'),
  designation: z.string().trim().optional().default(''),
  mobileNumbers: z.array(phoneEntrySchema).optional().default([]),
  email: z.string().trim().email('Invalid email').or(z.literal('')).optional().default('')
});

export const createContactSchema = z
  .object({
    creationDate: z.union([z.string(), z.date()]).optional(),
    companyName: z.string().trim().min(2, 'Company / prospect name is required'),
    contactPerson: z.string().trim().min(2, 'Contact person name is required'),
    designation: z.string().trim().optional().default(''),
    countryCode: z.string().trim().optional().default('+91'),
    mobileNumber: z.string().trim().optional().default(''),
    mobileNumbers: z.array(phoneEntrySchema).optional().default([]),
    email: z.string().trim().email('Invalid email').or(z.literal('')).optional().default(''),
    additionalContacts: z.array(additionalContactPersonSchema).optional().default([]),
    website: z.string().trim().optional().default(''),
    address: z.string().trim().optional().default(''),
    factoryAddress: z.string().trim().optional().default(''),
    sameAsCompanyAddress: z.boolean().optional().default(false),
    city: z.string().trim().optional().default(''),
    state: z.string().trim().optional().default(''),
    country: z.string().trim().optional().default('India'),
    industryType: z.string().trim().optional().default(''),
    industryTypes: z.array(z.string().trim()).optional().default([]),
    gstNumber: z.string().trim().toUpperCase().optional().default(''),
    source: z.string().trim().optional().default('Direct'),
    sourceDetails: z.array(z.string().trim()).optional().default([]),
    labelIds: z.array(z.string()).optional().default([]),
    notes: z.string().trim().optional().default(''),
    enteredBy: z.string().nullable().optional(),
    assignedTo: z.string().nullable().optional(),
    assignedToIds: z.array(z.string().min(1)).optional(),
    status: z.enum(['NEW', 'QUALIFIED', 'ARCHIVED']).optional().default('NEW')
  })
  .superRefine((data, ctx) => {
    const hasArrayPhone =
      Array.isArray(data.mobileNumbers) &&
      data.mobileNumbers.some((p) => String(p.number || '').replace(/\D/g, '').length >= 6);
    const hasFlatPhone = String(data.mobileNumber || '').replace(/\D/g, '').length >= 6;
    if (!hasArrayPhone && !hasFlatPhone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['mobileNumber'],
        message: 'Valid mobile number is required'
      });
    }
  });

export const updateContactSchema = z
  .object({
    creationDate: z.union([z.string(), z.date()]).optional(),
    companyName: z.string().trim().min(2).optional(),
    contactPerson: z.string().trim().min(2).optional(),
    designation: z.string().trim().optional(),
    countryCode: z.string().trim().optional(),
    mobileNumber: z.string().trim().optional(),
    mobileNumbers: z.array(phoneEntrySchema).optional(),
    email: z.string().trim().email('Invalid email').or(z.literal('')).optional(),
    additionalContacts: z.array(additionalContactPersonSchema).optional(),
    website: z.string().trim().optional(),
    address: z.string().trim().optional(),
    factoryAddress: z.string().trim().optional(),
    sameAsCompanyAddress: z.boolean().optional(),
    city: z.string().trim().optional(),
    state: z.string().trim().optional(),
    country: z.string().trim().optional(),
    industryType: z.string().trim().optional(),
    industryTypes: z.array(z.string().trim()).optional(),
    gstNumber: z.string().trim().toUpperCase().optional(),
    source: z.string().trim().optional(),
    sourceDetails: z.array(z.string().trim()).optional(),
    labelIds: z.array(z.string()).optional(),
    notes: z.string().trim().optional(),
    enteredBy: z.string().nullable().optional(),
    assignedTo: z.string().nullable().optional(),
    assignedToIds: z.array(z.string().min(1)).optional(),
    status: z.enum(CONTACT_STATUSES).optional()
  });

export const createContactOptionSchema = z.object({
  category: z.enum(['CONTACT_SOURCE', 'INDUSTRY_TYPE']),
  label: z.string().trim().min(1, 'Option name is required').max(120)
});

export const createPhoneSyncLinkSchema = z.object({
  mode: z.enum(['unsynced', 'selected', 'all']).optional().default('unsynced'),
  contactIds: z.array(z.string()).optional().default([])
});

