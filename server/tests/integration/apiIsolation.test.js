import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import request from 'supertest';
import { connectMasterDb, closeMasterDb, getMasterModels } from '../../src/config/masterDb.js';
import { getTenantModels } from '../../src/config/tenantDbManager.js';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';

let app;
let superAdminToken;
let companies = [];
const testStartedAt = new Date();

before(async () => {
  await connectMasterDb();
  app = createApp();
});

after(async () => {
  const { User, RefreshToken, AuditLog } = getMasterModels();
  const testUsers = await User.find({ loginId: /^(test_emp_|geo_emp_)/ }).select('_id');
  const testUserIds = testUsers.map((u) => u._id);
  if (testUserIds.length) {
    await RefreshToken.deleteMany({ userId: { $in: testUserIds } });
    await User.deleteMany({ _id: { $in: testUserIds } });
  }
  await AuditLog.deleteMany({ createdAt: { $gte: testStartedAt } });

  for (const comp of companies) {
    const tModels = getTenantModels(comp.dbName);
    await Promise.all([
      tModels.LeadActivity.deleteMany({ createdAt: { $gte: testStartedAt } }),
      tModels.Order.deleteMany({ createdAt: { $gte: testStartedAt } }),
      tModels.Quotation.deleteMany({ createdAt: { $gte: testStartedAt } }),
      tModels.FollowUp.deleteMany({ createdAt: { $gte: testStartedAt } }),
      tModels.Lead.deleteMany({ createdAt: { $gte: testStartedAt } }),
      tModels.Customer.deleteMany({ createdAt: { $gte: testStartedAt } }),
      tModels.Product.deleteMany({ createdAt: { $gte: testStartedAt } }),
      tModels.AssignmentRule.deleteMany({ createdAt: { $gte: testStartedAt } }),
      tModels.CustomLabel.deleteMany({ createdAt: { $gte: testStartedAt } })
    ]);
    const [leadCount, quoteCount, orderCount] = await Promise.all([
      tModels.Lead.countDocuments(),
      tModels.Quotation.countDocuments(),
      tModels.Order.countDocuments()
    ]);
    if (leadCount === 0 && quoteCount === 0 && orderCount === 0) {
      await tModels.Counter.deleteMany({});
    }
  }

  const qDir = path.resolve(process.cwd(), 'storage/quotations');
  if (fs.existsSync(qDir)) {
    for (const f of fs.readdirSync(qDir)) {
      if (f.endsWith('.pdf')) {
        const fp = path.join(qDir, f);
        if (fs.statSync(fp).mtime >= testStartedAt) fs.unlinkSync(fp);
      }
    }
  }

  await closeMasterDb();
});

test('Health endpoint returns 200', async () => {
  const res = await request(app).get('/api/v1/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
});

test('Super Admin login & list 3 seeded companies', async () => {
  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({
      loginId: env.seedSuperAdmin.loginId,
      password: env.seedSuperAdmin.password
    });

  assert.equal(loginRes.status, 200);
  assert.ok(loginRes.body.data.accessToken);
  superAdminToken = loginRes.body.data.accessToken;

  const compRes = await request(app)
    .get('/api/v1/companies')
    .set('Authorization', `Bearer ${superAdminToken}`);

  assert.equal(compRes.status, 200);
  companies = compRes.body.data;
  assert.equal(companies.length, 3);
});

test('Multi-company isolation, Shared Plast Pool & Role/Permission enforcement', async () => {
  const company1 = companies[0];
  const company2 = companies[1];
  const company3 = companies[2];
  const uniqueSuffix = Date.now();
  const empLoginId = `test_emp_${uniqueSuffix}`;
  const plastMultiLoginId = `test_plast_${uniqueSuffix}`;

  // Create a Sales Employee strictly assigned to Company 1
  const createUserRes = await request(app)
    .post('/api/v1/users')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      loginId: empLoginId,
      name: 'Test Sales Employee',
      password: 'Password@123',
      role: 'SALES_EMPLOYEE',
      assignedCompanyIds: [String(company1._id)]
    });
  assert.equal(createUserRes.status, 201);
  const empId = createUserRes.body.data._id;

  // Create a multi-company Plast Employee assigned to both Company 1 (Proprietor) & Company 2 (Partner)
  const plastMultiRes = await request(app)
    .post('/api/v1/users')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      loginId: plastMultiLoginId,
      name: 'Plast Multi Unit Rep',
      password: 'Password@123',
      role: 'MANAGER',
      assignedCompanyIds: [String(company1._id), String(company2._id)]
    });
  assert.equal(plastMultiRes.status, 201);
  const plastMultiId = plastMultiRes.body.data._id;

  // Login as single-company Employee
  const empLoginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ loginId: empLoginId, password: 'Password@123' });
  assert.equal(empLoginRes.status, 200);
  const empToken = empLoginRes.body.data.accessToken;

  // Employee MUST be blocked (403) when attempting to access Company 2 or Company 3
  const crossCompanyRes = await request(app)
    .get('/api/v1/leads')
    .set('Authorization', `Bearer ${empToken}`)
    .set('x-company-id', String(company2._id));
  assert.equal(crossCompanyRes.status, 403);

  const crossC3Res = await request(app)
    .get('/api/v1/leads')
    .set('Authorization', `Bearer ${empToken}`)
    .set('x-company-id', String(company3._id));
  assert.equal(crossC3Res.status, 403);

  // Login as multi-company Plast Employee -> can access BOTH Plast units, blocked on Extrusion Technik (C3)
  const plastMultiLoginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ loginId: plastMultiLoginId, password: 'Password@123' });
  assert.equal(plastMultiLoginRes.status, 200);
  const plastMultiToken = plastMultiLoginRes.body.data.accessToken;

  const plastC2AccessRes = await request(app)
    .get('/api/v1/leads')
    .set('Authorization', `Bearer ${plastMultiToken}`)
    .set('x-company-id', String(company2._id));
  assert.equal(plastC2AccessRes.status, 200);

  const plastC3BlockedRes = await request(app)
    .get('/api/v1/leads')
    .set('Authorization', `Bearer ${plastMultiToken}`)
    .set('x-company-id', String(company3._id));
  assert.equal(plastC3BlockedRes.status, 403);

  // Employee creates a lead in Company 1 (also testing special regex chars in search later)
  const leadRes = await request(app)
    .post('/api/v1/leads')
    .set('Authorization', `Bearer ${empToken}`)
    .set('x-company-id', String(company1._id))
    .send({
      customerOrCompanyName: 'C++ (Test) Polymers',
      contactPerson: 'Kiran Bhai',
      mobileNumber: '9876501234',
      city: 'Rajkot',
      state: 'Gujarat'
    });
  assert.equal(leadRes.status, 201);
  const leadId = leadRes.body.data._id;

  // Special characters in search must NOT crash with 500
  const searchRes = await request(app)
    .get('/api/v1/leads?search=C%2B%2B%20(Test)')
    .set('Authorization', `Bearer ${empToken}`)
    .set('x-company-id', String(company1._id));
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.body.data.length >= 1, true);

  // Employee without leads.assign permission cannot reassign via PUT /leads/:id
  const illegalReassignRes = await request(app)
    .put(`/api/v1/leads/${leadId}`)
    .set('Authorization', `Bearer ${empToken}`)
    .set('x-company-id', String(company1._id))
    .send({ assignedTo: String(createUserRes.body.data._id) });
  // Same assignee is no-op; test changing assignee to a dummy ID
  const illegalChangeRes = await request(app)
    .put(`/api/v1/leads/${leadId}`)
    .set('Authorization', `Bearer ${empToken}`)
    .set('x-company-id', String(company1._id))
    .send({ assignedTo: '507f1f77bcf86cd799439011' });
  assert.equal(illegalReassignRes.status, 200);
  assert.equal(illegalChangeRes.status, 403);

  // Lead MUST share into Plast Partner (Company 2), and MUST NOT appear in Extrusion Technik (Company 3)
  const c2ListRes = await request(app)
    .get('/api/v1/leads')
    .set('Authorization', `Bearer ${plastMultiToken}`)
    .set('x-company-id', String(company2._id));
  assert.equal(c2ListRes.status, 200);
  assert.equal(
    c2ListRes.body.data.some((l) => String(l._id) === String(leadId)),
    true
  );

  const c3ListRes = await request(app)
    .get('/api/v1/leads')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .set('x-company-id', String(company3._id));
  assert.equal(c3ListRes.status, 200);
  assert.equal(
    c3ListRes.body.data.some((l) => String(l._id) === String(leadId)),
    false
  );

  // Clean up lead & test users
  await request(app)
    .delete(`/api/v1/leads/${leadId}`)
    .set('Authorization', `Bearer ${superAdminToken}`)
    .set('x-company-id', String(company1._id));
  const { User } = getMasterModels();
  await User.deleteMany({ _id: { $in: [empId, plastMultiId] } });
});

test('Full CRM Workflow: Labels -> Geo Auto-Assign -> Convert Customer -> FollowUp -> Quote+PDF+WA -> Order -> 360 History -> Reports', async () => {
  const company1 = companies[0];
  const headers = {
    Authorization: `Bearer ${superAdminToken}`,
    'x-company-id': String(company1._id)
  };
  const uniqueSuffix = Date.now();

  // Create a company employee for Surat geo-rule
  const empRes = await request(app)
    .post('/api/v1/users')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      loginId: `geo_emp_${uniqueSuffix}`,
      name: 'Surat Sales Rep',
      password: 'Password@123',
      role: 'SALES_EMPLOYEE',
      assignedCompanyIds: [String(company1._id)]
    });
  assert.equal(empRes.status, 201);
  const geoEmpId = empRes.body.data._id;

  // Create Custom Label
  const labelRes = await request(app)
    .post('/api/v1/labels')
    .set(headers)
    .send({ name: `High Priority ${uniqueSuffix}`, color: '#DC2626' });
  assert.equal(labelRes.status, 201);
  const labelId = labelRes.body.data._id;

  // Create Geographical Assignment Rule (Surat, Gujarat)
  const ruleRes = await request(app)
    .post('/api/v1/assignment-rules')
    .set(headers)
    .send({ state: 'Gujarat', city: 'Surat', assignedTo: geoEmpId });
  assert.equal(ruleRes.status, 201);
  const ruleId = ruleRes.body.data._id;

  // Create Lead in Surat without assignedTo -> verifies AUTO assignment
  const leadRes = await request(app)
    .post('/api/v1/leads')
    .set(headers)
    .send({
      customerOrCompanyName: 'Surat Polyfabs',
      contactPerson: 'Mahesh Desai',
      mobileNumber: '9825012345',
      city: 'Surat',
      state: 'Gujarat',
      labelIds: [labelId]
    });
  assert.equal(leadRes.status, 201);
  assert.equal(leadRes.body.data.assignmentMode, 'AUTO');
  assert.equal(leadRes.body.data.status, 'Assigned');
  assert.equal(String(leadRes.body.data.assignedTo), String(geoEmpId));
  const leadId = leadRes.body.data._id;

  // Filter leads by custom label
  const labelFilterRes = await request(app)
    .get(`/api/v1/leads?labelId=${labelId}`)
    .set(headers);
  assert.equal(labelFilterRes.status, 200);
  assert.equal(labelFilterRes.body.data.length, 1);

  // Convert Lead to Customer
  const convRes = await request(app)
    .post(`/api/v1/leads/${leadId}/convert-to-customer`)
    .set(headers);
  assert.equal(convRes.status, 201);
  const customerId = convRes.body.data._id;

  // Schedule Follow-Up
  const fuRes = await request(app)
    .post('/api/v1/follow-ups')
    .set(headers)
    .send({
      leadId,
      customerId,
      scheduledAt: new Date(Date.now() + 3600000).toISOString(),
      reminderNote: 'Send revised HDPE pricing'
    });
  assert.equal(fuRes.status, 201);
  const followUpId = fuRes.body.data._id;

  // Create Product
  const prodRes = await request(app)
    .post('/api/v1/products')
    .set(headers)
    .send({
      name: 'PP Woven Sack',
      sku: `SKU-PP-${uniqueSuffix}`,
      basePrice: 100,
      gstRate: 18
    });
  assert.equal(prodRes.status, 201);
  const productId = prodRes.body.data._id;

  // Create Quotation
  const quoteRes = await request(app)
    .post('/api/v1/quotations')
    .set(headers)
    .send({
      leadId,
      customerId,
      items: [{ productId, productName: 'PP Woven Sack', quantity: 10, unitPrice: 100, gstRate: 18 }]
    });
  assert.equal(quoteRes.status, 201);
  assert.equal(quoteRes.body.data.companySnapshot.gstNumber, company1.gstNumber);
  assert.equal(quoteRes.body.data.grandTotal, 1180);
  const quotationId = quoteRes.body.data._id;

  // Download Quotation PDF & verify PDF header
  const pdfRes = await request(app)
    .get(`/api/v1/quotations/${quotationId}/pdf`)
    .set(headers);
  assert.equal(pdfRes.status, 200);
  assert.equal(pdfRes.headers['content-type'], 'application/pdf');
  assert.ok(Buffer.from(pdfRes.body).toString('utf8', 0, 5).startsWith('%PDF-'));

  // Manual WhatsApp share link
  const waRes = await request(app)
    .get(`/api/v1/quotations/${quotationId}/whatsapp-share`)
    .set(headers);
  assert.equal(waRes.status, 200);
  assert.ok(waRes.body.data.whatsappUrl.startsWith('https://wa.me/919825012345'));

  // Confirm Order from Quotation
  const orderRes = await request(app)
    .post('/api/v1/orders')
    .set(headers)
    .send({ quotationId });
  assert.equal(orderRes.status, 201);
  const orderId = orderRes.body.data._id;

  // Duplicate order from same quotation must return 409
  const dupOrderRes = await request(app)
    .post('/api/v1/orders')
    .set(headers)
    .send({ quotationId });
  assert.equal(dupOrderRes.status, 409);

  // Verify Customer 360 History contains Lead, Quotation, Order & Follow-up
  const historyRes = await request(app)
    .get(`/api/v1/customers/${customerId}/history`)
    .set(headers);
  assert.equal(historyRes.status, 200);
  assert.equal(historyRes.body.data.history.leads.length >= 1, true);
  assert.equal(historyRes.body.data.history.quotations.length, 1);
  assert.equal(historyRes.body.data.history.orders.length, 1);
  assert.equal(historyRes.body.data.history.followUps.length, 1);

  // Verify Company Dashboard & CSV Report Export
  const dashRes = await request(app).get('/api/v1/dashboard/company').set(headers);
  assert.equal(dashRes.status, 200);
  assert.ok(dashRes.body.data.ordersConfirmed >= 1);

  const csvRes = await request(app)
    .get('/api/v1/reports/company?format=csv')
    .set(headers);
  assert.equal(csvRes.status, 200);
  assert.ok(csvRes.text.includes('Order Number'));

  // Clean up test data
  const { Order } = getTenantModels(company1.dbName);
  await Order.findByIdAndDelete(orderId);
  await request(app).delete(`/api/v1/quotations/${quotationId}`).set(headers);
  await request(app).delete(`/api/v1/follow-ups/${followUpId}`).set(headers);
  await request(app).delete(`/api/v1/leads/${leadId}`).set(headers);
  await request(app).delete(`/api/v1/customers/${customerId}`).set(headers);
  await request(app).delete(`/api/v1/products/${productId}`).set(headers);
  await request(app).delete(`/api/v1/assignment-rules/${ruleId}`).set(headers);
  await request(app).delete(`/api/v1/labels/${labelId}`).set(headers);
  const { User } = getMasterModels();
  await User.findByIdAndDelete(geoEmpId);
});
