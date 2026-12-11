import { z } from 'zod';
import { ORDER_STATUSES } from '../config/constants.js';

const orderItemSchema = z.object({
  productId: z.string().nullable().optional(),
  productName: z.string().trim().min(1),
  hsnCode: z.string().trim().optional().default(''),
  description: z.string().trim().optional().default(''),
  quantity: z.coerce.number().positive(),
  unit: z.string().trim().optional().default('Pcs'),
  unitPrice: z.coerce.number().min(0),
  discountPercent: z.coerce.number().min(0).max(100).optional().default(0),
  gstRate: z.coerce.number().min(0).max(100).optional().default(18),
  lineTotal: z.coerce.number().min(0).optional()
});

export const createOrderSchema = z.object({
  quotationId: z.string().nullable().optional(),
  customerId: z.string().optional(),
  leadId: z.string().nullable().optional(),
  items: z.array(orderItemSchema).optional(),
  expectedDeliveryDate: z.coerce.date().nullable().optional(),
  deliveryAddress: z.string().trim().optional().default(''),
  remarks: z.string().trim().optional().default(''),
  assignedTo: z.string().nullable().optional()
});

export const updateOrderStatusSchema = z.object({
  orderStatus: z.enum(ORDER_STATUSES),
  remarks: z.string().trim().optional().default(''),
  expectedDeliveryDate: z.coerce.date().nullable().optional()
});

