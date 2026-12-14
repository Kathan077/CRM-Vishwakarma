import { z } from 'zod';

const baseRuleSchema = z.object({
  state: z.string().trim().min(2, 'State is required'),
  city: z.string().trim().optional().default(''),
  assignedTo: z.string().optional(),
  assignedToIds: z.array(z.string().min(1)).optional(),
  priority: z.number().int().min(1).max(100).optional().default(1),
  isActive: z.boolean().optional().default(true),
  applyToExisting: z.boolean().optional().default(false)
});

export const createAssignmentRuleSchema = baseRuleSchema.superRefine((data, ctx) => {
  const hasList = Array.isArray(data.assignedToIds) && data.assignedToIds.filter(Boolean).length > 0;
  const hasSingle = Boolean(data.assignedTo && String(data.assignedTo).trim());
  if (!hasList && !hasSingle) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['assignedToIds'],
      message: 'Select at least one employee for this geo rule'
    });
  }
});

export const updateAssignmentRuleSchema = baseRuleSchema.partial();

