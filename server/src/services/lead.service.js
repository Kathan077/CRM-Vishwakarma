import {
  ASSIGNMENT_MODES,
  LEAD_STATUSES,
  ROLES
} from '../config/constants.js';
import { ACTIONS, MODULES } from '../config/permissions.js';
import { hasModulePermission } from '../middleware/permission.middleware.js';
import { ApiError } from '../utils/ApiError.js';
import {
  parsePaginationParams,
  buildPaginationMeta,
  buildSearchRegex
} from '../utils/paginationHelper.js';
import { ensureSourcesSynced, mirrorUnifiedSourceChange } from './masterOption.service.js';
import { getUsersMapByIds } from './user.service.js';
import {
  buildAssigneeScopeOr,
  hasAssigneeAccess,
  normalizeAssigneeIds,
  resolveAutoAssignedEmployeeDetails,
  verifyCompanyEmployee,
  verifyCompanyEmployees
} from './leadAssignment.service.js';

const DEFAULT_LEAD_SOURCES = [
  'Direct',
  'Website',
  'IndiaMART',
  'TradeIndia',
  'Referral',
  'WhatsApp',
  'Exhibition',
  'Cold Call',
  'Other'
];

const getNextNumericLeadNumber = async (CounterModel, LeadModel) => {
  const KEY = 'LEAD_NUMERIC';
  const existingCounter = await CounterModel.findOne({ key: KEY }).lean();
  let doc;
  if (!existingCounter) {
    const countExisting = await LeadModel.countDocuments();
    const startAt = Math.max(1000, 1000 + countExisting);
    doc = await CounterModel.findOneAndUpdate(
      { key: KEY },
      { $setOnInsert: { seq: startAt + 1 } },
      { new: true, upsert: true }
    );
  } else {
    doc = await CounterModel.findOneAndUpdate(
      { key: KEY },
      { $inc: { seq: 1 } },
      { new: true, upsert: true }
    );
  }
  return String(doc.seq);
};

const applyEmployeeScopeIfNeeded = (filter, actor, query) => {
  const targetUserId =
    actor.role === ROLES.SALES_EMPLOYEE ? actor._id : query.assignedTo || null;
  if (!targetUserId) return;
  filter.$and = filter.$and || [];
  filter.$and.push({ $or: buildAssigneeScopeOr(targetUserId) });
};

const hydrateLeadsWithUsers = async (leads) => {
  const userMap = await getUsersMapByIds(
    leads.flatMap((l) => [l.assignedTo, ...(l.assignedToIds || []), l.createdBy, l.enteredBy])
  );
  return leads.map((lead) => {
    const resolvedEnteredBy = lead.enteredBy || lead.createdBy;
    const ids = normalizeAssigneeIds(lead.assignedTo, lead.assignedToIds);
    const assignedToUsers = ids.map((id) => userMap.get(id)).filter(Boolean);
    const primaryUser =
      (lead.assignedTo ? userMap.get(String(lead.assignedTo)) || null : null) ||
      assignedToUsers[0] ||
      null;
    return {
      ...lead,
      assignedToIds: ids,
      assignedToUser: primaryUser,
      assignedToUsers: assignedToUsers.length > 0 ? assignedToUsers : primaryUser ? [primaryUser] : [],
      enteredByUser: resolvedEnteredBy ? userMap.get(String(resolvedEnteredBy)) || null : null,
      createdByUser: userMap.get(String(lead.createdBy)) || null
    };
  });
};

export const listLeadSources = async (tenantModels) => {
  const { MasterOption } = tenantModels;
  await ensureSourcesSynced(MasterOption);
  const all = await MasterOption.find({ category: 'LEAD_SOURCE', isActive: true })
    .sort({ label: 1 })
    .lean();
  return all.map((o) => o.label);
};

export const createLeadSource = async (tenantModels, label, actor) => {
  const { MasterOption } = tenantModels;
  const cleanLabel = String(label || '').trim();
  if (!cleanLabel) throw new ApiError(400, 'Source label is required');
  const existing = await MasterOption.findOne({
    category: 'LEAD_SOURCE',
    label: { $regex: `^${cleanLabel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' }
  }).lean();
  if (existing) {
    await mirrorUnifiedSourceChange(MasterOption, {
      category: 'LEAD_SOURCE',
      op: 'create',
      newLabel: existing.label,
      actorId: actor._id
    });
    return existing;
  }
  const created = await MasterOption.create({
    category: 'LEAD_SOURCE',
    label: cleanLabel,
    value: cleanLabel,
    createdBy: actor._id
  });
  await mirrorUnifiedSourceChange(MasterOption, {
    category: 'LEAD_SOURCE',
    op: 'create',
    newLabel: cleanLabel,
    actorId: actor._id
  });
  return created;
};

export const listLeads = async (tenantModels, query = {}, actor) => {
  const { Lead } = tenantModels;
  const { page, limit, skip, sort } = parsePaginationParams(query);

  const filter = {};
  applyEmployeeScopeIfNeeded(filter, actor, query);

  if (query.status) filter.status = query.status;
  if (query.source) filter.source = buildSearchRegex(query.source);
  if (query.industryType) filter.industryType = buildSearchRegex(query.industryType);
  if (query.enteredBy) filter.enteredBy = query.enteredBy;
  if (query.city) filter.city = buildSearchRegex(query.city);
  if (query.state) filter.state = buildSearchRegex(query.state);
  if (query.labelId) {
    filter.labelIds = query.labelId;
  } else if (query.labelIds) {
    const ids = String(query.labelIds).split(',').map((s) => s.trim()).filter(Boolean);
    if (ids.length > 0) filter.labelIds = { $in: ids };
  }
  if (query.search) {
    const regex = buildSearchRegex(query.search);
    filter.$and = filter.$and || [];
    filter.$and.push({
      $or: [
        { leadNumber: regex },
        { customerOrCompanyName: regex },
        { contactPerson: regex },
        { mobileNumber: regex },
        { industryType: regex },
        { city: regex }
      ]
    });
  }

  const [leads, total] = await Promise.all([
    Lead.find(filter)
      .populate('labelIds', 'name color scope')
      .populate({
        path: 'contactId',
        select: 'contactNumber companyName contactPerson address gstNumber city state labelIds',
        populate: { path: 'labelIds', select: 'name color scope' }
      })
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Lead.countDocuments(filter)
  ]);

  return {
    items: await hydrateLeadsWithUsers(leads),
    meta: buildPaginationMeta(total, page, limit)
  };
};

export const getLeadPipeline = async (tenantModels, query = {}, actor) => {
  const { Lead } = tenantModels;
  const filter = {};
  applyEmployeeScopeIfNeeded(filter, actor, query);

  const leads = await Lead.find(filter)
    .populate('labelIds', 'name color')
    .sort({ updatedAt: -1 })
    .lean();

  const hydrated = await hydrateLeadsWithUsers(leads);
  const pipeline = {};
  for (const status of LEAD_STATUSES) {
    pipeline[status] = [];
  }
  for (const lead of hydrated) {
    if (pipeline[lead.status]) {
      pipeline[lead.status].push(lead);
    }
  }
  return pipeline;
};

export const getLeadById = async (tenantModels, leadId, actor) => {
  const { Lead, LeadActivity, FollowUp } = tenantModels;
  const lead = await Lead.findById(leadId)
    .populate('labelIds', 'name color description scope')
    .populate('customerId', 'customerName contactPerson mobileNumber gstNumber')
    .populate({
      path: 'contactId',
      select:
        'contactNumber companyName contactPerson designation mobileNumber mobileNumbers additionalContacts email address factoryAddress sameAsCompanyAddress city state country industryType website gstNumber sourceDetails status labelIds',
      populate: { path: 'labelIds', select: 'name color scope' }
    })
    .lean();

  if (!lead) {
    throw new ApiError(404, 'Lead not found');
  }

  if (actor.role === ROLES.SALES_EMPLOYEE && !hasAssigneeAccess(lead, actor._id)) {
    throw new ApiError(403, 'Access denied to lead not assigned to you');
  }

  const [activities, followUps, [hydratedLead]] = await Promise.all([
    LeadActivity.find({ leadId }).sort({ createdAt: -1 }).lean(),
    FollowUp.find({ leadId }).sort({ scheduledAt: 1 }).lean(),
    hydrateLeadsWithUsers([lead])
  ]);

  return {
    ...hydratedLead,
    activities,
    followUps
  };
};

export const createLead = async (tenantModels, payload, actor, activeCompany) => {
  const { Lead, LeadActivity, FollowUp, Contact, Counter } = tenantModels;

  let sourceContact = null;
  if (payload.contactId) {
    sourceContact = await Contact.findById(payload.contactId);
    if (!sourceContact) {
      throw new ApiError(404, 'Referenced contact not found');
    }
    if (sourceContact.convertedLeadId) {
      const existingLead = await Lead.exists({ _id: sourceContact.convertedLeadId });
      if (existingLead) {
        throw new ApiError(409, 'This contact has already been converted into a lead');
      }
    }
  }

  // Always pull immutable customer snapshot from Contact Master when contactId is linked
  const resolvedCustomerName = sourceContact
    ? sourceContact.companyName
    : payload.customerOrCompanyName;
  const resolvedContactPerson = sourceContact
    ? sourceContact.contactPerson
    : payload.contactPerson;
  const resolvedMobileNumber = sourceContact
    ? sourceContact.mobileNumber
    : payload.mobileNumber;
  const resolvedEmail = sourceContact ? sourceContact.email || '' : payload.email || '';
  const resolvedAddress = sourceContact ? sourceContact.address || '' : payload.address || '';
  const resolvedCity = sourceContact ? sourceContact.city || 'N/A' : payload.city;
  const resolvedState = sourceContact ? sourceContact.state || 'N/A' : payload.state;
  const resolvedIndustryType = sourceContact
    ? sourceContact.industryType || payload.industryType || ''
    : payload.industryType || '';
  const resolvedLabelIds = Array.isArray(payload.labelIds) ? payload.labelIds : [];

  let assignedTo = payload.assignedTo || null;
  let assignedToIds = [];
  let assignmentMode = ASSIGNMENT_MODES.MANUAL;

  if (Array.isArray(payload.assignedToIds) && payload.assignedToIds.length > 0) {
    const cleanIds = normalizeAssigneeIds(assignedTo, payload.assignedToIds);
    await verifyCompanyEmployees(cleanIds, activeCompany._id);
    assignedTo = cleanIds[0];
    assignedToIds = cleanIds;
  } else if (assignedTo) {
    await verifyCompanyEmployee(assignedTo, activeCompany._id);
    assignedToIds = [String(assignedTo)];
  } else {
    // Attempt geographical auto-assignment by state & city (supports multi-employee equal pool)
    const geoMatch = await resolveAutoAssignedEmployeeDetails(
      tenantModels,
      {
        state: resolvedState,
        city: resolvedCity
      },
      activeCompany._id
    );
    if (geoMatch) {
      assignedTo = geoMatch.assignedTo;
      assignedToIds = (geoMatch.assignedToIds || []).map(String);
      assignmentMode = ASSIGNMENT_MODES.AUTO;
    } else if (actor.role === ROLES.SALES_EMPLOYEE) {
      // Fallback: assign to creating sales employee if no geo rule matched
      assignedTo = actor._id;
      assignedToIds = [String(actor._id)];
    }
  }

  let enteredBy = actor._id;
  if (actor.role !== ROLES.SALES_EMPLOYEE && payload.enteredBy) {
    await verifyCompanyEmployee(payload.enteredBy, activeCompany._id);
    enteredBy = payload.enteredBy;
  }

  const initialStatus =
    payload.status || (assignedTo ? 'Assigned' : 'New Enquiry');

  const leadNumber = await getNextNumericLeadNumber(Counter, Lead);
  const nextFollowUpDate = payload.nextFollowUpDate ? new Date(payload.nextFollowUpDate) : null;

  const lead = await Lead.create({
    customerOrCompanyName: resolvedCustomerName,
    contactPerson: resolvedContactPerson,
    mobileNumber: resolvedMobileNumber,
    email: resolvedEmail,
    address: resolvedAddress,
    city: resolvedCity,
    state: resolvedState,
    source: payload.source || sourceContact?.source || 'Direct',
    industryType: resolvedIndustryType,
    creationDate: payload.creationDate ? new Date(payload.creationDate) : new Date(),
    enteredBy,
    nextFollowUpDate,
    contactId: sourceContact ? sourceContact._id : null,
    customerId: payload.customerId || null,
    labelIds: resolvedLabelIds,
    remarks: payload.remarks || '',
    leadNumber,
    assignedTo,
    assignedToIds,
    assignmentMode,
    status: initialStatus,
    createdBy: actor._id
  });

  if (sourceContact) {
    sourceContact.status = 'CONVERTED_TO_LEAD';
    sourceContact.convertedLeadId = lead._id;
    sourceContact.convertedAt = new Date();
    if (!sourceContact.assignedTo && assignedTo) {
      sourceContact.assignedTo = assignedTo;
      sourceContact.assignedToIds = assignedToIds;
      sourceContact.assignmentMode = assignmentMode;
    }
    await sourceContact.save();
  }

  await LeadActivity.create({
    leadId: lead._id,
    customerId: lead.customerId || null,
    activityType: 'CREATED',
    newValue: initialStatus,
    remark:
      payload.remarks ||
      (sourceContact
        ? `Lead created from Contact (${sourceContact.companyName})`
        : `Lead created (${assignmentMode} assignment)`),
    performedBy: actor._id,
    performedByName: actor.name
  });

  if (nextFollowUpDate && !Number.isNaN(nextFollowUpDate.getTime())) {
    await FollowUp.create({
      leadId: lead._id,
      customerId: lead.customerId || null,
      assignedTo: assignedTo || actor._id,
      assignedToIds: assignedToIds.length > 0 ? assignedToIds : [String(assignedTo || actor._id)],
      scheduledAt: nextFollowUpDate,
      reminderNote: payload.remarks || 'Follow-up scheduled with lead',
      status: 'PENDING',
      createdBy: actor._id
    });
    await LeadActivity.create({
      leadId: lead._id,
      customerId: lead.customerId || null,
      activityType: 'FOLLOWUP_SCHEDULED',
      newValue: nextFollowUpDate.toISOString(),
      remark: payload.remarks || 'Initial follow-up scheduled',
      performedBy: actor._id,
      performedByName: actor.name
    });
  }

  return getLeadById(tenantModels, lead._id, { ...actor, role: ROLES.SUPER_ADMIN });
};

export const updateLead = async (tenantModels, leadId, payload, actor, activeCompany) => {
  const { Lead, LeadActivity, FollowUp } = tenantModels;
  const existing = await Lead.findById(leadId);
  if (!existing) {
    throw new ApiError(404, 'Lead not found');
  }

  if (actor.role === ROLES.SALES_EMPLOYEE && !hasAssigneeAccess(existing, actor._id)) {
    throw new ApiError(403, 'Access denied to update this lead');
  }

  const safePayload = { ...payload };
  // Enforce Read-Only Contact Rule: when linked to a Contact, Contact details must be edited in Contacts Directory only
  if (existing.contactId) {
    delete safePayload.customerOrCompanyName;
    delete safePayload.contactPerson;
    delete safePayload.mobileNumber;
    delete safePayload.email;
    delete safePayload.address;
    delete safePayload.city;
    delete safePayload.state;
    delete safePayload.industryType;
  }

  if (safePayload.enteredBy && actor.role === ROLES.SALES_EMPLOYEE) {
    delete safePayload.enteredBy;
  } else if (safePayload.enteredBy) {
    await verifyCompanyEmployee(safePayload.enteredBy, activeCompany._id);
  }

  const hasAssignedToIdsInput = Array.isArray(safePayload.assignedToIds);
  const existingIdsStr = normalizeAssigneeIds(existing.assignedTo, existing.assignedToIds).join(',');
  const nextExplicitIds = hasAssignedToIdsInput
    ? normalizeAssigneeIds(safePayload.assignedTo, safePayload.assignedToIds)
    : safePayload.assignedTo
      ? [String(safePayload.assignedTo)]
      : null;

  const isAssigneeChanging =
    (safePayload.assignedTo !== undefined &&
      String(safePayload.assignedTo || '') !== String(existing.assignedTo || '')) ||
    (nextExplicitIds !== null && nextExplicitIds.join(',') !== existingIdsStr);

  if (isAssigneeChanging) {
    if (!hasModulePermission(actor, MODULES.LEADS, ACTIONS.ASSIGN)) {
      throw new ApiError(403, 'Permission denied: requires assign access on leads');
    }
    if (nextExplicitIds && nextExplicitIds.length > 0) {
      await verifyCompanyEmployees(nextExplicitIds, activeCompany._id);
      safePayload.assignedTo = nextExplicitIds[0];
      safePayload.assignedToIds = nextExplicitIds;
      existing.assignmentMode = ASSIGNMENT_MODES.MANUAL;
    } else if (safePayload.assignedTo === null || safePayload.assignedTo === '') {
      safePayload.assignedTo = null;
      safePayload.assignedToIds = [];
    }
  }

  const nextAssignedTo =
    safePayload.assignedTo !== undefined ? safePayload.assignedTo || null : existing.assignedTo;
  const nextState = safePayload.state !== undefined ? safePayload.state : existing.state;
  const nextCity = safePayload.city !== undefined ? safePayload.city : existing.city;

  if (!nextAssignedTo && nextState) {
    const geoMatch = await resolveAutoAssignedEmployeeDetails(
      tenantModels,
      { state: nextState, city: nextCity },
      activeCompany._id
    );
    if (geoMatch) {
      safePayload.assignedTo = geoMatch.assignedTo;
      safePayload.assignedToIds = (geoMatch.assignedToIds || []).map(String);
      existing.assignmentMode = ASSIGNMENT_MODES.AUTO;
      if (existing.status === 'New Enquiry' && !safePayload.status) {
        safePayload.status = 'Assigned';
      }
    }
  }

  const previousStatus = existing.status;
  const previousAssignee = existing.assignedTo ? String(existing.assignedTo) : 'Unassigned';
  const prevFollowUpIso = existing.nextFollowUpDate
    ? new Date(existing.nextFollowUpDate).toISOString()
    : '';

  if (safePayload.creationDate) {
    safePayload.creationDate = new Date(safePayload.creationDate);
  }
  if (safePayload.nextFollowUpDate !== undefined) {
    safePayload.nextFollowUpDate = safePayload.nextFollowUpDate
      ? new Date(safePayload.nextFollowUpDate)
      : null;
  }

  Object.assign(existing, safePayload);
  await existing.save();

  if (isAssigneeChanging && existing.assignedTo) {
    await FollowUp.updateMany(
      { leadId: existing._id, status: 'PENDING' },
      {
        $set: {
          assignedTo: existing.assignedTo,
          assignedToIds:
            Array.isArray(existing.assignedToIds) && existing.assignedToIds.length > 0
              ? existing.assignedToIds
              : [existing.assignedTo]
        }
      }
    );
  }

  const nextFollowUpIso = existing.nextFollowUpDate
    ? new Date(existing.nextFollowUpDate).toISOString()
    : '';
  if (nextFollowUpIso && nextFollowUpIso !== prevFollowUpIso) {
    await FollowUp.create({
      leadId: existing._id,
      customerId: existing.customerId || null,
      assignedTo: existing.assignedTo || actor._id,
      assignedToIds:
        Array.isArray(existing.assignedToIds) && existing.assignedToIds.length > 0
          ? existing.assignedToIds
          : [existing.assignedTo || actor._id],
      scheduledAt: existing.nextFollowUpDate,
      reminderNote: safePayload.remarks || 'Follow-up date updated on Lead',
      status: 'PENDING',
      createdBy: actor._id
    });
    await LeadActivity.create({
      leadId: existing._id,
      customerId: existing.customerId || null,
      activityType: 'FOLLOWUP_SCHEDULED',
      newValue: nextFollowUpIso,
      remark: 'Next follow-up date updated',
      performedBy: actor._id,
      performedByName: actor.name
    });
  }

  if (isAssigneeChanging) {
    await LeadActivity.create({
      leadId: existing._id,
      customerId: existing.customerId || null,
      activityType: 'ASSIGNED',
      previousValue: previousAssignee,
      newValue: String(existing.assignedTo || 'Unassigned'),
      remark: 'Lead assignee updated',
      performedBy: actor._id,
      performedByName: actor.name
    });
  }

  if (safePayload.status && safePayload.status !== previousStatus) {
    await LeadActivity.create({
      leadId: existing._id,
      customerId: existing.customerId || null,
      activityType: 'STATUS_CHANGED',
      previousValue: previousStatus,
      newValue: safePayload.status,
      remark: safePayload.lostReason || '',
      performedBy: actor._id,
      performedByName: actor.name
    });
  }

  return getLeadById(tenantModels, existing._id, actor);
};

export const updateLeadStatus = async (tenantModels, leadId, { status, remark, lostReason }, actor) => {
  const { Lead, LeadActivity } = tenantModels;
  const lead = await Lead.findById(leadId);
  if (!lead) {
    throw new ApiError(404, 'Lead not found');
  }

  if (actor.role === ROLES.SALES_EMPLOYEE && !hasAssigneeAccess(lead, actor._id)) {
    throw new ApiError(403, 'Access denied to update status for this lead');
  }

  const previousStatus = lead.status;
  lead.status = status;
  if (lostReason) lead.lostReason = lostReason;
  await lead.save();

  await LeadActivity.create({
    leadId: lead._id,
    customerId: lead.customerId || null,
    activityType: 'STATUS_CHANGED',
    previousValue: previousStatus,
    newValue: status,
    remark: remark || lostReason || '',
    performedBy: actor._id,
    performedByName: actor.name
  });

  return getLeadById(tenantModels, lead._id, actor);
};

export const assignLead = async (tenantModels, leadId, { assignedTo, remark }, actor, activeCompany) => {
  const { Lead, LeadActivity, FollowUp } = tenantModels;
  const lead = await Lead.findById(leadId);
  if (!lead) {
    throw new ApiError(404, 'Lead not found');
  }

  const employee = await verifyCompanyEmployee(assignedTo, activeCompany._id);
  const previousAssignee = lead.assignedTo ? String(lead.assignedTo) : 'Unassigned';

  lead.assignedTo = assignedTo;
  lead.assignedToIds = [assignedTo];
  lead.assignmentMode = ASSIGNMENT_MODES.MANUAL;
  if (lead.status === 'New Enquiry') {
    lead.status = 'Assigned';
  }
  await lead.save();

  await FollowUp.updateMany(
    { leadId: lead._id, status: 'PENDING' },
    { $set: { assignedTo, assignedToIds: [assignedTo] } }
  );

  await LeadActivity.create({
    leadId: lead._id,
    customerId: lead.customerId || null,
    activityType: 'ASSIGNED',
    previousValue: previousAssignee,
    newValue: employee.name,
    remark: remark || `Assigned to ${employee.name}`,
    performedBy: actor._id,
    performedByName: actor.name
  });

  return getLeadById(tenantModels, lead._id, actor);
};

export const addLeadRemark = async (tenantModels, leadId, { remark }, actor) => {
  const { Lead, LeadActivity } = tenantModels;
  const lead = await Lead.findById(leadId);
  if (!lead) {
    throw new ApiError(404, 'Lead not found');
  }

  if (actor.role === ROLES.SALES_EMPLOYEE && !hasAssigneeAccess(lead, actor._id)) {
    throw new ApiError(403, 'Access denied to add remarks to this lead');
  }

  return LeadActivity.create({
    leadId: lead._id,
    customerId: lead.customerId || null,
    activityType: 'REMARK_ADDED',
    remark,
    performedBy: actor._id,
    performedByName: actor.name
  });
};

export const convertLeadToCustomer = async (tenantModels, leadId, actor) => {
  const { Lead, Customer, FollowUp, LeadActivity } = tenantModels;
  const lead = await Lead.findById(leadId);
  if (!lead) {
    throw new ApiError(404, 'Lead not found');
  }

  if (actor.role === ROLES.SALES_EMPLOYEE && !hasAssigneeAccess(lead, actor._id)) {
    throw new ApiError(403, 'Access denied to convert this lead');
  }

  if (lead.customerId) {
    const existingCustomer = await Customer.findById(lead.customerId).lean();
    if (existingCustomer) {
      return existingCustomer;
    }
  }

  const customer = await Customer.create({
    customerName: lead.customerOrCompanyName,
    contactPerson: lead.contactPerson,
    mobileNumber: lead.mobileNumber,
    email: lead.email || '',
    address: lead.address || '',
    city: lead.city || '',
    state: lead.state || '',
    remarks: lead.remarks || '',
    assignedTo: lead.assignedTo || actor._id,
    labelIds: lead.labelIds || [],
    createdBy: actor._id
  });

  lead.customerId = customer._id;
  await lead.save();

  await Promise.all([
    FollowUp.updateMany({ leadId: lead._id, customerId: null }, { $set: { customerId: customer._id } }),
    LeadActivity.updateMany({ leadId: lead._id, customerId: null }, { $set: { customerId: customer._id } })
  ]);

  return customer;
};

export const deleteLead = async (tenantModels, leadId) => {
  const { Lead, LeadActivity, FollowUp, Contact } = tenantModels;
  const lead = await Lead.findByIdAndDelete(leadId);
  if (!lead) {
    throw new ApiError(404, 'Lead not found');
  }

  await Promise.all([
    LeadActivity.deleteMany({ leadId }),
    FollowUp.deleteMany({ leadId }),
    lead.contactId
      ? Contact.updateOne(
          { _id: lead.contactId, convertedLeadId: leadId },
          { $set: { status: 'NEW', convertedLeadId: null, convertedAt: null } }
        )
      : Promise.resolve()
  ]);

  return lead;
};

