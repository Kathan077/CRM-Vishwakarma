import { ROLES } from './constants.js';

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

export const ALL_MODULES = Object.values(MODULES);
export const ALL_ACTIONS = Object.values(ACTIONS);

/**
 * Generates an empty permission block with all 7 actions set to false.
 */
export const createEmptyActionSet = (defaultVal = false) => ({
  view: defaultVal,
  add: defaultVal,
  edit: defaultVal,
  delete: defaultVal,
  assign: defaultVal,
  approve: defaultVal,
  export: defaultVal
});

/**
 * Builds default module-wise permissions per role.
 * Individual users can receive custom overrides by Super Admin or Company Admin.
 */
export const getDefaultPermissionsForRole = (role) => {
  const perms = {};
  for (const mod of ALL_MODULES) {
    perms[mod] = createEmptyActionSet(false);
  }

  if (role === ROLES.SUPER_ADMIN) {
    for (const mod of ALL_MODULES) {
      perms[mod] = createEmptyActionSet(true);
    }
    return perms;
  }

  if (role === ROLES.COMPANY_ADMIN) {
    for (const mod of ALL_MODULES) {
      if (mod === MODULES.COMPANIES) {
        perms[mod] = { ...createEmptyActionSet(false), view: true };
      } else {
        perms[mod] = createEmptyActionSet(true);
      }
    }
    return perms;
  }

  if (role === ROLES.MANAGER) {
    perms[MODULES.DASHBOARD] = { ...createEmptyActionSet(false), view: true };
    perms[MODULES.LEADS] = { ...createEmptyActionSet(false), view: true, add: true, edit: true, assign: true, export: true };
    perms[MODULES.LEAD_ASSIGNMENT] = { ...createEmptyActionSet(false), view: true, assign: true };
    perms[MODULES.CONTACTS] = { ...createEmptyActionSet(false), view: true, add: true, edit: true, assign: true, export: true };
    perms[MODULES.CUSTOMERS] = { ...createEmptyActionSet(false), view: true, add: true, edit: true, assign: true, export: true };
    perms[MODULES.FOLLOW_UPS] = { ...createEmptyActionSet(false), view: true, add: true, edit: true };
    perms[MODULES.PRODUCTS] = { ...createEmptyActionSet(false), view: true };
    perms[MODULES.QUOTATIONS] = { ...createEmptyActionSet(false), view: true, add: true, edit: true, approve: true, export: true };
    perms[MODULES.ORDERS] = { ...createEmptyActionSet(false), view: true, add: true, edit: true, approve: true, export: true };
    perms[MODULES.LABELS] = { ...createEmptyActionSet(false), view: true };
    perms[MODULES.REPORTS] = { ...createEmptyActionSet(false), view: true, export: true };
    return perms;
  }

  // SALES_EMPLOYEE default minimal working permissions
  perms[MODULES.DASHBOARD] = { ...createEmptyActionSet(false), view: true };
  perms[MODULES.LEADS] = { ...createEmptyActionSet(false), view: true, add: true, edit: true };
  perms[MODULES.CONTACTS] = { ...createEmptyActionSet(false), view: true, add: true, edit: true };
  perms[MODULES.CUSTOMERS] = { ...createEmptyActionSet(false), view: true, add: true, edit: true };
  perms[MODULES.FOLLOW_UPS] = { ...createEmptyActionSet(false), view: true, add: true, edit: true };
  perms[MODULES.PRODUCTS] = { ...createEmptyActionSet(false), view: true };
  perms[MODULES.QUOTATIONS] = { ...createEmptyActionSet(false), view: true, add: true, edit: true };
  perms[MODULES.ORDERS] = { ...createEmptyActionSet(false), view: true, edit: true };
  perms[MODULES.LABELS] = { ...createEmptyActionSet(false), view: true };
  return perms;
};

