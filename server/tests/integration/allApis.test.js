import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import request from 'supertest';
import { connectMasterDb, closeMasterDb, getMasterModels } from '../../src/config/masterDb.js';
import { getTenantModels } from '../../src/config/tenantDbManager.js';
import { shutdownWhatsAppSessions } from '../../src/services/whatsapp.service.js';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';

let app;
let superAdminToken;
let companies = [];
const testStartedAt = new Date();

const uid = () => `${Date.now()}_${Math.floor(Math.random() * 100000)}`;

// Tiny valid 1x1 PNG buffer for logo upload endpoint testing
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

before(async () => {
  await connectMasterDb();
  app = createApp();

  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({
      loginId: env.seedSuperAdmin.loginId,
      password: env.seedSuperAdmin.password
    });
  assert.equal(loginRes.status, 200);
  superAdminToken = loginRes.body.data.accessToken;

  const compRes = await request(app)
    .get('/api/v1/companies')
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(compRes.status, 200);
  companies = compRes.body.data;
  assert.equal(companies.length, 3);
});

after(async () => {
  const { User, RefreshToken, AuditLog } = getMasterModels();
  const testUsers = await User.find({
    loginId: /^(c1_admin_|admin_|bad_role_|emp_|rep1_|rep2_|sec_emp_)/
  }).select('_id');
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
      tModels.Contact.deleteMany({ createdAt: { $gte: testStartedAt } }),
      tModels.MasterOption.deleteMany({ createdAt: { $gte: testStartedAt } }),
      tModels.Customer.deleteMany({ createdAt: { $gte: testStartedAt } }),
      tModels.Product.deleteMany({ createdAt: { $gte: testStartedAt } }),
      tModels.TechSpecPreset.deleteMany({ createdAt: { $gte: testStartedAt } }),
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

  shutdownWhatsAppSessions();
  await closeMasterDb();
});

test('1. Auth APIs: login failure, refresh rotation, /me, change-password, logout', async () => {
  const tag = uid();
  const loginId = `auth_user_${tag}`;
  const company1 = companies[0];

  // Create test user
  const createRes = await request(app)
    .post('/api/v1/users')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      loginId,
      name: 'Auth Test User',
      password: 'OldPassword@1',
      role: 'SALES_EMPLOYEE',
      assignedCompanyIds: [String(company1._id)]
    });
  assert.equal(createRes.status, 201);
  const userId = createRes.body.data._id;

  // Invalid password -> 401
  const badLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ loginId, password: 'WrongPassword' });
  assert.equal(badLogin.status, 401);

  // Valid login
  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ loginId, password: 'OldPassword@1' });
  assert.equal(loginRes.status, 200);
  const { accessToken, refreshToken } = loginRes.body.data;

  // /auth/me without token -> 401, with token -> 200
  const unauthMe = await request(app).get('/api/v1/auth/me');
  assert.equal(unauthMe.status, 401);

  const meRes = await request(app)
    .get('/api/v1/auth/me')
    .set('Authorization', `Bearer ${accessToken}`);
  assert.equal(meRes.status, 200);
  assert.equal(meRes.body.data.user.loginId, loginId);
  assert.equal(meRes.body.data.companies.length, 1);

  // /auth/refresh rotation
  const refreshRes = await request(app)
    .post('/api/v1/auth/refresh')
    .send({ refreshToken });
  assert.equal(refreshRes.status, 200);
  const newRefresh = refreshRes.body.data.refreshToken;
  assert.ok(refreshRes.body.data.accessToken);

  // Reusing old rotated refreshToken must fail with 401
  const replayRes = await request(app)
    .post('/api/v1/auth/refresh')
    .send({ refreshToken });
  assert.equal(replayRes.status, 401);

  // /auth/change-password wrong current -> 400, right -> 200
  const badPwd = await request(app)
    .patch('/api/v1/auth/change-password')
    .set('Authorization', `Bearer ${accessToken}`)
    .send({ currentPassword: 'Wrong', newPassword: 'NewPassword@2' });
  assert.equal(badPwd.status, 400);

  const okPwd = await request(app)
    .patch('/api/v1/auth/change-password')
    .set('Authorization', `Bearer ${accessToken}`)
    .send({ currentPassword: 'OldPassword@1', newPassword: 'NewPassword@2' });
  assert.equal(okPwd.status, 200);

  // Login with new password
  const reloginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ loginId, password: 'NewPassword@2' });
  assert.equal(reloginRes.status, 200);

  // /auth/logout
  const logoutRes = await request(app)
    .post('/api/v1/auth/logout')
    .send({ refreshToken: newRefresh });
  assert.equal(logoutRes.status, 200);

  // Cleanup
  const { User, RefreshToken } = getMasterModels();
  await RefreshToken.deleteMany({ userId });
  await User.findByIdAndDelete(userId);
});

test('2. Company APIs: list, get by id, max-3 limit guard, update, logo upload', async () => {
  const company1 = companies[0];
  const company2 = companies[1];

  // Get company by id
  const getRes = await request(app)
    .get(`/api/v1/companies/${company1._id}`)
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(getRes.status, 200);
  assert.equal(getRes.body.data.gstNumber, company1.gstNumber);

  // Max 3 companies guard when trying to create a 4th company
  const create4th = await request(app)
    .post('/api/v1/companies')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      name: 'Fourth Company Test',
      codePrefix: 'VP4',
      gstNumber: '24AAACV4444A1Z4'
    });
  assert.equal(create4th.status, 400);

  // Update company details (and restore original phone afterward)
  const origPhone = company1.phone;
  const updRes = await request(app)
    .put(`/api/v1/companies/${company1._id}`)
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({ phone: '+91-9800000099' });
  assert.equal(updRes.status, 200);
  assert.equal(updRes.body.data.phone, '+91-9800000099');

  await request(app)
    .put(`/api/v1/companies/${company1._id}`)
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({ phone: origPhone });

  // Logo upload
  const logoRes = await request(app)
    .post(`/api/v1/companies/${company1._id}/logo`)
    .set('Authorization', `Bearer ${superAdminToken}`)
    .attach('logo', Buffer.from(TINY_PNG_BASE64, 'base64'), 'test-logo.png');
  assert.equal(logoRes.status, 200);
  assert.ok(logoRes.body.data.logoPath.startsWith('/storage/logos/'));

  // Verify uploaded logo file cleanup & reset logoPath
  const uploadedFile = path.resolve(
    'storage/logos',
    path.basename(logoRes.body.data.logoPath)
  );
  if (fs.existsSync(uploadedFile)) fs.unlinkSync(uploadedFile);
  const { Company } = getMasterModels();
  await Company.findByIdAndUpdate(company1._id, { $set: { logoPath: company1.logoPath || '' } });

  // Verify non-super-admin cannot update or access unassigned company
  const tag = uid();
  const c1AdminRes = await request(app)
    .post('/api/v1/users')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      loginId: `c1_admin_${tag}`,
      name: 'C1 Admin',
      password: 'Password@123',
      role: 'COMPANY_ADMIN',
      assignedCompanyIds: [String(company1._id)]
    });
  assert.equal(c1AdminRes.status, 201);

  const c1Login = await request(app)
    .post('/api/v1/auth/login')
    .send({ loginId: `c1_admin_${tag}`, password: 'Password@123' });
  const c1Token = c1Login.body.data.accessToken;

  const forbiddenGet = await request(app)
    .get(`/api/v1/companies/${company2._id}`)
    .set('Authorization', `Bearer ${c1Token}`);
  assert.equal(forbiddenGet.status, 403);

  const forbiddenPut = await request(app)
    .put(`/api/v1/companies/${company1._id}`)
    .set('Authorization', `Bearer ${c1Token}`)
    .send({ phone: '+91-9999999999' });
  assert.equal(forbiddenPut.status, 403);

  const { User, RefreshToken } = getMasterModels();
  await RefreshToken.deleteMany({ userId: c1AdminRes.body.data._id });
  await User.findByIdAndDelete(c1AdminRes.body.data._id);
});

test('3. Users & Granular Permission Matrix APIs', async () => {
  const tag = uid();
  const company1 = companies[0];
  const headers = {
    Authorization: `Bearer ${superAdminToken}`,
    'x-company-id': String(company1._id)
  };

  // Role template endpoint
  const tplRes = await request(app)
    .get('/api/v1/users/role-template/MANAGER')
    .set(headers);
  assert.equal(tplRes.status, 200);
  assert.equal(tplRes.body.data.leads.assign, true);

  // Create Company Admin for Company 1
  const adminRes = await request(app)
    .post('/api/v1/users')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      loginId: `admin_${tag}`,
      name: 'Unit 1 Admin',
      password: 'Password@123',
      role: 'COMPANY_ADMIN',
      assignedCompanyIds: [String(company1._id)]
    });
  assert.equal(adminRes.status, 201);
  const adminId = adminRes.body.data._id;

  const adminLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ loginId: `admin_${tag}`, password: 'Password@123' });
  const adminToken = adminLogin.body.data.accessToken;

  // Company Admin CANNOT create another COMPANY_ADMIN or SUPER_ADMIN -> 403
  const illegalRole = await request(app)
    .post('/api/v1/users')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      loginId: `bad_role_${tag}`,
      name: 'Illegal Admin',
      password: 'Password@123',
      role: 'COMPANY_ADMIN'
    });
  assert.equal(illegalRole.status, 403);

  // Company Admin creates a Sales Employee
  const empRes = await request(app)
    .post('/api/v1/users')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      loginId: `emp_${tag}`,
      name: 'Unit 1 Sales Rep',
      password: 'Password@123',
      role: 'SALES_EMPLOYEE'
    });
  assert.equal(empRes.status, 201);
  const empId = empRes.body.data._id;

  // List users, list company-employees, get user by id
  const listRes = await request(app)
    .get('/api/v1/users')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(listRes.status, 200);

  const compEmpRes = await request(app)
    .get('/api/v1/users/company-employees')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(compEmpRes.status, 200);
  assert.ok(compEmpRes.body.data.some((e) => String(e._id) === String(empId)));

  const getUserRes = await request(app)
    .get(`/api/v1/users/${empId}`)
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(getUserRes.status, 200);

  // Update permissions matrix: grant reports.view=true, reports.export=false
  const permRes = await request(app)
    .patch(`/api/v1/users/${empId}/permissions`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      permissions: {
        reports: { view: true, export: false }
      }
    });
  assert.equal(permRes.status, 200);
  assert.equal(permRes.body.data.effectivePermissions.reports.view, true);
  assert.equal(permRes.body.data.effectivePermissions.reports.export, false);

  // Verify updated permission takes effect immediately on APIs
  const empLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ loginId: `emp_${tag}`, password: 'Password@123' });
  const empToken = empLogin.body.data.accessToken;

  const repView = await request(app)
    .get('/api/v1/reports/company')
    .set('Authorization', `Bearer ${empToken}`);
  assert.equal(repView.status, 200);

  const repExport = await request(app)
    .get('/api/v1/reports/company?format=csv')
    .set('Authorization', `Bearer ${empToken}`);
  assert.equal(repExport.status, 403);

  // Non-Super-Admin blocked from Super Admin dashboard & consolidated reports
  const saDashBlock = await request(app)
    .get('/api/v1/dashboard/super-admin')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(saDashBlock.status, 403);

  const consBlock = await request(app)
    .get('/api/v1/reports/consolidated')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(consBlock.status, 403);

  // Promote employee to MANAGER via PUT /users/:id -> verify role defaults update
  const promoteRes = await request(app)
    .put(`/api/v1/users/${empId}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ role: 'MANAGER' });
  assert.equal(promoteRes.status, 200);
  assert.equal(promoteRes.body.data.effectivePermissions.leads.assign, true);

  // Cleanup
  const { User, RefreshToken } = getMasterModels();
  await RefreshToken.deleteMany({ userId: { $in: [adminId, empId] } });
  await User.deleteMany({ _id: { $in: [adminId, empId] } });
});

test('4. All Tenant CRUD, Pipeline, FollowUps, Quotations, Orders, Dashboards & Reports APIs', async () => {
  const tag = uid();
  const company1 = companies[0];
  const headers = {
    Authorization: `Bearer ${superAdminToken}`,
    'x-company-id': String(company1._id)
  };

  // Create two employees for manual reassignment & geo rules
  const [e1Res, e2Res] = await Promise.all([
    request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        loginId: `rep1_${tag}`,
        name: 'Rep One',
        password: 'Password@123',
        role: 'SALES_EMPLOYEE',
        assignedCompanyIds: [String(company1._id)]
      }),
    request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        loginId: `rep2_${tag}`,
        name: 'Rep Two',
        password: 'Password@123',
        role: 'SALES_EMPLOYEE',
        assignedCompanyIds: [String(company1._id)]
      })
  ]);
  const emp1Id = e1Res.body.data._id;
  const emp2Id = e2Res.body.data._id;

  // Labels: POST, GET, PUT
  const labelRes = await request(app)
    .post('/api/v1/labels')
    .set(headers)
    .send({ name: `VIP_${tag}`, color: '#16A34A', description: 'Key accounts' });
  assert.equal(labelRes.status, 201);
  const labelId = labelRes.body.data._id;

  const listLabelsRes = await request(app).get('/api/v1/labels').set(headers);
  assert.equal(listLabelsRes.status, 200);

  const updLabelRes = await request(app)
    .put(`/api/v1/labels/${labelId}`)
    .set(headers)
    .send({ description: 'Updated VIP accounts' });
  assert.equal(updLabelRes.status, 200);

  // Assignment Rules: POST, GET, PUT
  const ruleRes = await request(app)
    .post('/api/v1/assignment-rules')
    .set(headers)
    .send({ state: 'Gujarat', city: 'Vadodara', assignedTo: emp1Id });
  assert.equal(ruleRes.status, 201);
  const ruleId = ruleRes.body.data._id;

  const listRulesRes = await request(app).get('/api/v1/assignment-rules').set(headers);
  assert.equal(listRulesRes.status, 200);

  const updRuleRes = await request(app)
    .put(`/api/v1/assignment-rules/${ruleId}`)
    .set(headers)
    .send({ priority: 2 });
  assert.equal(updRuleRes.status, 200);

  // Contacts: POST (stays in Contacts, never auto-creates Lead) -> Convert via Lead creation
  const contactRes = await request(app)
    .post('/api/v1/contacts')
    .set(headers)
    .send({
      companyName: `Baroda Plastics ${tag}`,
      contactPerson: 'Nilesh Joshi',
      designation: 'Purchase Head',
      countryCode: '+91',
      mobileNumbers: [
        { countryCode: '+91', number: '9825112233' },
        { countryCode: '+91', number: '9825112299' }
      ],
      additionalContacts: [
        {
          name: 'Ramesh Shah',
          designation: 'Plant Manager',
          mobileNumbers: [{ countryCode: '+91', number: '9825112244' }],
          email: 'ramesh@barodaplastics.test'
        }
      ],
      website: 'www.barodaplastics.test',
      address: 'Plot 12, Makarpura GIDC',
      sameAsCompanyAddress: true,
      city: 'Vadodara',
      state: 'Gujarat',
      country: 'India',
      industryType: 'Pipe & Profile Extrusion',
      sourceDetails: ['IndiaMART', 'Mumbai Exhibition'],
      labelIds: [labelId],
      notes: 'Directory note sample'
    });
  assert.equal(contactRes.status, 201);
  assert.equal(contactRes.body.data.status, 'NEW');
  assert.equal(contactRes.body.data.convertedLeadId, null);
  assert.ok(/^\d+$/.test(String(contactRes.body.data.contactNumber || '')));
  assert.equal(contactRes.body.data.designation, 'Purchase Head');
  assert.equal(contactRes.body.data.factoryAddress, 'Plot 12, Makarpura GIDC');
  assert.equal(contactRes.body.data.additionalContacts.length, 1);
  assert.deepEqual(contactRes.body.data.sourceDetails, ['IndiaMART', 'Mumbai Exhibition']);
  const contactId = contactRes.body.data._id;

  // Same mobile number MUST be rejected with 409 Conflict
  const dupPhoneRes = await request(app)
    .post('/api/v1/contacts')
    .set(headers)
    .send({
      companyName: `Duplicate Check Co ${tag}`,
      contactPerson: 'Someone Else',
      mobileNumber: '+91 98251 12233'
    });
  assert.equal(dupPhoneRes.status, 409);

  // Additional contact person phone MUST also fail duplicate check (409)
  const dupAddPhoneRes = await request(app)
    .post('/api/v1/contacts')
    .set(headers)
    .send({
      companyName: `Duplicate Add Co ${tag}`,
      contactPerson: 'Other Person',
      mobileNumber: '9825112244'
    });
  assert.equal(dupAddPhoneRes.status, 409);

  // Check-phone endpoint returns duplicate: true
  const checkPhoneRes = await request(app)
    .post('/api/v1/contacts/check-phone')
    .set(headers)
    .send({ countryCode: '+91', number: '9825112233' });
  assert.equal(checkPhoneRes.status, 200);
  assert.equal(checkPhoneRes.body.data.duplicate, true);
  assert.equal(checkPhoneRes.body.data.hardBlock, true);

  // Check-duplicate detects matching name (soft warning) + matching phone (hard block) & ignores self when excluded
  const checkDupRes = await request(app)
    .post('/api/v1/contacts/check-duplicate')
    .set(headers)
    .send({
      companyName: `  baroda plastics ${tag}  `,
      contactPerson: 'nilesh joshi',
      countryCode: '+91',
      number: '9825112233'
    });
  assert.equal(checkDupRes.status, 200);
  assert.equal(checkDupRes.body.data.phoneDuplicate, true);
  assert.equal(checkDupRes.body.data.phoneHardBlock, true);
  assert.equal(checkDupRes.body.data.companyNameDuplicate, true);
  assert.equal(checkDupRes.body.data.companyNameSoftWarning, true);
  assert.equal(checkDupRes.body.data.contactPersonDuplicate, true);
  assert.equal(checkDupRes.body.data.contactPersonSoftWarning, true);

  const checkDupSelfRes = await request(app)
    .post('/api/v1/contacts/check-duplicate')
    .set(headers)
    .send({
      companyName: `Baroda Plastics ${tag}`,
      contactPerson: 'Nilesh Joshi',
      countryCode: '+91',
      number: '9825112233',
      excludeContactId: contactId
    });
  assert.equal(checkDupSelfRes.status, 200);
  assert.equal(checkDupSelfRes.body.data.phoneDuplicate, false);
  assert.equal(checkDupSelfRes.body.data.companyNameDuplicate, false);
  assert.equal(checkDupSelfRes.body.data.contactPersonDuplicate, false);

  // Duplicate Company Name / Contact Person with a DIFFERENT mobile number MUST still save (201)
  const dupNameAllowRes = await request(app)
    .post('/api/v1/contacts')
    .set(headers)
    .send({
      companyName: `Baroda Plastics ${tag}`,
      contactPerson: 'Nilesh Joshi',
      mobileNumber: '9825199001'
    });
  assert.equal(dupNameAllowRes.status, 201);
  await request(app).delete(`/api/v1/contacts/${dupNameAllowRes.body.data._id}`).set(headers);

  // Contact options + custom option add
  const optRes = await request(app).get('/api/v1/contacts/options').set(headers);
  assert.equal(optRes.status, 200);
  assert.ok(Array.isArray(optRes.body.data.sources));
  assert.ok(Array.isArray(optRes.body.data.industries));

  // Filter by sourceDetail & export CSV
  const srcFilterRes = await request(app)
    .get('/api/v1/contacts?sourceDetail=Mumbai%20Exhibition&industryType=Pipe')
    .set(headers);
  assert.equal(srcFilterRes.status, 200);
  assert.ok(srcFilterRes.body.data.some((c) => String(c._id) === String(contactId)));

  const csvExportRes = await request(app)
    .get('/api/v1/contacts/export?sourceDetail=Mumbai%20Exhibition')
    .set(headers);
  assert.equal(csvExportRes.status, 200);
  assert.ok(String(csvExportRes.text).includes('Customer No.'));
  assert.ok(String(csvExportRes.text).includes('Purchase Head'));

  const unconvertedRes = await request(app)
    .get('/api/v1/contacts?unconvertedOnly=true')
    .set(headers);
  assert.equal(unconvertedRes.status, 200);
  assert.ok(unconvertedRes.body.data.some((c) => String(c._id) === String(contactId)));

  // Contacts Bulk Phone Sync: generate signed QR link & download multi-contact .vcf
  const syncLinkRes = await request(app)
    .post('/api/v1/contacts/phone-sync-link')
    .set(headers)
    .send({ mode: 'unsynced' });
  assert.equal(syncLinkRes.status, 200);
  assert.ok(syncLinkRes.body.data.count >= 1);
  assert.ok(syncLinkRes.body.data.downloadPath.includes('/api/v1/contacts/phone-sync/'));

  const vcfDownloadRes = await request(app).get(syncLinkRes.body.data.downloadPath);
  assert.equal(vcfDownloadRes.status, 200);
  assert.ok(String(vcfDownloadRes.headers['content-type'] || '').includes('text/vcard'));
  assert.ok(vcfDownloadRes.text.includes('BEGIN:VCARD'));
  assert.ok(vcfDownloadRes.text.includes('Nilesh Joshi'));
  assert.ok(vcfDownloadRes.text.includes('9825112233'));

  const afterSyncContactRes = await request(app).get(`/api/v1/contacts/${contactId}`).set(headers);
  assert.equal(afterSyncContactRes.status, 200);
  assert.equal(afterSyncContactRes.body.data.isSyncedByMe, true);

  // Leads: POST from Contact alone (Contact fields auto-filled & locked), Next FollowUp auto-schedules
  const nextFollowUpIso = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
  const leadRes = await request(app)
    .post('/api/v1/leads')
    .set(headers)
    .send({
      contactId,
      source: 'IndiaMART',
      status: 'Contacted',
      remarks: 'Requires 65mm twin-screw pipe extrusion quote',
      nextFollowUpDate: nextFollowUpIso,
      labelIds: [labelId]
    });
  assert.equal(leadRes.status, 201);
  const leadId = leadRes.body.data._id;
  assert.equal(String(leadRes.body.data.contactId?._id || leadRes.body.data.contactId), String(contactId));
  assert.ok(/^\d+$/.test(String(leadRes.body.data.leadNumber || '')));
  assert.equal(leadRes.body.data.customerOrCompanyName, `Baroda Plastics ${tag}`);
  assert.equal(leadRes.body.data.mobileNumber, '9825112233');
  assert.ok(Array.isArray(leadRes.body.data.followUps) && leadRes.body.data.followUps.length >= 1);

  // Attempting to alter Contact mobileNumber via PUT /leads/:id MUST be blocked by Read-Only Contact lock
  const lockCheckRes = await request(app)
    .put(`/api/v1/leads/${leadId}`)
    .set(headers)
    .send({
      mobileNumber: '9999900000',
      remarks: 'Updated enquiry description cleanly'
    });
  assert.equal(lockCheckRes.status, 200);
  assert.equal(lockCheckRes.body.data.mobileNumber, '9825112233');
  assert.equal(lockCheckRes.body.data.remarks, 'Updated enquiry description cleanly');

  const leadSourcesRes = await request(app).get('/api/v1/leads/sources').set(headers);
  assert.equal(leadSourcesRes.status, 200);
  assert.ok(Array.isArray(leadSourcesRes.body.data) && leadSourcesRes.body.data.length > 0);

  const convertedContactRes = await request(app).get(`/api/v1/contacts/${contactId}`).set(headers);
  assert.equal(convertedContactRes.status, 200);
  assert.equal(convertedContactRes.body.data.status, 'CONVERTED_TO_LEAD');
  assert.equal(
    String(convertedContactRes.body.data.convertedLeadId?._id || convertedContactRes.body.data.convertedLeadId),
    String(leadId)
  );

  const pipelineRes = await request(app).get('/api/v1/leads/pipeline').set(headers);
  assert.equal(pipelineRes.status, 200);
  assert.ok(Array.isArray(pipelineRes.body.data['Assigned']));

  const getLeadRes = await request(app).get(`/api/v1/leads/${leadId}`).set(headers);
  assert.equal(getLeadRes.status, 200);

  const statusRes = await request(app)
    .patch(`/api/v1/leads/${leadId}/status`)
    .set(headers)
    .send({ status: 'Interested', remark: 'Requested catalog' });
  assert.equal(statusRes.status, 200);
  assert.equal(statusRes.body.data.status, 'Interested');

  const assignLeadRes = await request(app)
    .patch(`/api/v1/leads/${leadId}/assign`)
    .set(headers)
    .send({ assignedTo: emp2Id, remark: 'Reassigned to Rep Two' });
  assert.equal(assignLeadRes.status, 200);
  assert.equal(String(assignLeadRes.body.data.assignedTo), String(emp2Id));

  const remarkRes = await request(app)
    .post(`/api/v1/leads/${leadId}/remarks`)
    .set(headers)
    .send({ remark: 'Customer prefers 500kg batch' });
  assert.equal(remarkRes.status, 201);

  // Customers: POST, GET, GET :id, PUT :id, PATCH assign
  const custRes = await request(app)
    .post('/api/v1/customers')
    .set(headers)
    .send({
      customerName: `Direct Customer ${tag}`,
      contactPerson: 'Amit Mehta',
      mobileNumber: '9825998877',
      city: 'Mumbai',
      state: 'Maharashtra',
      gstNumber: '27AAACA1234A1Z5',
      labelIds: [labelId]
    });
  assert.equal(custRes.status, 201);
  const customerId = custRes.body.data._id;

  const listCustRes = await request(app).get('/api/v1/customers').set(headers);
  assert.equal(listCustRes.status, 200);

  const getCustRes = await request(app).get(`/api/v1/customers/${customerId}`).set(headers);
  assert.equal(getCustRes.status, 200);

  const updCustRes = await request(app)
    .put(`/api/v1/customers/${customerId}`)
    .set(headers)
    .send({ remarks: 'Key Maharashtra buyer' });
  assert.equal(updCustRes.status, 200);

  const assignCustRes = await request(app)
    .patch(`/api/v1/customers/${customerId}/assign`)
    .set(headers)
    .send({ assignedTo: emp2Id });
  assert.equal(assignCustRes.status, 200);

  // Follow-ups: POST, GET (buckets + calendar), PUT, PATCH complete + Lead Pipeline sync
  const scheduledDate = new Date(Date.now() + 600000);
  const fuMonth = scheduledDate.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 7);
  const fuDateKey = scheduledDate.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

  const fuRes = await request(app)
    .post('/api/v1/follow-ups')
    .set(headers)
    .send({
      leadId,
      customerId,
      assignedTo: emp2Id,
      scheduledAt: scheduledDate.toISOString(),
      reminderNote: 'Call for quotation feedback'
    });
  assert.equal(fuRes.status, 201);
  const followUpId = fuRes.body.data._id;

  const fuToday = await request(app).get('/api/v1/follow-ups?bucket=today').set(headers);
  assert.equal(fuToday.status, 200);

  const fuCalendar = await request(app)
    .get(`/api/v1/follow-ups/calendar?month=${fuMonth}`)
    .set(headers);
  assert.equal(fuCalendar.status, 200);
  assert.ok(fuCalendar.body.data.byDate[fuDateKey]?.total >= 1);
  const emp2TodayStat = (fuCalendar.body.data.todayEmployeeCounts || []).find(
    (e) => String(e.userId) === String(emp2Id)
  );
  assert.ok(emp2TodayStat && emp2TodayStat.total >= 1);
  const emp2MonthStat = (fuCalendar.body.data.monthEmployeeCounts || []).find(
    (e) => String(e.userId) === String(emp2Id)
  );
  assert.ok(emp2MonthStat && emp2MonthStat.total >= 1);

  const fuUpd = await request(app)
    .put(`/api/v1/follow-ups/${followUpId}`)
    .set(headers)
    .send({ reminderNote: 'Updated call reminder' });
  assert.equal(fuUpd.status, 200);

  const fuComplete = await request(app)
    .patch(`/api/v1/follow-ups/${followUpId}/complete`)
    .set(headers)
    .send({
      outcomeRemarks: 'Client confirmed requirement',
      leadStatus: 'Negotiation'
    });
  assert.equal(fuComplete.status, 200);
  assert.equal(fuComplete.body.data.status, 'COMPLETED');
  assert.equal(fuComplete.body.data.leadId?.status, 'Negotiation');

  const syncedLeadRes = await request(app).get(`/api/v1/leads/${leadId}`).set(headers);
  assert.equal(syncedLeadRes.status, 200);
  assert.equal(syncedLeadRes.body.data.status, 'Negotiation');

  // Products: POST (with structured subSections), GET, GET :id, PUT
  const prodRes = await request(app)
    .post('/api/v1/products')
    .set(headers)
    .send({
      name: `65MM PLAIN SCREW BARREL SET ${tag}`,
      sku: `SKU-LDPE-${tag}`,
      hsnCode: '8477',
      subSections: [
        {
          heading: 'SCREW',
          specs: [
            { label: 'Screw Design', value: 'Plain Universal Design' },
            { label: 'Application', value: 'For PVC' },
            { label: 'Raw Material', value: 'EN41B' }
          ]
        }
      ],
      basePrice: 200,
      gstRate: 18
    });
  assert.equal(prodRes.status, 201);
  assert.equal(prodRes.body.data.subSections?.length, 1);
  const productId = prodRes.body.data._id;

  const listProdRes = await request(app).get('/api/v1/products').set(headers);
  assert.equal(listProdRes.status, 200);

  const getProdRes = await request(app).get(`/api/v1/products/${productId}`).set(headers);
  assert.equal(getProdRes.status, 200);

  const updProdRes = await request(app)
    .put(`/api/v1/products/${productId}`)
    .set(headers)
    .send({ basePrice: 250 });
  assert.equal(updProdRes.status, 200);

  // Technical Spec Presets & Payment Terms (Module 4)
  const listPresetsRes = await request(app).get('/api/v1/products/spec-presets').set(headers);
  assert.equal(listPresetsRes.status, 200);
  assert.ok(Array.isArray(listPresetsRes.body.data));
  assert.ok(listPresetsRes.body.data.length >= 1);

  const customPresetTitle = `65MM BARRIER SCREW ${tag}`;
  const createPresetRes = await request(app)
    .post('/api/v1/products/spec-presets')
    .set(headers)
    .send({
      title: customPresetTitle,
      category: 'Screw',
      hsnCode: '8477',
      subSections: [
        {
          heading: 'SCREW',
          specs: [{ label: 'Diameter', value: '65 MM' }]
        }
      ]
    });
  assert.equal(createPresetRes.status, 201);
  assert.equal(createPresetRes.body.data.title, customPresetTitle);

  const listTermsRes = await request(app).get('/api/v1/products/payment-terms').set(headers);
  assert.equal(listTermsRes.status, 200);
  assert.ok(Array.isArray(listTermsRes.body.data));
  assert.ok(listTermsRes.body.data.length >= 1);

  const customTerm = `40% Advance along with PO, 60% against inspection (${tag})`;
  const createTermRes = await request(app)
    .post('/api/v1/products/payment-terms')
    .set(headers)
    .send({ label: customTerm });
  assert.equal(createTermRes.status, 201);

  const verifyTermsRes = await request(app).get('/api/v1/products/payment-terms').set(headers);
  assert.equal(verifyTermsRes.status, 200);
  assert.ok(verifyTermsRes.body.data.includes(customTerm));

  // Quotations: POST (Inter-state Gujarat -> Maharashtra => IGST), GET, GET :id, PUT, PATCH approve, Re-Quote RE-1
  const quoteRes = await request(app)
    .post('/api/v1/quotations')
    .set(headers)
    .send({
      leadId,
      customerId,
      customRefNo: `VP/TEST/${tag}`,
      items: [
        {
          productId,
          productName: `65MM PLAIN SCREW BARREL SET ${tag}`,
          subSections: [
            {
              heading: 'SCREW',
              specs: [{ label: 'Screw Design', value: 'Plain Universal Design' }]
            }
          ],
          quantity: 4,
          unitPrice: 250,
          gstRate: 18
        }
      ]
    });
  assert.equal(quoteRes.status, 201);
  assert.equal(quoteRes.body.data.isInterState, true);
  assert.equal(quoteRes.body.data.totalIgst, 180);
  assert.equal(quoteRes.body.data.grandTotal, 1180);
  assert.equal(quoteRes.body.data.items[0].subSections?.[0]?.heading, 'SCREW');
  const quotationId = quoteRes.body.data._id;

  // Create Re-Quotation (RE-1) linked to parent quotation
  const revQuoteRes = await request(app)
    .post('/api/v1/quotations')
    .set(headers)
    .send({
      parentQuotationId: quotationId,
      leadId,
      customerId,
      items: [
        {
          productId,
          productName: `65MM PLAIN SCREW BARREL SET ${tag}`,
          subSections: [
            {
              heading: 'SCREW',
              specs: [{ label: 'Screw Design', value: 'Plain Universal Design' }]
            }
          ],
          quantity: 4,
          unitPrice: 250,
          gstRate: 18
        }
      ]
    });
  assert.equal(revQuoteRes.status, 201);
  assert.equal(revQuoteRes.body.data.revisionNumber, 1);
  assert.ok(revQuoteRes.body.data.quotationNumber.endsWith('-RE1'));
  assert.equal(revQuoteRes.body.data.customRefNo, `VP/TEST/${tag}/RE-1`);
  const revQuotationId = revQuoteRes.body.data._id;

  const revPdfRes = await request(app).get(`/api/v1/quotations/${revQuotationId}/pdf`).set(headers);
  assert.equal(revPdfRes.status, 200);
  const pdfRaw = Buffer.isBuffer(revPdfRes.body)
    ? revPdfRes.body.toString('latin1')
    : String(revPdfRes.text || '');
  const pdfPageCount = (pdfRaw.match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
  assert.equal(pdfPageCount, 2);

  // Create Balance PI (/BAL) with showDiscount=false and Advance Received=500
  const balQuoteRes = await request(app)
    .post('/api/v1/quotations')
    .set(headers)
    .send({
      parentQuotationId: quotationId,
      revisionType: 'BALANCE_PI',
      leadId,
      customerId: null,
      showDiscount: false,
      receivedAmount: 500,
      items: [
        {
          productId,
          productName: `65MM PLAIN SCREW BARREL SET ${tag}`,
          quantity: 4,
          unitPrice: 250,
          discountPercent: 15,
          gstRate: 18
        }
      ]
    });
  assert.equal(balQuoteRes.status, 201);
  assert.equal(balQuoteRes.body.data.revisionType, 'BALANCE_PI');
  assert.ok(balQuoteRes.body.data.quotationNumber.endsWith('/BAL'));
  assert.equal(balQuoteRes.body.data.customRefNo, `VP/TEST/${tag}/BAL`);
  assert.equal(balQuoteRes.body.data.showDiscount, false);
  assert.equal(balQuoteRes.body.data.items[0].discountPercent, 0);
  assert.equal(balQuoteRes.body.data.receivedAmount, 500);
  assert.equal(balQuoteRes.body.data.balanceAmount, 680);
  const balQuotationId = balQuoteRes.body.data._id;

  const balPdfRes = await request(app).get(`/api/v1/quotations/${balQuotationId}/pdf`).set(headers);
  assert.equal(balPdfRes.status, 200);

  const listQuoteRes = await request(app).get('/api/v1/quotations').set(headers);
  assert.equal(listQuoteRes.status, 200);

  const getQuoteRes = await request(app).get(`/api/v1/quotations/${quotationId}`).set(headers);
  assert.equal(getQuoteRes.status, 200);

  const updQuoteRes = await request(app)
    .put(`/api/v1/quotations/${quotationId}`)
    .set(headers)
    .send({ notes: 'Delivery within 7 working days' });
  assert.equal(updQuoteRes.status, 200);

  const approveQuoteRes = await request(app)
    .patch(`/api/v1/quotations/${quotationId}/approve`)
    .set(headers);
  assert.equal(approveQuoteRes.status, 200);
  assert.equal(approveQuoteRes.body.data.status, 'APPROVED');

  // Orders: POST from quotation, GET list, GET :id, PATCH status
  const orderRes = await request(app)
    .post('/api/v1/orders')
    .set(headers)
    .send({ quotationId, assignedTo: emp2Id });
  assert.equal(orderRes.status, 201);
  const orderId = orderRes.body.data._id;

  const listOrdRes = await request(app).get('/api/v1/orders').set(headers);
  assert.equal(listOrdRes.status, 200);

  const getOrdRes = await request(app).get(`/api/v1/orders/${orderId}`).set(headers);
  assert.equal(getOrdRes.status, 200);

  const updOrdRes = await request(app)
    .patch(`/api/v1/orders/${orderId}/status`)
    .set(headers)
    .send({ orderStatus: 'IN_PRODUCTION', remarks: 'Batch #1 started' });
  assert.equal(updOrdRes.status, 200);
  assert.equal(updOrdRes.body.data.orderStatus, 'IN_PRODUCTION');

  // Deleting customer with active quotation/order MUST fail with 409
  const blockedCustDel = await request(app).delete(`/api/v1/customers/${customerId}`).set(headers);
  assert.equal(blockedCustDel.status, 409);

  // Dashboards (Employee, Company, Super Admin)
  const empLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ loginId: `rep2_${tag}`, password: 'Password@123' });
  const emp2Token = empLogin.body.data.accessToken;

  const empDashRes = await request(app)
    .get('/api/v1/dashboard/employee')
    .set('Authorization', `Bearer ${emp2Token}`);
  assert.equal(empDashRes.status, 200);
  assert.ok(empDashRes.body.data.assignedLeadsCount >= 1);

  const compDashRes = await request(app).get('/api/v1/dashboard/company').set(headers);
  assert.equal(compDashRes.status, 200);

  const saDashRes = await request(app)
    .get('/api/v1/dashboard/super-admin')
    .set('Authorization', `Bearer ${superAdminToken}`);
  assert.equal(saDashRes.status, 200);

  // Reports (Company JSON/CSV, Employees JSON/CSV, Consolidated JSON/CSV)
  const [repEmpJson, repEmpCsv, repConsJson, repConsCsv] = await Promise.all([
    request(app).get('/api/v1/reports/employees').set(headers),
    request(app).get('/api/v1/reports/employees?format=csv').set(headers),
    request(app)
      .get('/api/v1/reports/consolidated')
      .set('Authorization', `Bearer ${superAdminToken}`),
    request(app)
      .get('/api/v1/reports/consolidated?format=csv')
      .set('Authorization', `Bearer ${superAdminToken}`)
  ]);
  assert.equal(repEmpJson.status, 200);
  assert.equal(repEmpCsv.status, 200);
  assert.ok(repEmpCsv.text.includes('Employee Name'));
  assert.equal(repConsJson.status, 200);
  assert.equal(repConsCsv.status, 200);
  assert.ok(repConsCsv.text.includes('Company Name'));

  // Extended Executive Reports: Pipeline & Sources, Products, Customers, Account Statement, Branded PDF Exports
  const [
    repPipelineRes,
    repPipelineCsv,
    repProductsRes,
    repCustomersRes,
    repCustStatementRes,
    repPdfCompany,
    repPdfStatement,
    repPdfConsolidated
  ] = await Promise.all([
    request(app).get('/api/v1/reports/pipeline-sources').set(headers),
    request(app).get('/api/v1/reports/pipeline-sources?format=csv').set(headers),
    request(app).get('/api/v1/reports/products').set(headers),
    request(app).get('/api/v1/reports/customers').set(headers),
    request(app).get(`/api/v1/reports/customers?customerId=${customerId}`).set(headers),
    request(app).get('/api/v1/reports/export/pdf?reportType=company').set(headers),
    request(app)
      .get(`/api/v1/reports/export/pdf?reportType=customer-statement&customerId=${customerId}`)
      .set(headers),
    request(app)
      .get('/api/v1/reports/export/pdf?reportType=consolidated')
      .set('Authorization', `Bearer ${superAdminToken}`)
  ]);
  assert.equal(repPipelineRes.status, 200);
  assert.ok(Array.isArray(repPipelineRes.body.data.stages));
  assert.equal(repPipelineCsv.status, 200);
  assert.ok(repPipelineCsv.text.includes('Lead Source'));
  assert.equal(repProductsRes.status, 200);
  assert.ok(Array.isArray(repProductsRes.body.data.products));
  assert.equal(repCustomersRes.status, 200);
  assert.ok(Array.isArray(repCustomersRes.body.data.customers));
  assert.equal(repCustStatementRes.status, 200);
  assert.ok(repCustStatementRes.body.data.statement?.customer);
  for (const pdfResp of [repPdfCompany, repPdfStatement, repPdfConsolidated]) {
    assert.equal(pdfResp.status, 200);
    assert.equal(pdfResp.headers['content-type'], 'application/pdf');
    assert.ok(Buffer.from(pdfResp.body).toString('utf8', 0, 5).startsWith('%PDF-'));
  }

  // Contacts Multi-Source & Exhibition Reports (Module 6)
  const [repContactsAll, repContactsAny, repContactsCsv, repContactsPdf] = await Promise.all([
    request(app)
      .get('/api/v1/reports/contacts?sourceDetails=IndiaMART,Mumbai%20Exhibition&matchMode=all')
      .set(headers),
    request(app)
      .get('/api/v1/reports/contacts?sourceDetails=Mumbai%20Exhibition,Tamil%20Nadu&matchMode=any')
      .set(headers),
    request(app)
      .get('/api/v1/reports/contacts?format=csv&sourceDetails=Mumbai%20Exhibition')
      .set(headers),
    request(app)
      .get('/api/v1/reports/export/pdf?reportType=contacts&sourceDetails=Mumbai%20Exhibition')
      .set(headers)
  ]);
  assert.equal(repContactsAll.status, 200);
  assert.ok(repContactsAll.body.data.summary.totalContacts >= 1);
  assert.ok(
    (repContactsAll.body.data.contacts || []).some(
      (c) => String(c._id) === String(contactId)
    )
  );
  assert.equal(repContactsAny.status, 200);
  assert.ok(
    (repContactsAny.body.data.contacts || []).some(
      (c) => String(c._id) === String(contactId)
    )
  );
  assert.equal(repContactsCsv.status, 200);
  assert.ok(repContactsCsv.text.includes('Source / Exhibition Tags'));
  assert.equal(repContactsPdf.status, 200);
  assert.equal(repContactsPdf.headers['content-type'], 'application/pdf');
  assert.ok(Buffer.from(repContactsPdf.body).toString('utf8', 0, 5).startsWith('%PDF-'));

  // Cleanup all test records
  const { Order } = getTenantModels(company1.dbName);
  await Order.findByIdAndDelete(orderId);
  await request(app).delete(`/api/v1/quotations/${balQuotationId}`).set(headers);
  await request(app).delete(`/api/v1/quotations/${revQuotationId}`).set(headers);
  await request(app).delete(`/api/v1/quotations/${quotationId}`).set(headers);
  await request(app).delete(`/api/v1/follow-ups/${followUpId}`).set(headers);
  await request(app).delete(`/api/v1/leads/${leadId}`).set(headers);
  await request(app).delete(`/api/v1/contacts/${contactId}`).set(headers);
  await request(app).delete(`/api/v1/customers/${customerId}`).set(headers);
  await request(app).delete(`/api/v1/products/${productId}`).set(headers);
  await request(app).delete(`/api/v1/assignment-rules/${ruleId}`).set(headers);
  await request(app).delete(`/api/v1/labels/${labelId}`).set(headers);

  const { User, RefreshToken } = getMasterModels();
  await RefreshToken.deleteMany({ userId: { $in: [emp1Id, emp2Id] } });
  await User.deleteMany({ _id: { $in: [emp1Id, emp2Id] } });
});

test('5. Security Hardening: Approval bypass block, FollowUp reassign block, Direct Order, 400/404 handling', async () => {
  const tag = uid();
  const company1 = companies[0];
  const saHeaders = {
    Authorization: `Bearer ${superAdminToken}`,
    'x-company-id': String(company1._id)
  };

  // Invalid ObjectId -> 400 CastError
  const castErrRes = await request(app).get('/api/v1/leads/not-an-object-id').set(saHeaders);
  assert.equal(castErrRes.status, 400);

  // Unknown route -> 404
  const notFoundRes = await request(app).get('/api/v1/non-existent-route').set(saHeaders);
  assert.equal(notFoundRes.status, 404);

  // Create Sales Employee without quotations.approve
  const empRes = await request(app)
    .post('/api/v1/users')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      loginId: `sec_emp_${tag}`,
      name: 'Security Check Rep',
      password: 'Password@123',
      role: 'SALES_EMPLOYEE',
      assignedCompanyIds: [String(company1._id)]
    });
  assert.equal(empRes.status, 201);
  const empId = empRes.body.data._id;

  const empLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ loginId: `sec_emp_${tag}`, password: 'Password@123' });
  const empHeaders = {
    Authorization: `Bearer ${empLogin.body.data.accessToken}`,
    'x-company-id': String(company1._id)
  };

  // Create customer, follow-up, and quotation as Sales Employee
  const custRes = await request(app)
    .post('/api/v1/customers')
    .set(empHeaders)
    .send({
      customerName: `Sec Customer ${tag}`,
      contactPerson: 'Raju Bhai',
      mobileNumber: '9876500001',
      city: 'Ahmedabad',
      state: 'Gujarat'
    });
  assert.equal(custRes.status, 201);
  const customerId = custRes.body.data._id;

  const fuRes = await request(app)
    .post('/api/v1/follow-ups')
    .set(empHeaders)
    .send({
      customerId,
      scheduledAt: new Date(Date.now() + 3600000).toISOString(),
      reminderNote: 'Follow up check'
    });
  assert.equal(fuRes.status, 201);
  const followUpId = fuRes.body.data._id;

  // Sales Employee cannot reassign follow-up -> 403
  const illegalFuReassign = await request(app)
    .put(`/api/v1/follow-ups/${followUpId}`)
    .set(empHeaders)
    .send({ assignedTo: '507f1f77bcf86cd799439011' });
  assert.equal(illegalFuReassign.status, 403);

  const quoteRes = await request(app)
    .post('/api/v1/quotations')
    .set(empHeaders)
    .send({
      customerId,
      items: [{ productName: 'Direct Item', quantity: 2, unitPrice: 500, gstRate: 18 }]
    });
  assert.equal(quoteRes.status, 201);
  const quotationId = quoteRes.body.data._id;

  // Sales Employee cannot self-approve via PUT /quotations/:id -> 403
  const illegalApprove = await request(app)
    .put(`/api/v1/quotations/${quotationId}`)
    .set(empHeaders)
    .send({ status: 'APPROVED' });
  assert.equal(illegalApprove.status, 403);

  // Central Office WhatsApp permission checks (status readable by all; QR connect Admin/SuperAdmin only)
  const empWaStatus = await request(app).get('/api/v1/whatsapp/status').set(empHeaders);
  assert.equal(empWaStatus.status, 200);
  assert.equal(empWaStatus.body.data.central, true);
  assert.equal(empWaStatus.body.data.canManageConnection, false);

  const empWaConnect = await request(app).post('/api/v1/whatsapp/connect').set(empHeaders);
  assert.equal(empWaConnect.status, 403);

  const saWaStatus = await request(app).get('/api/v1/whatsapp/status').set(saHeaders);
  assert.equal(saWaStatus.status, 200);
  assert.equal(saWaStatus.body.data.central, true);
  assert.equal(saWaStatus.body.data.canManageConnection, true);

  // Direct Order creation without quotationId (as Super Admin)
  const directOrdRes = await request(app)
    .post('/api/v1/orders')
    .set(saHeaders)
    .send({
      customerId,
      items: [{ productName: 'Direct Pipe', quantity: 5, unitPrice: 100, gstRate: 18 }]
    });
  assert.equal(directOrdRes.status, 201);
  assert.equal(directOrdRes.body.data.grandTotal, 590);
  const directOrderId = directOrdRes.body.data._id;

  // Cleanup
  const { Order } = getTenantModels(company1.dbName);
  await Order.findByIdAndDelete(directOrderId);
  await request(app).delete(`/api/v1/quotations/${quotationId}`).set(saHeaders);
  await request(app).delete(`/api/v1/follow-ups/${followUpId}`).set(saHeaders);
  await request(app).delete(`/api/v1/customers/${customerId}`).set(saHeaders);
  const { User, RefreshToken } = getMasterModels();
  await RefreshToken.deleteMany({ userId: empId });
  await User.findByIdAndDelete(empId);
});

test('6. Direct Lead-Only Quotation -> PDF -> Order auto-customer conversion + empty recipient guard', async () => {
  const company1 = companies[0];
  const headers = {
    Authorization: `Bearer ${superAdminToken}`,
    'x-company-id': String(company1._id)
  };

  // Creating a quotation with neither customerId nor leadId must fail with 400
  const missingTargetRes = await request(app)
    .post('/api/v1/quotations')
    .set(headers)
    .send({
      items: [{ productName: 'Extruder Die', quantity: 1, unitPrice: 1000, gstRate: 18 }]
    });
  assert.equal(missingTargetRes.status, 400);

  // Create a Lead (not yet converted to Customer)
  const leadRes = await request(app)
    .post('/api/v1/leads')
    .set(headers)
    .send({
      customerOrCompanyName: 'Sunrise Polyfilms Pvt Ltd',
      contactPerson: 'Mahesh Shah',
      mobileNumber: '9825098250',
      email: 'mahesh@sunrisepoly.com',
      city: 'Ahmedabad',
      state: 'Gujarat'
    });
  assert.equal(leadRes.status, 201);
  const leadId = leadRes.body.data._id;

  // Create Quotation directly for the Lead (customerId omitted)
  const leadQuoteRes = await request(app)
    .post('/api/v1/quotations')
    .set(headers)
    .send({
      leadId,
      customerId: null,
      items: [{ productName: '75MM Twin Screw Set', quantity: 1, unitPrice: 10000, gstRate: 18 }]
    });
  assert.equal(leadQuoteRes.status, 201);
  const quoteData = leadQuoteRes.body.data;
  assert.equal(quoteData.recipientType, 'LEAD');
  assert.equal(quoteData.customerId, null);
  assert.equal(String(quoteData.leadId), String(leadId));
  assert.equal(quoteData.customerSnapshot.customerName, 'Sunrise Polyfilms Pvt Ltd');
  assert.equal(quoteData.grandTotal, 11800);

  // Verify Lead PDF generation succeeds without customerId
  const pdfRes = await request(app)
    .get(`/api/v1/quotations/${quoteData._id}/pdf`)
    .set(headers);
  assert.equal(pdfRes.status, 200);
  assert.equal(pdfRes.headers['content-type'], 'application/pdf');

  // Convert Lead-only Quotation to Order -> auto-creates Customer and links both
  const orderRes = await request(app)
    .post('/api/v1/orders')
    .set(headers)
    .send({ quotationId: quoteData._id });
  assert.equal(orderRes.status, 201);
  assert.ok(orderRes.body.data.customerId);
  const autoCustomerId = orderRes.body.data.customerId;

  const { Order } = getTenantModels(company1.dbName);
  await Order.findByIdAndDelete(orderRes.body.data._id);
  await request(app).delete(`/api/v1/quotations/${quoteData._id}`).set(headers);
  await request(app).delete(`/api/v1/leads/${leadId}`).set(headers);
  await request(app).delete(`/api/v1/customers/${autoCustomerId}`).set(headers);
});

test('6. Geo Auto-Assignment across Contacts & Leads: Bihar rule routes both to Employee and preserves Admin + Employee visibility', async () => {
  const tag = uid();
  const company1 = companies[0];
  const adminHeaders = {
    Authorization: `Bearer ${superAdminToken}`,
    'x-company-id': String(company1._id)
  };

  // Create two sales employees in company1: Bihar rep & Gujarat rep
  const biharEmpRes = await request(app)
    .post('/api/v1/users')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      name: `Bihar Rep ${tag}`,
      loginId: `bihar_${tag}`,
      password: 'Password@123',
      role: 'SALES_EMPLOYEE',
      assignedCompanyIds: [String(company1._id)]
    });
  assert.equal(biharEmpRes.status, 201);
  const biharEmpId = biharEmpRes.body.data._id;

  const otherEmpRes = await request(app)
    .post('/api/v1/users')
    .set('Authorization', `Bearer ${superAdminToken}`)
    .send({
      name: `Other Rep ${tag}`,
      loginId: `other_${tag}`,
      password: 'Password@123',
      role: 'SALES_EMPLOYEE',
      assignedCompanyIds: [String(company1._id)]
    });
  assert.equal(otherEmpRes.status, 201);
  const otherEmpId = otherEmpRes.body.data._id;

  const [biharLoginRes, otherLoginRes] = await Promise.all([
    request(app).post('/api/v1/auth/login').send({ loginId: `bihar_${tag}`, password: 'Password@123' }),
    request(app).post('/api/v1/auth/login').send({ loginId: `other_${tag}`, password: 'Password@123' })
  ]);
  assert.equal(biharLoginRes.status, 200);
  assert.equal(otherLoginRes.status, 200);

  const biharHeaders = {
    Authorization: `Bearer ${biharLoginRes.body.data.accessToken}`,
    'x-company-id': String(company1._id)
  };
  const otherHeaders = {
    Authorization: `Bearer ${otherLoginRes.body.data.accessToken}`,
    'x-company-id': String(company1._id)
  };

  let ruleId = null;
  let fallbackRuleId = null;
  let preContactId = null;
  let preLeadId = null;
  let newContactId = null;
  let newLeadId = null;

  try {
    // 1) Create an unassigned Patna (Bihar) Contact & Lead BEFORE creating the rule
    const preContactRes = await request(app)
      .post('/api/v1/contacts')
      .set(adminHeaders)
      .send({
        companyName: `Patna PreContact ${tag}`,
        contactPerson: 'Ravi Kumar',
        mobileNumber: `99110${String(tag).slice(-5)}`,
        city: 'Patna',
        state: 'Bihar'
      });
    assert.equal(preContactRes.status, 201);
    assert.equal(preContactRes.body.data.assignedTo, null);
    preContactId = preContactRes.body.data._id;

    const preLeadRes = await request(app)
      .post('/api/v1/leads')
      .set(adminHeaders)
      .send({
        customerOrCompanyName: `Gaya PreLead ${tag}`,
        contactPerson: 'Suresh Yadav',
        mobileNumber: `99220${String(tag).slice(-5)}`,
        city: 'Patna',
        state: 'Bihar'
      });
    assert.equal(preLeadRes.status, 201);
    assert.equal(preLeadRes.body.data.assignedTo, null);
    preLeadId = preLeadRes.body.data._id;

    // 2) Create exact Patna (Bihar) Geo Rule with applyToExisting = true
    const ruleRes = await request(app)
      .post('/api/v1/assignment-rules')
      .set(adminHeaders)
      .send({
        state: 'Bihar',
        city: 'Patna',
        assignedTo: biharEmpId,
        priority: 1,
        isActive: true,
        applyToExisting: true
      });
    assert.equal(ruleRes.status, 201);
    assert.equal(ruleRes.body.data.assignedToUser?.name, `Bihar Rep ${tag}`);
    assert.equal(ruleRes.body.data.syncStats?.contactsUpdated, 1);
    assert.equal(ruleRes.body.data.syncStats?.leadsUpdated, 1);
    ruleId = ruleRes.body.data._id;

    // Create state-wide Bihar fallback rule for any city in Bihar
    const fallbackRes = await request(app)
      .post('/api/v1/assignment-rules')
      .set(adminHeaders)
      .send({
        state: 'Bihar',
        city: '',
        assignedTo: biharEmpId,
        priority: 2,
        isActive: true,
        applyToExisting: false
      });
    assert.equal(fallbackRes.status, 201);
    fallbackRuleId = fallbackRes.body.data._id;

    // 3) Check live /match endpoint for Bihar fallback
    const matchRes = await request(app)
      .get('/api/v1/assignment-rules/match')
      .query({ state: 'Bihar', city: 'Muzaffarpur' })
      .set(adminHeaders);
    assert.equal(matchRes.status, 200);
    assert.equal(matchRes.body.data.matched, true);
    assert.equal(String(matchRes.body.data.assignedTo), String(biharEmpId));

    // 4) Create NEW Contact & NEW Lead in Bihar without manual assignedTo -> auto-assigned via Geo Rule
    const newContactRes = await request(app)
      .post('/api/v1/contacts')
      .set(adminHeaders)
      .send({
        companyName: `Muzaffarpur Polymers ${tag}`,
        contactPerson: 'Amit Singh',
        mobileNumber: `99330${String(tag).slice(-5)}`,
        city: 'Muzaffarpur',
        state: 'Bihar'
      });
    assert.equal(newContactRes.status, 201);
    assert.equal(String(newContactRes.body.data.assignedTo), String(biharEmpId));
    newContactId = newContactRes.body.data._id;

    const newLeadRes = await request(app)
      .post('/api/v1/leads')
      .set(adminHeaders)
      .send({
        customerOrCompanyName: `Bhagalpur Plastics ${tag}`,
        contactPerson: 'Vikash Verma',
        mobileNumber: `99440${String(tag).slice(-5)}`,
        city: 'Bhagalpur',
        state: 'Bihar'
      });
    assert.equal(newLeadRes.status, 201);
    assert.equal(String(newLeadRes.body.data.assignedTo), String(biharEmpId));
    assert.equal(newLeadRes.body.data.assignmentMode, 'AUTO');
    newLeadId = newLeadRes.body.data._id;

    // 5) Verify Bihar Rep sees both Contacts and both Leads across list, pipeline, & employee dashboard
    const [empContactsRes, empLeadsRes, empPipelineRes, empDashRes, adminLeadsRes, otherLeadsRes] =
      await Promise.all([
        request(app).get('/api/v1/contacts').set(biharHeaders),
        request(app).get('/api/v1/leads').set(biharHeaders),
        request(app).get('/api/v1/leads/pipeline').set(biharHeaders),
        request(app).get('/api/v1/dashboard/employee').set(biharHeaders),
        request(app).get('/api/v1/leads').query({ limit: 50 }).set(adminHeaders),
        request(app).get('/api/v1/leads').set(otherHeaders)
      ]);

    assert.equal(empContactsRes.status, 200);
    const empContactIds = new Set(empContactsRes.body.data.map((c) => String(c._id)));
    assert.ok(empContactIds.has(String(preContactId)));
    assert.ok(empContactIds.has(String(newContactId)));

    assert.equal(empLeadsRes.status, 200);
    const empLeadIds = new Set(empLeadsRes.body.data.map((l) => String(l._id)));
    assert.ok(empLeadIds.has(String(preLeadId)));
    assert.ok(empLeadIds.has(String(newLeadId)));

    assert.equal(empPipelineRes.status, 200);
    const pipelineLeadIds = new Set(
      (empPipelineRes.body.data.Assigned || []).map((l) => String(l._id))
    );
    assert.ok(pipelineLeadIds.has(String(preLeadId)));
    assert.ok(pipelineLeadIds.has(String(newLeadId)));

    assert.equal(empDashRes.status, 200);
    assert.ok(empDashRes.body.data.assignedLeadsCount >= 2);
    assert.ok(empDashRes.body.data.totalContacts >= 2);

    assert.equal(adminLeadsRes.status, 200);
    const adminLeadIds = new Set(adminLeadsRes.body.data.map((l) => String(l._id)));
    assert.ok(adminLeadIds.has(String(preLeadId)));
    assert.ok(adminLeadIds.has(String(newLeadId)));

    assert.equal(otherLeadsRes.status, 200);
    const otherLeadIds = new Set(otherLeadsRes.body.data.map((l) => String(l._id)));
    assert.ok(!otherLeadIds.has(String(preLeadId)));
    assert.ok(!otherLeadIds.has(String(newLeadId)));
  } finally {
    await Promise.all([
      preLeadId ? request(app).delete(`/api/v1/leads/${preLeadId}`).set(adminHeaders) : null,
      newLeadId ? request(app).delete(`/api/v1/leads/${newLeadId}`).set(adminHeaders) : null,
      preContactId ? request(app).delete(`/api/v1/contacts/${preContactId}`).set(adminHeaders) : null,
      newContactId ? request(app).delete(`/api/v1/contacts/${newContactId}`).set(adminHeaders) : null,
      ruleId ? request(app).delete(`/api/v1/assignment-rules/${ruleId}`).set(adminHeaders) : null,
      fallbackRuleId
        ? request(app).delete(`/api/v1/assignment-rules/${fallbackRuleId}`).set(adminHeaders)
        : null
    ]);

    const { User, RefreshToken } = getMasterModels();
    await RefreshToken.deleteMany({ userId: { $in: [biharEmpId, otherEmpId] } });
    await User.deleteMany({ _id: { $in: [biharEmpId, otherEmpId] } });
  }
});

test('8. Quotation custom manual items auto-save into Products Catalog once and skip when saveToCatalog=false', async () => {
  const company1 = companies[0];
  const headers = {
    Authorization: `Bearer ${superAdminToken}`,
    'x-company-id': String(company1._id)
  };
  const tag = uid();
  const customProductTitle = `75MM Barrier Screw Set ${tag}`;
  const skippedItemTitle = `One-Time Freight Charge ${tag}`;

  let leadId = null;
  let quote1Id = null;
  let quote2Id = null;
  let createdProductId = null;

  try {
    const leadRes = await request(app)
      .post('/api/v1/leads')
      .set(headers)
      .send({
        customerOrCompanyName: `AutoCatalog Buyer ${tag}`,
        contactPerson: 'Suresh Desai',
        mobileNumber: '9825101199',
        city: 'Surat',
        state: 'Gujarat',
        source: 'Direct'
      });
    assert.equal(leadRes.status, 201);
    leadId = leadRes.body.data._id;

    // 1) Create quotation with 1 auto-saved custom item and 1 skipped item
    const quote1Res = await request(app)
      .post('/api/v1/quotations')
      .set(headers)
      .send({
        leadId,
        items: [
          {
            productId: null,
            productName: customProductTitle,
            sku: `SKU-${tag}`,
            hsnCode: '8477',
            description: 'Custom machine spec assembly',
            subSections: [
              {
                heading: 'SCREW',
                specs: [{ label: 'Diameter', value: '75mm / 32:1' }]
              }
            ],
            quantity: 1,
            unit: 'SET',
            unitPrice: 125000,
            gstRate: 18,
            saveToCatalog: true
          },
          {
            productId: null,
            productName: skippedItemTitle,
            quantity: 1,
            unit: 'Nos',
            unitPrice: 2500,
            gstRate: 18,
            saveToCatalog: false
          }
        ],
        closingNote: 'Custom closing thank you note.',
        signatoryPhone: '+91-9988776655',
        signatoryEmail: 'sales.custom@vishwakarmaplast.test',
        bankDetails: {
          bankName: 'ICICI Bank Ltd.',
          accountNumber: '123456789012',
          ifscCode: 'ICIC0000123'
        }
      });
    assert.equal(quote1Res.status, 201);
    quote1Id = quote1Res.body.data._id;
    assert.equal(quote1Res.body.data.closingNote, 'Custom closing thank you note.');
    assert.equal(quote1Res.body.data.signatoryPhone, '+91-9988776655');
    assert.equal(quote1Res.body.data.signatoryEmail, 'sales.custom@vishwakarmaplast.test');
    assert.equal(quote1Res.body.data.companySnapshot.bankDetails.bankName, 'ICICI Bank Ltd.');
    assert.equal(quote1Res.body.data.companySnapshot.bankDetails.accountNumber, '123456789012');

    const quotePdfRes = await request(app)
      .get(`/api/v1/quotations/${quote1Id}/pdf`)
      .set(headers);
    assert.equal(quotePdfRes.status, 200);
    assert.equal(quote1Res.body.data.autoAddedProducts.length, 1);
    assert.equal(quote1Res.body.data.autoAddedProducts[0].name, customProductTitle);

    createdProductId = quote1Res.body.data.items[0].productId;
    assert.ok(createdProductId);
    assert.equal(quote1Res.body.data.items[1].productId, null);

    // Verify Products Catalog lists the new product with technical specs and NOT the skipped item
    const catalogRes = await request(app)
      .get(`/api/v1/products?search=${encodeURIComponent(tag)}`)
      .set(headers);
    assert.equal(catalogRes.status, 200);
    assert.equal(catalogRes.body.data.length, 1);
    assert.equal(String(catalogRes.body.data[0]._id), String(createdProductId));
    assert.equal(catalogRes.body.data[0].sku, `SKU-${tag}`.toUpperCase());
    assert.equal(catalogRes.body.data[0].basePrice, 125000);
    assert.equal(catalogRes.body.data[0].subSections[0].heading, 'SCREW');

    // 2) Creating another quotation with exact same name (different case/spacing) links existing product & avoids duplicate
    const quote2Res = await request(app)
      .post('/api/v1/quotations')
      .set(headers)
      .send({
        leadId,
        items: [
          {
            productId: null,
            productName: `  ${customProductTitle.toLowerCase()}  `,
            quantity: 2,
            unit: 'SET',
            unitPrice: 130000,
            gstRate: 18,
            saveToCatalog: true
          }
        ]
      });
    assert.equal(quote2Res.status, 201);
    quote2Id = quote2Res.body.data._id;
    assert.equal(quote2Res.body.data.autoAddedProducts.length, 0);
    assert.equal(String(quote2Res.body.data.items[0].productId), String(createdProductId));
  } finally {
    const { Product } = getTenantModels(company1.dbName);
    await Promise.all([
      quote1Id ? request(app).delete(`/api/v1/quotations/${quote1Id}`).set(headers) : null,
      quote2Id ? request(app).delete(`/api/v1/quotations/${quote2Id}`).set(headers) : null,
      leadId ? request(app).delete(`/api/v1/leads/${leadId}`).set(headers) : null,
      createdProductId ? Product.findByIdAndDelete(createdProductId) : null
    ]);
  }
});

test('9. Master Options & Spec Presets Master CRUD APIs', async () => {
  const company1 = companies[0];
  const headers = {
    Authorization: `Bearer ${superAdminToken}`,
    'x-company-id': String(company1._id)
  };
  const tag = uid();

  // List seeded master options grouped by category
  const listRes = await request(app).get('/api/v1/master-options').set(headers);
  assert.equal(listRes.status, 200);
  assert.ok(listRes.body.data.grouped.CONTACT_SOURCE.length >= 1);
  assert.ok(listRes.body.data.grouped.INDUSTRY_TYPE.length >= 1);
  assert.ok(listRes.body.data.grouped.LEAD_SOURCE.length >= 1);
  assert.ok(listRes.body.data.grouped.PAYMENT_TERM.length >= 1);
  assert.ok(listRes.body.data.grouped.COMMERCIAL_TERM.length >= 1);

  // Create, update & delete multi-line COMMERCIAL_TERM template
  const createCommRes = await request(app)
    .post('/api/v1/master-options')
    .set(headers)
    .send({
      category: 'COMMERCIAL_TERM',
      label: `Custom T&C ${tag}`,
      value: 'Line 1: Ex-Works\nLine 2: GST 18% extra'
    });
  assert.equal(createCommRes.status, 201);
  assert.equal(createCommRes.body.data.value, 'Line 1: Ex-Works\nLine 2: GST 18% extra');
  const commId = createCommRes.body.data._id;

  const updCommRes = await request(app)
    .put(`/api/v1/master-options/${commId}`)
    .set(headers)
    .send({
      label: `Updated T&C ${tag}`,
      value: 'Line 1: FOB Mundra\nLine 2: LC at Sight'
    });
  assert.equal(updCommRes.status, 200);
  assert.equal(updCommRes.body.data.value, 'Line 1: FOB Mundra\nLine 2: LC at Sight');
  await request(app).delete(`/api/v1/master-options/${commId}`).set(headers);

  // Create, reject duplicate (409), rename (PUT), and delete (DELETE) a Master Option
  const createOptRes = await request(app)
    .post('/api/v1/master-options')
    .set(headers)
    .send({ category: 'INDUSTRY_TYPE', label: `Custom Extrusion ${tag}` });
  assert.equal(createOptRes.status, 201);
  const optId = createOptRes.body.data._id;

  const dupOptRes = await request(app)
    .post('/api/v1/master-options')
    .set(headers)
    .send({ category: 'INDUSTRY_TYPE', label: `custom extrusion ${tag}` });
  assert.equal(dupOptRes.status, 409);

  const updOptRes = await request(app)
    .put(`/api/v1/master-options/${optId}`)
    .set(headers)
    .send({ label: `Renamed Extrusion ${tag}` });
  assert.equal(updOptRes.status, 200);
  assert.equal(updOptRes.body.data.label, `Renamed Extrusion ${tag}`);

  const delOptRes = await request(app)
    .delete(`/api/v1/master-options/${optId}`)
    .set(headers);
  assert.equal(delOptRes.status, 200);

  // Create, update via PUT, and delete a Tech Spec Preset
  const createPresetRes = await request(app)
    .post('/api/v1/products/spec-presets')
    .set(headers)
    .send({
      title: `Preset ${tag}`,
      category: 'BARREL',
      hsnCode: '8477',
      subSections: [{ heading: 'BARREL', specs: [{ label: 'Length', value: '1800mm' }] }]
    });
  assert.equal(createPresetRes.status, 201);
  const presetId = createPresetRes.body.data._id;

  const updPresetRes = await request(app)
    .put(`/api/v1/products/spec-presets/${presetId}`)
    .set(headers)
    .send({
      title: `Preset Updated ${tag}`,
      category: 'SCREW BARREL',
      hsnCode: '8477',
      subSections: [{ heading: 'BARREL', specs: [{ label: 'Length', value: '2000mm' }] }]
    });
  assert.equal(updPresetRes.status, 200);
  assert.equal(updPresetRes.body.data.title, `Preset Updated ${tag}`);
  assert.equal(updPresetRes.body.data.subSections[0].specs[0].value, '2000mm');

  const delPresetRes = await request(app)
    .delete(`/api/v1/products/spec-presets/${presetId}`)
    .set(headers);
  assert.equal(delPresetRes.status, 200);

  // Unified Sources sync across Contacts & Leads
  const createSrcRes = await request(app)
    .post('/api/v1/master-options')
    .set(headers)
    .send({ category: 'CONTACT_SOURCE', label: `Unified Expo ${tag}` });
  assert.equal(createSrcRes.status, 201);
  const srcId = createSrcRes.body.data._id;

  const [contactOptsAfterAdd, leadSourcesAfterAdd] = await Promise.all([
    request(app).get('/api/v1/contacts/options').set(headers),
    request(app).get('/api/v1/leads/sources').set(headers)
  ]);
  assert.ok(contactOptsAfterAdd.body.data.sources.includes(`Unified Expo ${tag}`));
  assert.ok(leadSourcesAfterAdd.body.data.includes(`Unified Expo ${tag}`));

  await request(app).delete(`/api/v1/master-options/${srcId}`).set(headers);
  const leadSourcesAfterDel = await request(app).get('/api/v1/leads/sources').set(headers);
  assert.ok(!leadSourcesAfterDel.body.data.includes(`Unified Expo ${tag}`));

  // Industry Type saved on Lead & inherited from Contact seamlessly
  const manualLeadIndRes = await request(app)
    .post('/api/v1/leads')
    .set(headers)
    .send({
      customerOrCompanyName: `Ind Lead ${tag}`,
      contactPerson: 'Jayesh Bhai',
      mobileNumber: '9825101188',
      city: 'Rajkot',
      state: 'Gujarat',
      source: 'Direct',
      industryType: 'Plastic Recycling'
    });
  assert.equal(manualLeadIndRes.status, 201);
  assert.equal(manualLeadIndRes.body.data.industryType, 'Plastic Recycling');
  await request(app).delete(`/api/v1/leads/${manualLeadIndRes.body.data._id}`).set(headers);

  // Bank Details & Closing Messages in Master
  const listBankCloseRes = await request(app).get('/api/v1/master-options').set(headers);
  assert.equal(listBankCloseRes.status, 200);
  assert.ok(Array.isArray(listBankCloseRes.body.data.grouped.CLOSING_NOTE));
  assert.ok(listBankCloseRes.body.data.grouped.CLOSING_NOTE.length >= 1);

  const bankPayload = JSON.stringify({
    accountName: `Bank Beneficiary ${tag}`,
    accountType: 'Current Account',
    bankName: 'ICICI Bank Ltd.',
    branch: 'Naroda',
    accountNumber: `998877${tag.slice(-4)}`,
    ifscCode: 'ICIC0001234',
    swiftCode: '',
    branchAddress: 'Naroda GIDC, Ahmedabad'
  });
  const createBankRes = await request(app)
    .post('/api/v1/master-options')
    .set(headers)
    .send({
      category: 'BANK_DETAIL',
      label: `ICICI Account ${tag}`,
      value: bankPayload
    });
  assert.equal(createBankRes.status, 201);
  const bankOptId = createBankRes.body.data._id;
  assert.equal(JSON.parse(createBankRes.body.data.value).ifscCode, 'ICIC0001234');

  const createCloseRes = await request(app)
    .post('/api/v1/master-options')
    .set(headers)
    .send({
      category: 'CLOSING_NOTE',
      label: `Export Closing ${tag}`,
      value: 'Line 1\nLine 2 thank you.'
    });
  assert.equal(createCloseRes.status, 201);
  assert.ok(createCloseRes.body.data.value.includes('\n'));
  const closeOptId = createCloseRes.body.data._id;

  const updCloseRes = await request(app)
    .put(`/api/v1/master-options/${closeOptId}`)
    .set(headers)
    .send({
      label: `Export Closing Updated ${tag}`,
      value: 'Updated Line 1\nUpdated Line 2.'
    });
  assert.equal(updCloseRes.status, 200);
  assert.equal(updCloseRes.body.data.value, 'Updated Line 1\nUpdated Line 2.');

  await Promise.all([
    request(app).delete(`/api/v1/master-options/${bankOptId}`).set(headers),
    request(app).delete(`/api/v1/master-options/${closeOptId}`).set(headers)
  ]);
});

test('10. Multi-Employee Equal-Priority Geo Rule gives shared visibility & handling, while Specific Manual Assign restricts to 1 employee', async () => {
  const tag = uid();
  const company1 = companies[0];
  const adminHeaders = {
    Authorization: `Bearer ${superAdminToken}`,
    'x-company-id': String(company1._id)
  };

  const makeRep = async (prefix) => {
    const uRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        name: `${prefix} ${tag}`,
        loginId: `${prefix.toLowerCase()}_${tag}`,
        password: 'Password@123',
        role: 'SALES_EMPLOYEE',
        assignedCompanyIds: [String(company1._id)]
      });
    assert.equal(uRes.status, 201);
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      loginId: `${prefix.toLowerCase()}_${tag}`,
      password: 'Password@123'
    });
    assert.equal(loginRes.status, 200);
    return {
      id: uRes.body.data._id,
      headers: {
        Authorization: `Bearer ${loginRes.body.data.accessToken}`,
        'x-company-id': String(company1._id)
      }
    };
  };

  const [repA, repB, repC] = await Promise.all([
    makeRep('GujRepA'),
    makeRep('GujRepB'),
    makeRep('MahaRepC')
  ]);

  let multiRuleId = null;
  let sharedContactId = null;
  let sharedLeadId = null;
  let sharedFollowUpId = null;

  try {
    // 1) Create ONE Gujarat Geo Rule with 2 equal-priority employees (no priority input)
    const ruleRes = await request(app)
      .post('/api/v1/assignment-rules')
      .set(adminHeaders)
      .send({
        state: 'Gujarat',
        city: '',
        assignedToIds: [String(repA.id), String(repB.id)],
        isActive: true,
        applyToExisting: false
      });
    assert.equal(ruleRes.status, 201);
    multiRuleId = ruleRes.body.data._id;
    assert.deepEqual(
      ruleRes.body.data.assignedToIds.map(String),
      [String(repA.id), String(repB.id)]
    );
    assert.equal(ruleRes.body.data.assignedToUsers.length, 2);

    // Match endpoint previews all equal-access employees
    const matchRes = await request(app)
      .get('/api/v1/assignment-rules/match')
      .query({ state: 'Gujarat', city: 'Vadodara' })
      .set(adminHeaders);
    assert.equal(matchRes.status, 200);
    assert.equal(matchRes.body.data.matched, true);
    assert.deepEqual(matchRes.body.data.assignedToIds, [String(repA.id), String(repB.id)]);

    // 2) Create Contact + Lead in Gujarat without manual assignedTo -> Geo Rule assigns BOTH repA & repB
    const contactRes = await request(app)
      .post('/api/v1/contacts')
      .set(adminHeaders)
      .send({
        companyName: `Vadodara Shared Plastics ${tag}`,
        contactPerson: 'Hitesh Patel',
        mobileNumber: `98251${String(tag).slice(-5)}`,
        city: 'Vadodara',
        state: 'Gujarat'
      });
    assert.equal(contactRes.status, 201);
    sharedContactId = contactRes.body.data._id;
    assert.deepEqual(
      contactRes.body.data.assignedToIds.map(String),
      [String(repA.id), String(repB.id)]
    );

    const leadRes = await request(app)
      .post('/api/v1/leads')
      .set(adminHeaders)
      .send({
        customerOrCompanyName: `Vadodara Shared Lead ${tag}`,
        contactPerson: 'Hitesh Patel',
        mobileNumber: `98252${String(tag).slice(-5)}`,
        city: 'Vadodara',
        state: 'Gujarat',
        nextFollowUpDate: new Date(Date.now() + 86400000).toISOString()
      });
    assert.equal(leadRes.status, 201);
    sharedLeadId = leadRes.body.data._id;
    assert.equal(leadRes.body.data.assignmentMode, 'AUTO');
    assert.deepEqual(
      leadRes.body.data.assignedToIds.map(String),
      [String(repA.id), String(repB.id)]
    );

    // 3) BOTH repA and repB see & can handle Contact, Lead, and Follow-up; repC cannot
    const [aLeads, bLeads, cLeads, aContacts, bContacts, bDetail, bFollowUps] = await Promise.all([
      request(app).get('/api/v1/leads').set(repA.headers),
      request(app).get('/api/v1/leads').set(repB.headers),
      request(app).get('/api/v1/leads').set(repC.headers),
      request(app).get('/api/v1/contacts').set(repA.headers),
      request(app).get('/api/v1/contacts').set(repB.headers),
      request(app).get(`/api/v1/leads/${sharedLeadId}`).set(repB.headers),
      request(app).get('/api/v1/follow-ups').query({ leadId: sharedLeadId }).set(repB.headers)
    ]);

    assert.ok(aLeads.body.data.some((l) => String(l._id) === String(sharedLeadId)));
    assert.ok(bLeads.body.data.some((l) => String(l._id) === String(sharedLeadId)));
    assert.ok(!cLeads.body.data.some((l) => String(l._id) === String(sharedLeadId)));
    assert.ok(aContacts.body.data.some((c) => String(c._id) === String(sharedContactId)));
    assert.ok(bContacts.body.data.some((c) => String(c._id) === String(sharedContactId)));
    assert.equal(bDetail.status, 200);
    assert.ok(bFollowUps.body.data.length >= 1);
    sharedFollowUpId = bFollowUps.body.data[0]._id;

    // repB can handle the Lead (update status & add remark)
    const bStatusRes = await request(app)
      .patch(`/api/v1/leads/${sharedLeadId}/status`)
      .set(repB.headers)
      .send({ status: 'Follow-up Required', remark: 'Called by Rep B equally' });
    assert.equal(bStatusRes.status, 200);

    const bRemarkRes = await request(app)
      .post(`/api/v1/leads/${sharedLeadId}/remarks`)
      .set(repB.headers)
      .send({ remark: 'Rep B handled territory enquiry' });
    assert.equal(bRemarkRes.status, 201);

    // 4) Admin SPECIFICALLY assigns this Lead to ONLY repA -> repB loses access immediately!
    const specificAssignRes = await request(app)
      .patch(`/api/v1/leads/${sharedLeadId}/assign`)
      .set(adminHeaders)
      .send({ assignedTo: repA.id, remark: 'Dedicated to Rep A only' });
    assert.equal(specificAssignRes.status, 200);
    assert.equal(specificAssignRes.body.data.assignmentMode, 'MANUAL');
    assert.deepEqual(specificAssignRes.body.data.assignedToIds.map(String), [String(repA.id)]);

    const [aAfter, bAfterList, bAfterDetail, bAfterFollowUps] = await Promise.all([
      request(app).get(`/api/v1/leads/${sharedLeadId}`).set(repA.headers),
      request(app).get('/api/v1/leads').set(repB.headers),
      request(app).get(`/api/v1/leads/${sharedLeadId}`).set(repB.headers),
      request(app).get('/api/v1/follow-ups').query({ leadId: sharedLeadId }).set(repB.headers)
    ]);
    assert.equal(aAfter.status, 200);
    assert.ok(!bAfterList.body.data.some((l) => String(l._id) === String(sharedLeadId)));
    assert.equal(bAfterDetail.status, 403);
    assert.equal(bAfterFollowUps.body.data.length, 0);
  } finally {
    await Promise.all([
      sharedFollowUpId
        ? request(app).delete(`/api/v1/follow-ups/${sharedFollowUpId}`).set(adminHeaders)
        : null,
      sharedLeadId ? request(app).delete(`/api/v1/leads/${sharedLeadId}`).set(adminHeaders) : null,
      sharedContactId
        ? request(app).delete(`/api/v1/contacts/${sharedContactId}`).set(adminHeaders)
        : null,
      multiRuleId
        ? request(app).delete(`/api/v1/assignment-rules/${multiRuleId}`).set(adminHeaders)
        : null
    ]);

    const { User, RefreshToken } = getMasterModels();
    await RefreshToken.deleteMany({ userId: { $in: [repA.id, repB.id, repC.id] } });
    await User.deleteMany({ _id: { $in: [repA.id, repB.id, repC.id] } });
  }
});

test('11. Mobile Read-Only session allows all GET APIs, preserves lock across refresh, and blocks writes with 403', async () => {
  const company1 = companies[0];
  const mobileLoginRes = await request(app).post('/api/v1/auth/login').send({
    loginId: 'superadmin',
    password: 'ChangeMe@123',
    clientMode: 'mobile-readonly'
  });
  assert.equal(mobileLoginRes.status, 200);
  assert.equal(mobileLoginRes.body.data.clientMode, 'mobile-readonly');

  const { accessToken, refreshToken } = mobileLoginRes.body.data;
  const mobileHeaders = {
    Authorization: `Bearer ${accessToken}`,
    'x-company-id': String(company1._id),
    'x-client-mode': 'mobile-readonly'
  };

  // All GET endpoints succeed in mobile-readonly mode
  const [dashRes, leadsRes, contactsRes, quotesRes] = await Promise.all([
    request(app).get('/api/v1/dashboard/company').set(mobileHeaders),
    request(app).get('/api/v1/leads').set(mobileHeaders),
    request(app).get('/api/v1/contacts').set(mobileHeaders),
    request(app).get('/api/v1/quotations').set(mobileHeaders)
  ]);
  assert.equal(dashRes.status, 200);
  assert.equal(leadsRes.status, 200);
  assert.equal(contactsRes.status, 200);
  assert.equal(quotesRes.status, 200);

  // Any write attempt (even without x-client-mode header!) is blocked by JWT claim
  const writeBlockedRes = await request(app)
    .post('/api/v1/leads')
    .set({
      Authorization: `Bearer ${accessToken}`,
      'x-company-id': String(company1._id)
    })
    .send({
      customerOrCompanyName: 'Blocked Mobile Create',
      contactPerson: 'Tester',
      mobileNumber: '9999988888',
      city: 'Surat',
      state: 'Gujarat'
    });
  assert.equal(writeBlockedRes.status, 403);

  // Refresh token rotation keeps clientMode = 'mobile-readonly'
  const refreshRes = await request(app)
    .post('/api/v1/auth/refresh')
    .set('x-client-mode', 'mobile-readonly')
    .send({ refreshToken });
  assert.equal(refreshRes.status, 200);
  assert.equal(refreshRes.body.data.clientMode, 'mobile-readonly');

  const rotatedWriteRes = await request(app)
    .post('/api/v1/contacts')
    .set({
      Authorization: `Bearer ${refreshRes.body.data.accessToken}`,
      'x-company-id': String(company1._id)
    })
    .send({
      companyName: 'Blocked After Refresh',
      contactPerson: 'Tester',
      mobileNumber: '9888877777'
    });
  assert.equal(rotatedWriteRes.status, 403);

  await request(app).post('/api/v1/auth/logout').send({
    refreshToken: refreshRes.body.data.refreshToken
  });
});

