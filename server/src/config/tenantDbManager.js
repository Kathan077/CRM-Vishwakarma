import { getMasterConnection } from './masterDb.js';
import { leadSchema } from '../models/tenant/Lead.model.js';
import { leadActivitySchema } from '../models/tenant/LeadActivity.model.js';
import { contactSchema } from '../models/tenant/Contact.model.js';
import { customerSchema } from '../models/tenant/Customer.model.js';
import { followUpSchema } from '../models/tenant/FollowUp.model.js';
import { productSchema } from '../models/tenant/Product.model.js';
import { quotationSchema } from '../models/tenant/Quotation.model.js';
import { orderSchema } from '../models/tenant/Order.model.js';
import { customLabelSchema } from '../models/tenant/CustomLabel.model.js';
import { assignmentRuleSchema } from '../models/tenant/AssignmentRule.model.js';
import { counterSchema } from '../models/tenant/Counter.model.js';
import { masterOptionSchema } from '../models/tenant/MasterOption.model.js';
import { techSpecPresetSchema } from '../models/tenant/TechSpecPreset.model.js';

const tenantModelCache = new Map();

/**
 * Resolves the physical tenant DB name for a company, allowing linked partner firms
 * (e.g. Vishwakarma Plast - Proprietor & Partner) to share one common CRM data pool.
 */
export const resolveCompanyDbName = (company) => {
  return String(company?.dataDbName || company?.dbName || '').trim();
};

const registerModelIfMissing = (conn, name, schema) => {
  return conn.models[name] || conn.model(name, schema);
};

/**
 * Returns isolated Mongoose models bound exclusively to the given company's MongoDB database.
 * Uses useDb(..., { useCache: true }) to share the underlying Atlas socket pool while enforcing
 * strict database-level data separation per company.
 */
export const getTenantModels = (dbName) => {
  if (!dbName) {
    throw new Error('Company tenant dbName is required for database isolation.');
  }

  if (tenantModelCache.has(dbName)) {
    return tenantModelCache.get(dbName);
  }

  const masterConn = getMasterConnection();
  const tenantConn = masterConn.useDb(dbName, { useCache: true });

  const models = {
    connection: tenantConn,
    Lead: registerModelIfMissing(tenantConn, 'Lead', leadSchema),
    LeadActivity: registerModelIfMissing(tenantConn, 'LeadActivity', leadActivitySchema),
    Contact: registerModelIfMissing(tenantConn, 'Contact', contactSchema),
    Customer: registerModelIfMissing(tenantConn, 'Customer', customerSchema),
    FollowUp: registerModelIfMissing(tenantConn, 'FollowUp', followUpSchema),
    Product: registerModelIfMissing(tenantConn, 'Product', productSchema),
    Quotation: registerModelIfMissing(tenantConn, 'Quotation', quotationSchema),
    Order: registerModelIfMissing(tenantConn, 'Order', orderSchema),
    CustomLabel: registerModelIfMissing(tenantConn, 'CustomLabel', customLabelSchema),
    AssignmentRule: registerModelIfMissing(tenantConn, 'AssignmentRule', assignmentRuleSchema),
    Counter: registerModelIfMissing(tenantConn, 'Counter', counterSchema),
    MasterOption: registerModelIfMissing(tenantConn, 'MasterOption', masterOptionSchema),
    TechSpecPreset: registerModelIfMissing(tenantConn, 'TechSpecPreset', techSpecPresetSchema)
  };

  tenantModelCache.set(dbName, models);
  return models;
};

export const clearTenantModelCache = () => {
  tenantModelCache.clear();
};

