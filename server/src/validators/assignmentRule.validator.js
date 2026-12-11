import { z } from 'zod';

export const createAssignmentRuleSchema = z.object({
  state: z.string().trim().min(2, 'State is required'),
  city: z.string().trim().optional().default(''),
  assignedTo: z.string().min(1, 'Assigned employee ID is required'),
  priority: z.number().int().min(1).max(100).optional().default(1),
  isActive: z.boolean().optional().default(true)
});

export const updateAssignmentRuleSchema = createAssignmentRuleSchema.partial();

