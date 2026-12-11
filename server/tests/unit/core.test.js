import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateQuotationTotals } from '../../src/utils/gstHelper.js';
import {
  hasModulePermission,
  resolveEffectivePermissions
} from '../../src/middleware/permission.middleware.js';
import { ROLES } from '../../src/config/constants.js';
import { ACTIONS, MODULES } from '../../src/config/permissions.js';

test('GST calculation computes CGST+SGST for intra-state quotations', () => {
  const result = calculateQuotationTotals({
    companyState: 'Gujarat',
    customerState: 'Gujarat',
    items: [
      {
        productName: 'HDPE Pipe',
        quantity: 10,
        unitPrice: 100,
        discountPercent: 10,
        gstRate: 18
      }
    ]
  });

  assert.equal(result.isInterState, false);
  assert.equal(result.subtotal, 1000);
  assert.equal(result.totalTaxableAmount, 900);
  assert.equal(result.totalCgst, 81);
  assert.equal(result.totalSgst, 81);
  assert.equal(result.totalIgst, 0);
  assert.equal(result.totalGst, 162);
  assert.equal(result.grandTotal, 1062);
});

test('GST calculation computes IGST for inter-state quotations', () => {
  const result = calculateQuotationTotals({
    companyState: 'Gujarat',
    customerState: 'Maharashtra',
    items: [
      {
        productName: 'PVC Granules',
        quantity: 5,
        unitPrice: 200,
        discountPercent: 0,
        gstRate: 18
      }
    ]
  });

  assert.equal(result.isInterState, true);
  assert.equal(result.totalTaxableAmount, 1000);
  assert.equal(result.totalCgst, 0);
  assert.equal(result.totalSgst, 0);
  assert.equal(result.totalIgst, 180);
  assert.equal(result.grandTotal, 1180);
});

test('Permission resolution enforces custom overrides and role defaults', () => {
  const salesUser = {
    role: ROLES.SALES_EMPLOYEE,
    permissions: {
      [MODULES.LEADS]: { delete: false, export: true }
    }
  };

  const resolved = resolveEffectivePermissions(salesUser);
  assert.equal(resolved[MODULES.LEADS][ACTIONS.VIEW], true);
  assert.equal(resolved[MODULES.LEADS][ACTIONS.DELETE], false);
  assert.equal(resolved[MODULES.LEADS][ACTIONS.EXPORT], true);
  assert.equal(hasModulePermission(salesUser, MODULES.COMPANIES, ACTIONS.EDIT), false);

  const superAdmin = { role: ROLES.SUPER_ADMIN, permissions: {} };
  assert.equal(hasModulePermission(superAdmin, MODULES.COMPANIES, ACTIONS.DELETE), true);
});

