import { z } from 'zod';
import { MASTER_OPTION_CATEGORIES } from '../config/constants.js';

export const createMasterOptionSchema = z.object({
  category: z.enum(MASTER_OPTION_CATEGORIES),
  label: z.string().trim().min(1, 'Option name is required').max(300),
  value: z.string().trim().max(10000).optional()
});

export const updateMasterOptionSchema = z.object({
  label: z.string().trim().min(1, 'Option name is required').max(300),
  value: z.string().trim().max(10000).optional()
});

