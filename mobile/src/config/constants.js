export const ROLES = Object.freeze({
  SUPER_ADMIN: 'SUPER_ADMIN',
  COMPANY_ADMIN: 'COMPANY_ADMIN',
  MANAGER: 'MANAGER',
  SALES_EMPLOYEE: 'SALES_EMPLOYEE'
});

export const ROLE_LABELS = Object.freeze({
  SUPER_ADMIN: 'Super Admin',
  COMPANY_ADMIN: 'Company Admin',
  MANAGER: 'Manager',
  SALES_EMPLOYEE: 'Sales Employee'
});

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

export const LEAD_STATUS_COLORS = Object.freeze({
  'New Enquiry': '#2563eb',
  Assigned: '#0284c7',
  Contacted: '#0891b2',
  Interested: '#7c3aed',
  'Follow-up Required': '#d97706',
  'Quotation Sent': '#4f46e5',
  Negotiation: '#ea580c',
  'Order Confirmed': '#059669',
  Lost: '#e11d48'
});

export const FOLLOWUP_STATUS_META = Object.freeze({
  PENDING: { label: 'Pending', color: '#d97706', bg: '#fffbeb' },
  COMPLETED: { label: 'Completed', color: '#16a34a', bg: '#f0fdf4' },
  MISSED: { label: 'Missed', color: '#dc2626', bg: '#fef2f2' },
  CANCELLED: { label: 'Cancelled', color: '#64748b', bg: '#f1f5f9' }
});

export const QUOTATION_STATUS_META = Object.freeze({
  DRAFT: { label: 'Draft', color: '#475569', bg: '#f1f5f9' },
  PENDING_APPROVAL: { label: 'Pending Approval', color: '#d97706', bg: '#fffbeb' },
  APPROVED: { label: 'Approved', color: '#0284c7', bg: '#f0f9ff' },
  SENT: { label: 'Sent', color: '#4f46e5', bg: '#eef2ff' },
  ACCEPTED: { label: 'Accepted', color: '#16a34a', bg: '#f0fdf4' },
  REJECTED: { label: 'Rejected', color: '#dc2626', bg: '#fef2f2' }
});

export const ORDER_STATUS_META = Object.freeze({
  CONFIRMED: { label: 'Confirmed', color: '#2563eb', bg: '#eff6ff' },
  IN_PRODUCTION: { label: 'In Production', color: '#7c3aed', bg: '#f5f3ff' },
  READY_FOR_DISPATCH: { label: 'Ready Dispatch', color: '#d97706', bg: '#fffbeb' },
  DISPATCHED: { label: 'Dispatched', color: '#0284c7', bg: '#f0f9ff' },
  DELIVERED: { label: 'Delivered', color: '#16a34a', bg: '#f0fdf4' },
  CANCELLED: { label: 'Cancelled', color: '#dc2626', bg: '#fef2f2' }
});

export const CONTACT_STATUS_META = Object.freeze({
  NEW: { label: 'New', color: '#2563eb', bg: '#eff6ff' },
  QUALIFIED: { label: 'Qualified', color: '#0891b2', bg: '#ecfeff' },
  CONVERTED_TO_LEAD: { label: 'Converted', color: '#16a34a', bg: '#f0fdf4' },
  ARCHIVED: { label: 'Archived', color: '#64748b', bg: '#f1f5f9' }
});

