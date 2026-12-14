export const ROLES = Object.freeze({
  SUPER_ADMIN: 'SUPER_ADMIN',
  COMPANY_ADMIN: 'COMPANY_ADMIN',
  MANAGER: 'MANAGER',
  SALES_EMPLOYEE: 'SALES_EMPLOYEE'
});

export const ROLE_VALUES = Object.values(ROLES);

export const LEAD_STATUSES = Object.freeze([
  'New Enquiry',
  'Assigned',
  'Contacted',
  'Interested',
  'Follow-up Required',
  'Quotation Sent',
  'Negotiation',
  'Order Confirmed',
  'Lost'
]);

export const LEAD_ACTIVITY_TYPES = Object.freeze([
  'CREATED',
  'STATUS_CHANGED',
  'ASSIGNED',
  'REMARK_ADDED',
  'FOLLOWUP_SCHEDULED',
  'FOLLOWUP_COMPLETED',
  'QUOTATION_CREATED',
  'ORDER_CONFIRMED'
]);

export const ASSIGNMENT_MODES = Object.freeze({
  MANUAL: 'MANUAL',
  AUTO: 'AUTO'
});

export const FOLLOWUP_STATUSES = Object.freeze([
  'PENDING',
  'COMPLETED',
  'CANCELLED',
  'MISSED'
]);

export const QUOTATION_STATUSES = Object.freeze([
  'DRAFT',
  'PENDING_APPROVAL',
  'APPROVED',
  'SENT',
  'ACCEPTED',
  'REJECTED'
]);

export const ORDER_STATUSES = Object.freeze([
  'CONFIRMED',
  'IN_PRODUCTION',
  'READY_FOR_DISPATCH',
  'DISPATCHED',
  'DELIVERED',
  'CANCELLED'
]);

export const CONTACT_STATUSES = Object.freeze([
  'NEW',
  'QUALIFIED',
  'CONVERTED_TO_LEAD',
  'ARCHIVED'
]);

export const COUNTER_KEYS = Object.freeze({
  CONTACT: 'CONTACT',
  LEAD: 'LEAD',
  QUOTATION: 'QUOTATION',
  ORDER: 'ORDER'
});

export const MASTER_OPTION_CATEGORIES = Object.freeze([
  'CONTACT_SOURCE',
  'INDUSTRY_TYPE',
  'LEAD_SOURCE',
  'PAYMENT_TERM',
  'COMMERCIAL_TERM',
  'BANK_DETAIL',
  'CLOSING_NOTE',
  'WA_TEMPLATE_LEAD',
  'WA_TEMPLATE_FOLLOWUP',
  'WA_TEMPLATE_QUOTATION'
]);

export const MAX_COMPANIES = 3;

