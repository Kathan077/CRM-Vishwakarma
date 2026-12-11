import { z } from 'zod';
import { FOLLOWUP_STATUSES, LEAD_STATUSES } from '../config/constants.js';

export const createFollowUpSchema = z
  .object({
    leadId: z.string().nullable().optional(),
    customerId: z.string().nullable().optional(),
    assignedTo: z.string().optional(),
    scheduledAt: z.coerce.date(),
    reminderNote: z.string().trim().min(2, 'Reminder note is required'),
    leadStatus: z.enum(LEAD_STATUSES).optional(),
    lostReason: z.string().trim().optional()
  })
  .refine((data) => Boolean(data.leadId || data.customerId), {
    message: 'Either leadId or customerId must be provided'
  });

export const updateFollowUpSchema = z.object({
  scheduledAt: z.coerce.date().optional(),
  reminderNote: z.string().trim().min(2).optional(),
  status: z.enum(FOLLOWUP_STATUSES).optional(),
  outcomeRemarks: z.string().trim().optional(),
  assignedTo: z.string().optional(),
  leadStatus: z.enum(LEAD_STATUSES).optional(),
  lostReason: z.string().trim().optional()
});

export const completeFollowUpSchema = z.object({
  outcomeRemarks: z.string().trim().min(1, 'Outcome remark is required'),
  leadStatus: z.enum(LEAD_STATUSES).optional(),
  lostReason: z.string().trim().optional()
});

