import { COUNTER_KEYS, ROLES } from '../config/constants.js';
import { ACTIONS, MODULES } from '../config/permissions.js';
import { hasModulePermission } from '../middleware/permission.middleware.js';
import { ApiError } from '../utils/ApiError.js';
import { calculateQuotationTotals } from '../utils/gstHelper.js';
import { getNextSequenceNumber } from '../utils/sequenceGenerator.js';
import {
  parsePaginationParams,
  buildPaginationMeta,
  buildSearchRegex
} from '../utils/paginationHelper.js';
import { getUsersMapByIds } from './user.service.js';

const buildCompanySnapshot = (company, overrides = {}) => ({
  name: company.name,
  gstNumber: company.gstNumber,
  address: company.address || {},
  phone: company.phone || '',
  email: company.email || '',
  website: company.website || '',
  logoPath: overrides.logoPath !== undefined ? overrides.logoPath : company.logoPath || '',
  headerImagePath:
    overrides.headerImagePath !== undefined
      ? overrides.headerImagePath
      : company.headerImagePath || '',
  footerImagePath:
    overrides.footerImagePath !== undefined
      ? overrides.footerImagePath
      : company.footerImagePath || '',
  logoDisplay: overrides.logoDisplay || 'logo',
  bankDetails: company.bankDetails || {},
  termsAndConditions: company.termsAndConditions || ''
});

const buildBuyerSnapshot = (customer, lead, override = {}, leadContact = null) => {
  const source = customer
    ? {
        customerName: customer.customerName,
        contactPerson: customer.contactPerson,
        mobileNumber: customer.mobileNumber,
        email: customer.email || '',
        address: customer.address || '',
        city: customer.city || '',
        state: customer.state || '',
        gstNumber: customer.gstNumber || ''
      }
    : {
        customerName: lead?.customerOrCompanyName || leadContact?.companyName || '',
        contactPerson: lead?.contactPerson || leadContact?.contactPerson || '',
        mobileNumber: lead?.mobileNumber || leadContact?.mobileNumber || '',
        email: lead?.email || leadContact?.email || '',
        address: lead?.address || leadContact?.address || '',
        city: lead?.city || leadContact?.city || '',
        state: lead?.state || leadContact?.state || '',
        gstNumber: lead?.gstNumber || leadContact?.gstNumber || ''
      };

  return {
    customerName: override.customerName || source.customerName,
    contactPerson: override.contactPerson ?? source.contactPerson,
    mobileNumber: override.mobileNumber ?? source.mobileNumber,
    email: override.email ?? source.email,
    address: override.address ?? source.address,
    city: override.city ?? source.city,
    state: override.state ?? source.state,
    gstNumber: override.gstNumber ?? source.gstNumber
  };
};

export const listQuotations = async (tenantModels, query = {}, actor) => {
  const { Quotation } = tenantModels;
  const { page, limit, skip, sort } = parsePaginationParams(query);

  const filter = {};
  if (actor.role === ROLES.SALES_EMPLOYEE) {
    filter.createdBy = actor._id;
  } else if (query.createdBy) {
    filter.createdBy = query.createdBy;
  }

  if (query.status) filter.status = query.status;
  if (query.customerId) filter.customerId = query.customerId;
  if (query.leadId) filter.leadId = query.leadId;
  if (query.search) {
    const regex = buildSearchRegex(query.search);
    filter.$or = [
      { quotationNumber: regex },
      { customRefNo: regex },
      { 'customerSnapshot.customerName': regex },
      { 'customerSnapshot.mobileNumber': regex }
    ];
  }

  const [items, total] = await Promise.all([
    Quotation.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Quotation.countDocuments(filter)
  ]);

  const userMap = await getUsersMapByIds(items.map((q) => q.createdBy));
  const hydrated = items.map((q) => ({
    ...q,
    createdByUser: userMap.get(String(q.createdBy)) || null
  }));

  return {
    items: hydrated,
    meta: buildPaginationMeta(total, page, limit)
  };
};

export const getQuotationById = async (tenantModels, quotationId, actor) => {
  const { Quotation } = tenantModels;
  const quotation = await Quotation.findById(quotationId).lean();
  if (!quotation) {
    throw new ApiError(404, 'Quotation not found');
  }

  if (
    actor.role === ROLES.SALES_EMPLOYEE &&
    String(quotation.createdBy) !== String(actor._id)
  ) {
    throw new ApiError(403, 'Access denied to this quotation');
  }

  const rootId = quotation.rootQuotationId || quotation._id;
  const [userMap, revisions] = await Promise.all([
    getUsersMapByIds([quotation.createdBy, quotation.approvedBy]),
    Quotation.find({
      $or: [{ _id: rootId }, { rootQuotationId: rootId }]
    })
      .select('quotationNumber customRefNo revisionNumber revisionType status grandTotal createdAt')
      .sort({ revisionNumber: 1, createdAt: 1 })
      .lean()
  ]);

  return {
    ...quotation,
    createdByUser: userMap.get(String(quotation.createdBy)) || null,
    approvedByUser: quotation.approvedBy
      ? userMap.get(String(quotation.approvedBy)) || null
      : null,
    revisions
  };
};

export const createQuotation = async (tenantModels, payload, actor, activeCompany) => {
  const { Quotation, Customer, Contact, Lead, LeadActivity, Counter } = tenantModels;

  if (!payload.customerId && !payload.leadId) {
    throw new ApiError(400, 'Please select a Customer or a Lead for this quotation');
  }

  let customer = null;
  if (payload.customerId) {
    customer = await Customer.findById(payload.customerId).lean();
    if (!customer) {
      throw new ApiError(404, 'Customer not found in this company directory');
    }

    if (
      actor.role === ROLES.SALES_EMPLOYEE &&
      customer.assignedTo &&
      String(customer.assignedTo) !== String(actor._id)
    ) {
      throw new ApiError(403, 'Access denied: customer is assigned to another employee');
    }
  }

  let lead = null;
  let leadContact = null;
  if (payload.leadId) {
    lead = await Lead.findById(payload.leadId).lean();
    if (!lead) {
      throw new ApiError(404, 'Referenced lead not found');
    }

    if (lead.contactId) {
      leadContact = await Contact.findById(lead.contactId).lean();
    }

    if (
      !customer &&
      actor.role === ROLES.SALES_EMPLOYEE &&
      lead.assignedTo &&
      String(lead.assignedTo) !== String(actor._id) &&
      String(lead.createdBy) !== String(actor._id)
    ) {
      throw new ApiError(403, 'Access denied: lead is assigned to another employee');
    }
  }

  const recipientType = customer ? 'CUSTOMER' : 'LEAD';
  const mergedCustomerSnapshot = buildBuyerSnapshot(
    customer,
    lead,
    payload.customerSnapshot,
    leadContact
  );

  const resolvedShowDiscount =
    payload.showDiscount !== undefined
      ? Boolean(payload.showDiscount)
      : payload.items.some((it) => Number(it.discountPercent || 0) > 0);
  const sanitizedItems = resolvedShowDiscount
    ? payload.items
    : payload.items.map((it) => ({ ...it, discountPercent: 0 }));

  const totals = calculateQuotationTotals({
    items: sanitizedItems,
    companyState: activeCompany.address?.state || '',
    customerState: mergedCustomerSnapshot.state || '',
    packingPercent: payload.packingPercent ?? 0,
    packingAmount: payload.packingAmount,
    receivedAmount: payload.receivedAmount ?? 0
  });

  let parentQuote = null;
  let parentQuotationId = null;
  let rootQuotationId = null;
  let revisionNumber = 0;
  let revisionType = 'STANDARD';
  let quotationNumber = '';
  let resolvedCustomRefNo = (payload.customRefNo || '').trim();

  if (payload.parentQuotationId) {
    parentQuote = await Quotation.findById(payload.parentQuotationId).lean();
    if (!parentQuote) {
      throw new ApiError(404, 'Parent quotation not found for revision');
    }

    parentQuotationId = parentQuote._id;
    rootQuotationId = parentQuote.rootQuotationId || parentQuote._id;

    const rootDoc =
      String(rootQuotationId) === String(parentQuote._id)
        ? parentQuote
        : await Quotation.findById(rootQuotationId).select('quotationNumber customRefNo').lean();

    const latestRevision = await Quotation.findOne({
      $or: [{ _id: rootQuotationId }, { rootQuotationId }]
    })
      .sort({ revisionNumber: -1 })
      .select('revisionNumber')
      .lean();

    revisionNumber = (latestRevision?.revisionNumber || 0) + 1;
    const baseQuoteNo = String(rootDoc?.quotationNumber || parentQuote.quotationNumber).replace(
      /(?:-RE\d+|\/BAL(?:-\d+)?)$/i,
      ''
    );

    if (payload.revisionType === 'BALANCE_PI') {
      revisionType = 'BALANCE_PI';
      const existingBalCount = await Quotation.countDocuments({
        $or: [{ _id: rootQuotationId }, { rootQuotationId }],
        revisionType: 'BALANCE_PI'
      });
      quotationNumber =
        existingBalCount === 0 ? `${baseQuoteNo}/BAL` : `${baseQuoteNo}/BAL-${existingBalCount + 1}`;
      if (!resolvedCustomRefNo && parentQuote.customRefNo) {
        const baseRef = String(parentQuote.customRefNo).replace(
          /(?:[/-]RE-?\d+|\/BAL(?:-\d+)?)$/i,
          ''
        );
        resolvedCustomRefNo =
          existingBalCount === 0 ? `${baseRef}/BAL` : `${baseRef}/BAL-${existingBalCount + 1}`;
      }
    } else {
      revisionType = 'REQUOTE';
      quotationNumber = `${baseQuoteNo}-RE${revisionNumber}`;
      if (!resolvedCustomRefNo && parentQuote.customRefNo) {
        const baseRef = String(parentQuote.customRefNo).replace(
          /(?:[/-]RE-?\d+|\/BAL(?:-\d+)?)$/i,
          ''
        );
        resolvedCustomRefNo = `${baseRef}/RE-${revisionNumber}`;
      }
    }
  } else {
    quotationNumber = await getNextSequenceNumber(
      Counter,
      `${COUNTER_KEYS.QUOTATION}_${activeCompany.codePrefix}`,
      'QT',
      activeCompany.codePrefix,
      {
        customSeriesPrefix: activeCompany.quotationSeriesPrefix || '',
        startNumber: activeCompany.quotationStartNumber || 1
      }
    );
  }

  const quotation = await Quotation.create({
    quotationNumber,
    customRefNo: resolvedCustomRefNo,
    parentQuotationId,
    rootQuotationId,
    revisionNumber,
    revisionType,
    showDiscount: resolvedShowDiscount,
    quotationDate: payload.quotationDate || new Date(),
    validForLabel: payload.validForLabel || '30 Days',
    leadId: payload.leadId || null,
    customerId: customer?._id || null,
    recipientType,
    companySnapshot: buildCompanySnapshot(activeCompany, {
      logoPath: payload.logoPath,
      headerImagePath: payload.headerImagePath,
      footerImagePath: payload.footerImagePath,
      logoDisplay: payload.logoDisplay || parentQuote?.companySnapshot?.logoDisplay || 'logo'
    }),
    customerSnapshot: mergedCustomerSnapshot,
    ...totals,
    paymentTerms:
      payload.paymentTerms ||
      '50% advance along with Order & Balance 50% against Performa Invoice before dispatch.',
    deliveryTime:
      payload.deliveryTime ||
      activeCompany.defaultDeliveryTime ||
      '30-35 Days from the date of Advance Payment with Purchase Order or Written Confirmation.',
    termsAndConditions: payload.termsAndConditions ?? activeCompany.termsAndConditions ?? '',
    signatoryName: payload.signatoryName || actor.name || '',
    status: payload.status || 'DRAFT',
    validUntil: payload.validUntil || null,
    notes: payload.notes || '',
    createdBy: actor._id
  });

  if (payload.leadId) {
    await Lead.updateOne(
      { _id: payload.leadId, status: { $nin: ['Order Confirmed', 'Lost'] } },
      { $set: { status: 'Quotation Sent' } }
    );
  }

  await LeadActivity.create({
    leadId: payload.leadId || null,
    customerId: customer?._id || null,
    activityType: 'QUOTATION_CREATED',
    newValue: quotationNumber,
    remark: `Quotation ${quotationNumber} created for INR ${totals.grandTotal}`,
    performedBy: actor._id,
    performedByName: actor.name
  });

  return quotation;
};

export const updateQuotation = async (tenantModels, quotationId, payload, actor, activeCompany) => {
  const { Quotation } = tenantModels;
  const quotation = await Quotation.findById(quotationId);
  if (!quotation) {
    throw new ApiError(404, 'Quotation not found');
  }

  if (
    actor.role === ROLES.SALES_EMPLOYEE &&
    String(quotation.createdBy) !== String(actor._id)
  ) {
    throw new ApiError(403, 'Access denied to edit this quotation');
  }

  if (payload.customerSnapshot) {
    quotation.customerSnapshot = {
      ...quotation.customerSnapshot,
      ...payload.customerSnapshot
    };
  }

  const resolvedShowDiscount =
    payload.showDiscount !== undefined
      ? Boolean(payload.showDiscount)
      : payload.items
        ? payload.items.some((it) => Number(it.discountPercent || 0) > 0)
        : Boolean(quotation.showDiscount);
  quotation.showDiscount = resolvedShowDiscount;

  if (
    payload.items ||
    payload.packingPercent !== undefined ||
    payload.packingAmount !== undefined ||
    payload.receivedAmount !== undefined ||
    payload.showDiscount !== undefined
  ) {
    const rawItems = payload.items || quotation.items;
    const sanitizedItems = resolvedShowDiscount
      ? rawItems
      : rawItems.map((it) => ({
          ...(it?.toObject ? it.toObject() : it),
          discountPercent: 0
        }));
    const totals = calculateQuotationTotals({
      items: sanitizedItems,
      companyState: activeCompany.address?.state || '',
      customerState: quotation.customerSnapshot?.state || '',
      packingPercent: payload.packingPercent ?? quotation.packingPercent ?? 0,
      packingAmount: payload.packingAmount,
      receivedAmount: payload.receivedAmount ?? quotation.receivedAmount ?? 0
    });
    Object.assign(quotation, totals);
    quotation.companySnapshot = buildCompanySnapshot(activeCompany, {
      logoPath: payload.logoPath ?? quotation.companySnapshot?.logoPath,
      headerImagePath: payload.headerImagePath ?? quotation.companySnapshot?.headerImagePath,
      footerImagePath: payload.footerImagePath ?? quotation.companySnapshot?.footerImagePath,
      logoDisplay: payload.logoDisplay || quotation.companySnapshot?.logoDisplay || 'logo'
    });
  } else if (
    payload.logoDisplay !== undefined ||
    payload.logoPath !== undefined ||
    payload.headerImagePath !== undefined ||
    payload.footerImagePath !== undefined
  ) {
    quotation.companySnapshot = {
      ...(quotation.companySnapshot?.toObject
        ? quotation.companySnapshot.toObject()
        : quotation.companySnapshot || {}),
      ...(payload.logoDisplay !== undefined ? { logoDisplay: payload.logoDisplay } : {}),
      ...(payload.logoPath !== undefined ? { logoPath: payload.logoPath } : {}),
      ...(payload.headerImagePath !== undefined
        ? { headerImagePath: payload.headerImagePath }
        : {}),
      ...(payload.footerImagePath !== undefined
        ? { footerImagePath: payload.footerImagePath }
        : {})
    };
  }

  if (payload.customRefNo !== undefined) quotation.customRefNo = payload.customRefNo;
  if (payload.quotationDate !== undefined) quotation.quotationDate = payload.quotationDate;
  if (payload.validForLabel !== undefined) quotation.validForLabel = payload.validForLabel;
  if (payload.paymentTerms !== undefined) quotation.paymentTerms = payload.paymentTerms;
  if (payload.deliveryTime !== undefined) quotation.deliveryTime = payload.deliveryTime;
  if (payload.termsAndConditions !== undefined) quotation.termsAndConditions = payload.termsAndConditions;
  if (payload.signatoryName !== undefined) quotation.signatoryName = payload.signatoryName;
  if (payload.validUntil !== undefined) quotation.validUntil = payload.validUntil;
  if (payload.notes !== undefined) quotation.notes = payload.notes;
  if (payload.status !== undefined) {
    if (
      payload.status === 'APPROVED' &&
      quotation.status !== 'APPROVED' &&
      !hasModulePermission(actor, MODULES.QUOTATIONS, ACTIONS.APPROVE)
    ) {
      throw new ApiError(403, 'Permission denied: requires approve access on quotations');
    }
    quotation.status = payload.status;
    if (payload.status === 'APPROVED' && !quotation.approvedBy) {
      quotation.approvedBy = actor._id;
      quotation.approvedAt = new Date();
    }
  }

  await quotation.save();
  return quotation;
};

export const approveQuotation = async (tenantModels, quotationId, actor) => {
  const { Quotation } = tenantModels;
  const quotation = await Quotation.findById(quotationId);
  if (!quotation) {
    throw new ApiError(404, 'Quotation not found');
  }

  quotation.status = 'APPROVED';
  quotation.approvedBy = actor._id;
  quotation.approvedAt = new Date();
  await quotation.save();
  return quotation;
};

export const deleteQuotation = async (tenantModels, quotationId) => {
  const { Quotation } = tenantModels;
  const deleted = await Quotation.findByIdAndDelete(quotationId);
  if (!deleted) {
    throw new ApiError(404, 'Quotation not found');
  }
  return deleted;
};

