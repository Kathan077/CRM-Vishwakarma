import { z } from 'zod';
import { ROLE_VALUES } from '../config/constants.js';
import { ALL_MODULES, ALL_ACTIONS } from '../config/permissions.js';

const actionSetSchema = z
  .object(
    Object.fromEntries(ALL_ACTIONS.map((action) => [action, z.boolean().optional()]))
  )
  .strict();

const permissionsSchema = z.record(z.enum(ALL_MODULES), actionSetSchema);

export const createUserSchema = z.object({
  loginId: z.string().trim().toLowerCase().min(3, 'Login ID must be at least 3 characters'),
  name: z.string().trim().min(2, 'Name is required'),
  email: z.string().trim().email('Invalid email').or(z.literal('')).optional().default(''),
  phone: z.string().trim().optional().default(''),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: z.enum(ROLE_VALUES),
  assignedCompanyIds: z.array(z.string()).optional().default([]),
  permissions: permissionsSchema.optional()
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).optional(),
  email: z.string().trim().email('Invalid email').or(z.literal('')).optional(),
  phone: z.string().trim().optional(),
  password: z.string().min(6).optional(),
  role: z.enum(ROLE_VALUES).optional(),
  assignedCompanyIds: z.array(z.string()).optional(),
  permissions: permissionsSchema.optional(),
  isActive: z.boolean().optional()
});

export const updateUserPermissionsSchema = z.object({
  permissions: permissionsSchema
});

