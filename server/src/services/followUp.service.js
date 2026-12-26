import { ROLES } from '../config/constants.js';
import { ACTIONS, MODULES } from '../config/permissions.js';
import { hasModulePermission } from '../middleware/permission.middleware.js';
import { ApiError } from '../utils/ApiError.js';
import { getTodayRange } from '../utils/dateHelper.js';
import { parsePaginationParams, buildPaginationMeta } from '../utils/paginationHelper.js';
import { getUsersMapByIds, listCompanyEmployees } from './user.service.js';
import {
  buildAssigneeScopeOr,
  hasAssigneeAccess,
  normalizeAssigneeIds,
  verifyCompanyEmployee
} from './leadAssignment.service.js';
import { updateLeadStatus } from './lead.service.js';

const LEAD_POPULATE_FIELDS =
  'leadNumber customerOrCompanyName contactPerson mobileNumber city state status source assignedTo assignedToIds remarks';
const CUSTOMER_POPULATE_FIELDS = 'customerName contactPerson mobileNumber city state';

const toIstDateKey = (dateInput) =>
  new Date(dateInput).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

const resolveMonthWindow = (monthParam) => {
  const fallbackKey = toIstDateKey(new Date()).slice(0, 7);
  const raw = typeof monthParam === 'string' && /^\d{4}-\d{2}$/.test(monthParam)
    ? monthParam
    : fallbackKey;
  const [yearNum, monthNum] = raw.split('-').map(Number);
  if (!yearNum || monthNum < 1 || monthNum > 12) {
    throw new ApiError(400, 'Invalid month format. Expected YYYY-MM');
  }
  const mm = String(monthNum).padStart(2, '0');
  const lastDay = new Date(yearNum, monthNum, 0).getDate();
  const dd = String(lastDay).padStart(2, '0');

  return {
    month: `${yearNum}-${mm}`,
    monthStart: new Date(`${yearNum}-${mm}-01T00:00:00.000+05:30`),
    monthEnd: new Date(`${yearNum}-${mm}-${dd}T23:59:59.999+05:30`)
  };
};

const resolveIstTodayWindow = () => {
  const now = new Date();
  const todayKey = toIstDateKey(now);
  return {
    now,
    todayKey,
    todayStart: new Date(`${todayKey}T00:00:00.000+05:30`),
    todayEnd: new Date(`${todayKey}T23:59:59.999+05:30`)
  };
};

const hydrateFollowUps = async (items = []) => {
  const userMap = await getUsersMapByIds(
    items.flatMap((f) => [f.assignedTo, ...(f.assignedToIds || [])])
  );
  return items.map((item) => {
    const ids = normalizeAssigneeIds(item.assignedTo, item.assignedToIds);
    const assignedToUsers = ids.map((id) => userMap.get(id)).filter(Boolean);
    const primaryUser =
      (item.assignedTo ? userMap.get(String(item.assignedTo)) || null : null) ||
      assignedToUsers[0] ||
      null;
    return {
      ...item,
      assignedToIds: ids,
      assignedToUser: primaryUser,
      assignedToUsers: assignedToUsers.length > 0 ? assignedToUsers : primaryUser ? [primaryUser] : []
    };
  });
};

const getHydratedFollowUpById = async (tenantModels, followUpId) => {
  const { FollowUp } = tenantModels;
  const item = await FollowUp.findById(followUpId)
    .populate('leadId', LEAD_POPULATE_FIELDS)
    .populate('customerId', CUSTOMER_POPULATE_FIELDS)
    .lean();
  if (!item) return null;
  const [hydrated] = await hydrateFollowUps([item]);
  return hydrated;
};

const assertLeadStagePermission = async (tenantModels, actor, leadId, leadStatus) => {
  if (!leadStatus || !leadId) return;
  const { Lead } = tenantModels;
  const lead = await Lead.findById(leadId).select('status assignedTo assignedToIds').lean();
  if (!lead || lead.status === leadStatus) return;

  if (!hasModulePermission(actor, MODULES.LEADS, ACTIONS.EDIT)) {
    throw new ApiError(
      403,
      'Permission denied: requires edit access on Leads to change pipeline stage'
    );
  }
  if (actor.role === ROLES.SALES_EMPLOYEE && !hasAssigneeAccess(lead, actor._id)) {
    throw new ApiError(403, 'Access denied to update status for this lead');
  }
};

const syncLeadPipelineStage = async (
  tenantModels,
  leadId,
  { leadStatus, lostReason, remark },
  actor
) => {
  if (!leadId || !leadStatus) return;
  const { Lead } = tenantModels;
  const lead = await Lead.findById(leadId).select('status lostReason');
  if (!lead) return;

  const isStatusDifferent = lead.status !== leadStatus;
  const isLostReasonUpdated =
    leadStatus === 'Lost' && lostReason && lead.lostReason !== lostReason;

  if (isStatusDifferent || isLostReasonUpdated) {
    await updateLeadStatus(
      tenantModels,
      leadId,
      { status: leadStatus, remark: remark || 'Updated from Follow-ups', lostReason },
      actor
    );
  }
};

export const listFollowUps = async (tenantModels, query = {}, actor) => {
  const { FollowUp, Lead } = tenantModels;
  const { page, limit, skip } = parsePaginationParams(query);

  const filter = {};
  if (actor.role === ROLES.SALES_EMPLOYEE) {
    filter.$and = filter.$and || [];
    filter.$and.push({ $or: buildAssigneeScopeOr(actor._id) });
  } else if (query.assignedTo) {
    filter.$and = filter.$and || [];
    filter.$and.push({ $or: buildAssigneeScopeOr(query.assignedTo) });
  }

  if (query.leadId) filter.leadId = query.leadId;
  if (query.customerId) filter.customerId = query.customerId;
  if (query.leadStage) {
    const stageLeadIds = await Lead.find({ status: query.leadStage }).distinct('_id');
    if (query.leadId) {
      const matchesRequested = stageLeadIds.some(
        (id) => String(id) === String(query.leadId)
      );
      filter.leadId = matchesRequested ? query.leadId : { $in: [] };
    } else {
      filter.leadId = { $in: stageLeadIds };
    }
  }
  if (query.status) filter.status = query.status;

  if (query.date && /^\d{4}-\d{2}-\d{2}$/.test(query.date)) {
    filter.scheduledAt = {
      $gte: new Date(`${query.date}T00:00:00.000+05:30`),
      $lte: new Date(`${query.date}T23:59:59.999+05:30`)
    };
  } else {
    const { start, end, now } = getTodayRange();
    if (query.bucket === 'today') {
      filter.status = 'PENDING';
      filter.scheduledAt = { $gte: start, $lte: end };
    } else if (query.bucket === 'upcoming') {
      filter.status = 'PENDING';
      filter.scheduledAt = { $gt: end };
    } else if (query.bucket === 'overdue') {
      filter.status = 'PENDING';
      filter.scheduledAt = { $lt: now };
    }
  }

  const [items, total] = await Promise.all([
    FollowUp.find(filter)
      .populate('leadId', LEAD_POPULATE_FIELDS)
      .populate('customerId', CUSTOMER_POPULATE_FIELDS)
      .sort({ scheduledAt: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    FollowUp.countDocuments(filter)
  ]);

  const hydrated = await hydrateFollowUps(items);

  return {
    items: hydrated,
    meta: buildPaginationMeta(total, page, limit)
  };
};

const buildEmployeeStatsList = (companyEmployees, followUpDocs = [], now = new Date()) => {
  const empLookup = new Map(
    companyEmployees.map((e) => [String(e._id), { _id: e._id, name: e.name, role: e.role }])
  );
  const statsMap = new Map();

  for (const emp of companyEmployees) {
    statsMap.set(String(emp._id), {
      userId: String(emp._id),
      name: emp.name,
      role: emp.role,
      total: 0,
      pending: 0,
      completed: 0,
      overdue: 0
    });
  }

  for (const item of followUpDocs) {
    const empId = String(item.assignedTo || '');
    if (!empId) continue;
    const empName = item.assignedToUser?.name || empLookup.get(empId)?.name || 'Unassigned';
    if (!statsMap.has(empId)) {
      statsMap.set(empId, {
        userId: empId,
        name: empName,
        role: item.assignedToUser?.role || empLookup.get(empId)?.role || '',
        total: 0,
        pending: 0,
        completed: 0,
        overdue: 0
      });
    }
    const stat = statsMap.get(empId);
    const schedDate = new Date(item.scheduledAt);
    const isOverdue = item.status === 'PENDING' && schedDate < now;
    stat.total += 1;
    if (item.status === 'PENDING') stat.pending += 1;
    if (item.status === 'COMPLETED') stat.completed += 1;
    if (isOverdue) stat.overdue += 1;
  }

  return [...statsMap.values()].sort(
    (a, b) => b.total - a.total || a.name.localeCompare(b.name)
  );
};

export const getCalendarSummary = async (tenantModels, query = {}, actor, activeCompany) => {
  const { FollowUp } = tenantModels;
  const { month, monthStart, monthEnd } = resolveMonthWindow(query.month);
  const { now, todayKey, todayStart, todayEnd } = resolveIstTodayWindow();

  const teamBaseFilter = {};
  if (actor.role === ROLES.SALES_EMPLOYEE) {
    teamBaseFilter.$and = [{ $or: buildAssigneeScopeOr(actor._id) }];
  }
  if (query.status) {
    teamBaseFilter.status = query.status;
  }
  if (query.leadId) teamBaseFilter.leadId = query.leadId;
  if (query.customerId) teamBaseFilter.customerId = query.customerId;

  const dateRangeOr = [
    { scheduledAt: { $gte: monthStart, $lte: monthEnd } },
    { scheduledAt: { $gte: todayStart, $lte: todayEnd } }
  ];
  const teamRangeFilter = {
    ...teamBaseFilter,
    $and: [...(teamBaseFilter.$and || []), { $or: dateRangeOr }]
  };

  const [rawTeamItems, companyEmployees] = await Promise.all([
    FollowUp.find(teamRangeFilter)
      .populate('leadId', LEAD_POPULATE_FIELDS)
      .populate('customerId', CUSTOMER_POPULATE_FIELDS)
      .sort({ scheduledAt: 1 })
      .lean(),
    actor.role === ROLES.SALES_EMPLOYEE
      ? Promise.resolve([{ _id: actor._id, name: actor.name, role: actor.role }])
      : listCompanyEmployees(activeCompany._id)
  ]);

  const hydratedTeamAll = await hydrateFollowUps(rawTeamItems);
  const hydratedFiltered =
    actor.role !== ROLES.SALES_EMPLOYEE && query.assignedTo
      ? hydratedTeamAll.filter((it) => hasAssigneeAccess(it, query.assignedTo))
      : hydratedTeamAll;

  const monthItems = [];
  const byDate = {};
  const empLookup = new Map(
    companyEmployees.map((e) => [String(e._id), { _id: e._id, name: e.name, role: e.role }])
  );

  for (const item of hydratedFiltered) {
    const schedDate = new Date(item.scheduledAt);
    const dateKey = toIstDateKey(schedDate);
    const empId = String(item.assignedTo);
    const empName =
      item.assignedToUser?.name || empLookup.get(empId)?.name || 'Unassigned';
    const isOverdue = item.status === 'PENDING' && schedDate < now;

    if (schedDate >= monthStart && schedDate <= monthEnd) {
      monthItems.push(item);

      if (!byDate[dateKey]) {
        byDate[dateKey] = {
          date: dateKey,
          total: 0,
          pending: 0,
          completed: 0,
          missed: 0,
          cancelled: 0,
          overdue: 0,
          byEmployee: {}
        };
      }
      const bucket = byDate[dateKey];
      bucket.total += 1;
      if (item.status === 'PENDING') bucket.pending += 1;
      else if (item.status === 'COMPLETED') bucket.completed += 1;
      else if (item.status === 'MISSED') bucket.missed += 1;
      else if (item.status === 'CANCELLED') bucket.cancelled += 1;
      if (isOverdue) bucket.overdue += 1;

      if (!bucket.byEmployee[empId]) {
        bucket.byEmployee[empId] = {
          userId: empId,
          name: empName,
          total: 0,
          pending: 0,
          completed: 0,
          overdue: 0
        };
      }
      bucket.byEmployee[empId].total += 1;
      if (item.status === 'PENDING') bucket.byEmployee[empId].pending += 1;
      if (item.status === 'COMPLETED') bucket.byEmployee[empId].completed += 1;
      if (isOverdue) bucket.byEmployee[empId].overdue += 1;
    }
  }

  Object.values(byDate).forEach((day) => {
    day.employees = Object.values(day.byEmployee).sort((a, b) => b.total - a.total);
    delete day.byEmployee;
  });

  const todayTeamDocs = hydratedTeamAll.filter(
    (item) => toIstDateKey(item.scheduledAt) === todayKey
  );
  const monthTeamDocs = hydratedTeamAll.filter((item) => {
    const d = new Date(item.scheduledAt);
    return d >= monthStart && d <= monthEnd;
  });

  const todayEmployeeCounts = buildEmployeeStatsList(companyEmployees, todayTeamDocs, now);
  const monthEmployeeCounts = buildEmployeeStatsList(companyEmployees, monthTeamDocs, now);

  return {
    month,
    todayKey,
    items: monthItems,
    teamMonthItems: monthTeamDocs,
    byDate,
    todayEmployeeCounts,
    monthEmployeeCounts
  };
};

export const createFollowUp = async (tenantModels, payload, actor, activeCompany) => {
  const { FollowUp, Lead, Customer, LeadActivity } = tenantModels;

  let linkedLead = null;
  if (payload.leadId) {
    linkedLead = await Lead.findById(payload.leadId).select('_id assignedTo assignedToIds').lean();
    if (!linkedLead) {
      throw new ApiError(404, 'Referenced lead not found');
    }
    if (actor.role === ROLES.SALES_EMPLOYEE && !hasAssigneeAccess(linkedLead, actor._id)) {
      throw new ApiError(403, 'Access denied to schedule follow-up for this lead');
    }
  }
  if (payload.customerId && !(await Customer.exists({ _id: payload.customerId }))) {
    throw new ApiError(404, 'Referenced customer not found');
  }

  await assertLeadStagePermission(tenantModels, actor, payload.leadId, payload.leadStatus);

  let assignedTo = payload.assignedTo || actor._id;

  if (actor.role !== ROLES.SALES_EMPLOYEE && payload.assignedTo) {
    await verifyCompanyEmployee(payload.assignedTo, activeCompany._id);
  } else {
    assignedTo = actor._id;
  }

  // Keep Geo shared team access on follow-ups scheduled for a shared Lead unless explicitly assigned to someone outside
  const leadPool = linkedLead ? normalizeAssigneeIds(linkedLead.assignedTo, linkedLead.assignedToIds) : [];
  const shouldShareWithLeadPool =
    leadPool.length > 1 && (!payload.assignedTo || leadPool.includes(String(assignedTo)));
  const assignedToIds = shouldShareWithLeadPool
    ? normalizeAssigneeIds(assignedTo, leadPool)
    : [String(assignedTo)];

  const followUp = await FollowUp.create({
    leadId: payload.leadId || null,
    customerId: payload.customerId || null,
    assignedTo,
    assignedToIds,
    scheduledAt: payload.scheduledAt,
    reminderNote: payload.reminderNote,
    createdBy: actor._id
  });

  if (followUp.leadId) {
    await Lead.updateOne(
      { _id: followUp.leadId },
      { $set: { nextFollowUpDate: followUp.scheduledAt } }
    );
  }

  await LeadActivity.create({
    leadId: followUp.leadId,
    customerId: followUp.customerId,
    activityType: 'FOLLOWUP_SCHEDULED',
    newValue: followUp.scheduledAt.toISOString(),
    remark: followUp.reminderNote,
    performedBy: actor._id,
    performedByName: actor.name
  });

  if (followUp.leadId && payload.leadStatus) {
    await syncLeadPipelineStage(
      tenantModels,
      followUp.leadId,
      {
        leadStatus: payload.leadStatus,
        lostReason: payload.lostReason,
        remark: `Pipeline stage set during follow-up scheduling: ${payload.reminderNote}`
      },
      actor
    );
  }

  return getHydratedFollowUpById(tenantModels, followUp._id);
};

export const completeFollowUp = async (
  tenantModels,
  followUpId,
  { outcomeRemarks, leadStatus, lostReason },
  actor
) => {
  const { FollowUp, LeadActivity } = tenantModels;
  const followUp = await FollowUp.findById(followUpId);
  if (!followUp) {
    throw new ApiError(404, 'Follow-up not found');
  }

  if (actor.role === ROLES.SALES_EMPLOYEE && !hasAssigneeAccess(followUp, actor._id)) {
    throw new ApiError(403, 'Access denied to complete this follow-up');
  }

  await assertLeadStagePermission(tenantModels, actor, followUp.leadId, leadStatus);

  followUp.status = 'COMPLETED';
  followUp.outcomeRemarks = outcomeRemarks;
  followUp.completedAt = new Date();
  await followUp.save();

  await LeadActivity.create({
    leadId: followUp.leadId,
    customerId: followUp.customerId,
    activityType: 'FOLLOWUP_COMPLETED',
    remark: outcomeRemarks,
    performedBy: actor._id,
    performedByName: actor.name
  });

  if (followUp.leadId && leadStatus) {
    await syncLeadPipelineStage(
      tenantModels,
      followUp.leadId,
      {
        leadStatus,
        lostReason,
        remark: `Updated on follow-up completion: ${outcomeRemarks}`
      },
      actor
    );
  }

  return getHydratedFollowUpById(tenantModels, followUp._id);
};

export const updateFollowUp = async (tenantModels, followUpId, payload, actor, activeCompany) => {
  const { FollowUp, Lead } = tenantModels;
  const followUp = await FollowUp.findById(followUpId);
  if (!followUp) {
    throw new ApiError(404, 'Follow-up not found');
  }

  if (actor.role === ROLES.SALES_EMPLOYEE && !hasAssigneeAccess(followUp, actor._id)) {
    throw new ApiError(403, 'Access denied to edit this follow-up');
  }

  const { leadStatus, lostReason, ...followUpFields } = payload;
  await assertLeadStagePermission(tenantModels, actor, followUp.leadId, leadStatus);

  if (
    followUpFields.assignedTo &&
    String(followUpFields.assignedTo) !== String(followUp.assignedTo)
  ) {
    if (actor.role === ROLES.SALES_EMPLOYEE) {
      throw new ApiError(403, 'Sales Employee cannot reassign follow-ups');
    }
    await verifyCompanyEmployee(followUpFields.assignedTo, activeCompany._id);
    followUpFields.assignedToIds = [String(followUpFields.assignedTo)];
  }

  Object.assign(followUp, followUpFields);
  await followUp.save();

  if (followUp.leadId && followUp.status === 'PENDING') {
    await Lead.updateOne(
      { _id: followUp.leadId },
      { $set: { nextFollowUpDate: followUp.scheduledAt } }
    );
  }

  if (followUp.leadId && leadStatus) {
    await syncLeadPipelineStage(
      tenantModels,
      followUp.leadId,
      {
        leadStatus,
        lostReason,
        remark: followUpFields.outcomeRemarks || followUpFields.reminderNote || 'Updated from Follow-ups'
      },
      actor
    );
  }

  return getHydratedFollowUpById(tenantModels, followUp._id);
};

export const deleteFollowUp = async (tenantModels, followUpId) => {
  const { FollowUp } = tenantModels;
  const deleted = await FollowUp.findByIdAndDelete(followUpId);
  if (!deleted) {
    throw new ApiError(404, 'Follow-up not found');
  }
  return deleted;
};

