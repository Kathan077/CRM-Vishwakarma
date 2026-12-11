export const MODULES = Object.freeze({
  DASHBOARD: 'dashboard',
  COMPANIES: 'companies',
  USERS: 'users',
  LEADS: 'leads',
  LEAD_ASSIGNMENT: 'leadAssignment',
  CONTACTS: 'contacts',
  CUSTOMERS: 'customers',
  FOLLOW_UPS: 'followUps',
  PRODUCTS: 'products',
  QUOTATIONS: 'quotations',
  ORDERS: 'orders',
  LABELS: 'labels',
  REPORTS: 'reports'
});

export const ACTIONS = Object.freeze({
  VIEW: 'view',
  ADD: 'add',
  EDIT: 'edit',
  DELETE: 'delete',
  ASSIGN: 'assign',
  APPROVE: 'approve',
  EXPORT: 'export'
});

export const ACTION_META = Object.freeze([
  { key: ACTIONS.VIEW, label: 'View' },
  { key: ACTIONS.ADD, label: 'Add' },
  { key: ACTIONS.EDIT, label: 'Edit' },
  { key: ACTIONS.DELETE, label: 'Delete' },
  { key: ACTIONS.ASSIGN, label: 'Assign' },
  { key: ACTIONS.APPROVE, label: 'Approve' },
  { key: ACTIONS.EXPORT, label: 'Export' }
]);

export const MODULE_META = Object.freeze([
  { key: MODULES.DASHBOARD, label: 'Dashboard', desc: 'Company & personal KPI overview' },
  { key: MODULES.COMPANIES, label: 'Companies & GST', desc: 'Company registration & GST details' },
  { key: MODULES.USERS, label: 'Users & Permissions', desc: 'Accounts, roles & access matrix' },
  { key: MODULES.LEADS, label: 'Lead Management', desc: 'Enquiries, remarks & 9-stage pipeline' },
  { key: MODULES.LEAD_ASSIGNMENT, label: 'Geo Lead Assignment', desc: 'Manual & City/State auto-allocation' },
  { key: MODULES.CONTACTS, label: 'Contacts Directory', desc: 'Initial prospects & companies before Lead conversion' },
  { key: MODULES.CUSTOMERS, label: 'Customer Directory', desc: 'Company-specific profiles & 360° history' },
  { key: MODULES.FOLLOW_UPS, label: 'Follow-up Management', desc: 'Reminders & follow-up logs' },
  { key: MODULES.PRODUCTS, label: 'Product Catalog', desc: 'Products, pricing & GST rates' },
  { key: MODULES.QUOTATIONS, label: 'Quotations & PDF', desc: 'Quotes, approvals, PDF & WhatsApp share' },
  { key: MODULES.ORDERS, label: 'Order Management', desc: 'Order confirmation & progress tracking' },
  { key: MODULES.LABELS, label: 'Custom Labels', desc: 'Flexible labels for leads & customers' },
  { key: MODULES.REPORTS, label: 'Sales Reports', desc: 'Company, employee & exportable reports' }
]);
