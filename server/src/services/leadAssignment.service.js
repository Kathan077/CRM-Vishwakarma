import { ASSIGNMENT_MODES, ROLES } from '../config/constants.js';
import { getMasterModels } from '../config/masterDb.js';
import { ApiError } from '../utils/ApiError.js';
import { getUsersMapByIds } from './user.service.js';

const escapeRegex = (val) => String(val).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Normalizes and deduplicates employee ObjectId strings from single/array inputs.
 */
export const normalizeAssigneeIds = (primaryId = null, idList = []) => {
  const seen = new Set();
  const out = [];
  const candidates = [...(Array.isArray(idList) ? idList : []), ...(primaryId ? [primaryId] : [])];
  for (const item of candidates) {
    if (!item) continue;
    const str = String(item._id || item).trim();
    if (!str || seen.has(str)) continue;
    seen.add(str);
    out.push(str);
  }
  return out;
};

/**
 * Checks whether an employee is either the primary assignee or part of the shared assignee pool.
 */
export const hasAssigneeAccess = (record, actorId) => {
  if (!record || !actorId) return false;
  const aid = String(actorId);
  if (record.assignedTo && String(record.assignedTo) === aid) return true;
  if (Array.isArray(record.assignedToIds)) {
    return record.assignedToIds.some((id) => String(id) === aid);
  }
  return false;
};

/**
 * Mongo $or clauses matching records visible to a specific employee (primary or shared pool).
 */
export const buildAssigneeScopeOr = (actorId) => [
  { assignedTo: actorId },
  { assignedToIds: actorId }
];

const sameIdSet = (a = [], b = []) => {
  const sa = normalizeAssigneeIds(null, a);
  const sb = normalizeAssigneeIds(null, b);
  if (sa.length !== sb.length) return false;
  const setB = new Set(sb);
  return sa.every((id) => setB.has(id));
};

/**
 * Validates that multiple employees are active and belong to the active company.
 */
export const verifyCompanyEmployees = async (employeeIds = [], companyId) => {
  const uniqueIds = normalizeAssigneeIds(null, employeeIds);
  if (uniqueIds.length === 0) {
    throw new ApiError(400, 'Select at least one active employee');
  }

  const { User } = getMasterModels();
  const users = await User.find({
    _id: { $in: uniqueIds },
    isActive: true,
    $or: [{ role: ROLES.SUPER_ADMIN }, { assignedCompanyIds: companyId }]
  })
    .select('name loginId role phone email')
    .lean();

  const userMap = new Map(users.map((u) => [String(u._id), u]));
  if (userMap.size !== uniqueIds.length) {
    throw new ApiError(
      400,
      'One or more selected employees are inactive or do not belong to this company'
    );
  }

  return uniqueIds.map((id) => userMap.get(id));
};

/**
 * Validates that an employee belongs to the active company before assignment.
 */
export const verifyCompanyEmployee = async (employeeId, companyId) => {
  const [employee] = await verifyCompanyEmployees([employeeId], companyId);
  return employee;
};

const getRuleEmployeeIds = (rule) =>
  normalizeAssigneeIds(rule?.assignedTo, rule?.assignedToIds);

/**
 * Resolves all equal-priority active employees for a geo match (State+City first, then State fallback).
 */
export const resolveAutoAssignedEmployeeDetails = async (
  tenantModels,
  { state, city },
  companyId = null
) => {
  const { AssignmentRule } = tenantModels;
  const cleanState = String(state || '').trim();
  if (!cleanState) return null;

  const cleanCity = String(city || '').trim();
  const stateRegex = new RegExp(`^${escapeRegex(cleanState)}$`, 'i');

  const [exactMatches, fallbackMatches] = await Promise.all([
    cleanCity
      ? AssignmentRule.find({
          state: stateRegex,
          city: new RegExp(`^${escapeRegex(cleanCity)}$`, 'i'),
          isActive: true
        })
          .sort({ createdAt: 1 })
          .lean()
      : Promise.resolve([]),
    AssignmentRule.find({
      state: stateRegex,
      city: { $in: ['', null] },
      isActive: true
    })
      .sort({ createdAt: 1 })
      .lean()
  ]);

  if (exactMatches.length === 0 && fallbackMatches.length === 0) return null;

  const allRules = [...exactMatches, ...fallbackMatches];
  const allUserIds = [...new Set(allRules.flatMap((r) => getRuleEmployeeIds(r)))];
  if (allUserIds.length === 0) return null;

  const { User } = getMasterModels();
  const userFilter = {
    _id: { $in: allUserIds },
    isActive: true
  };
  if (companyId) {
    userFilter.$or = [{ role: ROLES.SUPER_ADMIN }, { assignedCompanyIds: companyId }];
  }

  const activeUsers = await User.find(userFilter).select('name loginId role phone email').lean();
  const userMap = new Map(activeUsers.map((u) => [String(u._id), u]));

  const collectActiveUsers = (ruleList) => {
    const seen = new Set();
    const users = [];
    const ruleIds = [];
    for (const rule of ruleList) {
      let ruleContributed = false;
      for (const id of getRuleEmployeeIds(rule)) {
        const u = userMap.get(id);
        if (!u) continue;
        ruleContributed = true;
        if (!seen.has(id)) {
          seen.add(id);
          users.push(u);
        }
      }
      if (ruleContributed) {
        ruleIds.push(rule._id);
      }
    }
    return { users, ruleIds };
  };

  const exactResolved = collectActiveUsers(exactMatches);
  if (exactResolved.users.length > 0) {
    return {
      assignedTo: exactResolved.users[0]._id,
      assignedToUser: exactResolved.users[0],
      assignedToIds: exactResolved.users.map((u) => u._id),
      assignedToUsers: exactResolved.users,
      ruleId: exactResolved.ruleIds[0],
      ruleIds: exactResolved.ruleIds,
      matchedBy: 'CITY',
      state: exactMatches[0].state,
      city: exactMatches[0].city || cleanCity
    };
  }

  const fallbackResolved = collectActiveUsers(fallbackMatches);
  if (fallbackResolved.users.length > 0) {
    return {
      assignedTo: fallbackResolved.users[0]._id,
      assignedToUser: fallbackResolved.users[0],
      assignedToIds: fallbackResolved.users.map((u) => u._id),
      assignedToUsers: fallbackResolved.users,
      ruleId: fallbackResolved.ruleIds[0],
      ruleIds: fallbackResolved.ruleIds,
      matchedBy: 'STATE',
      state: fallbackMatches[0].state,
      city: ''
    };
  }

  return null;
};

/**
 * Convenience helper returning the primary matched executive ID or null.
 */
export const resolveAutoAssignedEmployee = async (
  tenantModels,
  { state, city },
  companyId = null
) => {
  const details = await resolveAutoAssignedEmployeeDetails(
    tenantModels,
    { state, city },
    companyId
  );
  return details ? details.assignedTo : null;
};

/**
 * Syncs existing unassigned or Geo-AUTO Contacts and Leads in the rule's state/city
 * to all active equal-priority employees matched for that territory (never touches MANUAL specific assignments).
 */
export const applyRuleToUnassignedRecords = async (
  tenantModels,
  rule,
  actor,
  activeCompany
) => {
  const ruleIds = getRuleEmployeeIds(rule);
  if (!rule || !rule.isActive || !rule.state || ruleIds.length === 0) {
    return { contactsUpdated: 0, leadsUpdated: 0 };
  }

  await verifyCompanyEmployees(ruleIds, activeCompany._id);

  const { Contact, Lead, LeadActivity, FollowUp } = tenantModels;
  const stateRegex = new RegExp(`^${escapeRegex(rule.state.trim())}$`, 'i');
  const contactFilter = {
    state: stateRegex,
    status: { $ne: 'ARCHIVED' },
    $or: [{ assignedTo: null }, { assignmentMode: ASSIGNMENT_MODES.AUTO }]
  };
  const leadFilter = {
    state: stateRegex,
    $or: [{ assignedTo: null }, { assignmentMode: ASSIGNMENT_MODES.AUTO }]
  };

  if (rule.city && rule.city.trim()) {
    const cityRegex = new RegExp(`^${escapeRegex(rule.city.trim())}$`, 'i');
    contactFilter.city = cityRegex;
    leadFilter.city = cityRegex;
  }

  const [eligibleContacts, eligibleLeads] = await Promise.all([
    Contact.find(contactFilter).select('_id state city assignedTo assignedToIds').lean(),
    Lead.find(leadFilter).select('_id state city status assignedTo assignedToIds').lean()
  ]);

  const ruleIdStr = String(rule._id);
  let contactsUpdated = 0;
  for (const c of eligibleContacts) {
    const matched = await resolveAutoAssignedEmployeeDetails(
      tenantModels,
      { state: c.state, city: c.city },
      activeCompany._id
    );
    if (!matched || !matched.ruleIds.some((rid) => String(rid) === ruleIdStr)) continue;

    const existingIds = normalizeAssigneeIds(c.assignedTo, c.assignedToIds);
    const nextIds = matched.assignedToIds.map(String);
    if (String(c.assignedTo || '') === String(matched.assignedTo) && sameIdSet(existingIds, nextIds)) {
      continue;
    }

    await Contact.updateOne(
      { _id: c._id },
      {
        $set: {
          assignedTo: matched.assignedTo,
          assignedToIds: matched.assignedToIds,
          assignmentMode: ASSIGNMENT_MODES.AUTO
        }
      }
    );
    contactsUpdated += 1;
  }

  let leadsUpdated = 0;
  for (const l of eligibleLeads) {
    const matched = await resolveAutoAssignedEmployeeDetails(
      tenantModels,
      { state: l.state, city: l.city },
      activeCompany._id
    );
    if (!matched || !matched.ruleIds.some((rid) => String(rid) === ruleIdStr)) continue;

    const existingIds = normalizeAssigneeIds(l.assignedTo, l.assignedToIds);
    const nextIds = matched.assignedToIds.map(String);
    const nextStatus = l.status === 'New Enquiry' ? 'Assigned' : l.status;
    const isUnchanged =
      String(l.assignedTo || '') === String(matched.assignedTo) &&
      sameIdSet(existingIds, nextIds) &&
      l.status === nextStatus;
    if (isUnchanged) continue;

    await Lead.updateOne(
      { _id: l._id },
      {
        $set: {
          assignedTo: matched.assignedTo,
          assignedToIds: matched.assignedToIds,
          assignmentMode: ASSIGNMENT_MODES.AUTO,
          status: nextStatus
        }
      }
    );
    await FollowUp.updateMany(
      {
        leadId: l._id,
        status: 'PENDING',
        $or: [{ assignedTo: null }, { assignedTo: { $in: existingIds } }]
      },
      {
        $set: {
          assignedTo: matched.assignedTo,
          assignedToIds: matched.assignedToIds
        }
      }
    );
    await LeadActivity.create({
      leadId: l._id,
      activityType: 'ASSIGNED',
      previousValue: existingIds.length > 0 ? existingIds.join(', ') : 'Unassigned',
      newValue: matched.assignedToUsers.map((u) => u.name).join(', '),
      remark: `Auto-assigned via Geo Rule (${rule.state}${rule.city ? ` - ${rule.city}` : ''})`,
      performedBy: actor?._id || rule.createdBy,
      performedByName: actor?.name || 'System'
    });
    leadsUpdated += 1;
  }

  return { contactsUpdated, leadsUpdated };
};

const hydrateRuleRow = (rule, userMap) => {
  const ids = getRuleEmployeeIds(rule);
  const assignedToUsers = ids.map((id) => userMap.get(id)).filter(Boolean);
  return {
    ...rule,
    assignedToIds: ids,
    assignedToUser: assignedToUsers[0] || (rule.assignedTo ? userMap.get(String(rule.assignedTo)) || null : null),
    assignedToUsers
  };
};

export const listAssignmentRules = async (tenantModels) => {
  const { AssignmentRule } = tenantModels;
  const rules = await AssignmentRule.find().sort({ state: 1, city: 1, createdAt: 1 }).lean();
  const userMap = await getUsersMapByIds(rules.flatMap((r) => getRuleEmployeeIds(r)));

  return rules.map((rule) => hydrateRuleRow(rule, userMap));
};

export const createAssignmentRule = async (tenantModels, payload, actor, activeCompany) => {
  const { applyToExisting = false, assignedTo, assignedToIds, ...rest } = payload;
  const cleanIds = normalizeAssigneeIds(assignedTo, assignedToIds);
  await verifyCompanyEmployees(cleanIds, activeCompany._id);

  const { AssignmentRule } = tenantModels;
  const created = await AssignmentRule.create({
    ...rest,
    assignedTo: cleanIds[0],
    assignedToIds: cleanIds,
    priority: 1,
    createdBy: actor._id
  });
  const ruleObj = created.toObject();
  const userMap = await getUsersMapByIds(cleanIds);

  let syncStats = { contactsUpdated: 0, leadsUpdated: 0 };
  if (applyToExisting && ruleObj.isActive) {
    syncStats = await applyRuleToUnassignedRecords(tenantModels, ruleObj, actor, activeCompany);
  }

  return {
    ...hydrateRuleRow(ruleObj, userMap),
    syncStats
  };
};

export const updateAssignmentRule = async (
  tenantModels,
  ruleId,
  payload,
  activeCompany,
  actor = null
) => {
  const { applyToExisting = false, assignedTo, assignedToIds, ...rest } = payload;
  const updateData = { ...rest };

  if (assignedToIds !== undefined || assignedTo !== undefined) {
    const cleanIds = normalizeAssigneeIds(assignedTo, assignedToIds);
    await verifyCompanyEmployees(cleanIds, activeCompany._id);
    updateData.assignedTo = cleanIds[0];
    updateData.assignedToIds = cleanIds;
  }

  const { AssignmentRule } = tenantModels;
  const rule = await AssignmentRule.findByIdAndUpdate(
    ruleId,
    { $set: updateData },
    { new: true, runValidators: true }
  ).lean();
  if (!rule) {
    throw new ApiError(404, 'Assignment rule not found');
  }

  const ruleIds = getRuleEmployeeIds(rule);
  const userMap = await getUsersMapByIds(ruleIds);
  let syncStats = { contactsUpdated: 0, leadsUpdated: 0 };
  if (applyToExisting && rule.isActive) {
    syncStats = await applyRuleToUnassignedRecords(tenantModels, rule, actor, activeCompany);
  }

  return {
    ...hydrateRuleRow(rule, userMap),
    syncStats
  };
};

export const applyAssignmentRuleById = async (tenantModels, ruleId, actor, activeCompany) => {
  const { AssignmentRule } = tenantModels;
  const rule = await AssignmentRule.findById(ruleId).lean();
  if (!rule) {
    throw new ApiError(404, 'Assignment rule not found');
  }
  if (!rule.isActive) {
    throw new ApiError(400, 'Activate this rule before applying it to existing records');
  }
  return applyRuleToUnassignedRecords(tenantModels, rule, actor, activeCompany);
};

export const deleteAssignmentRule = async (tenantModels, ruleId) => {
  const { AssignmentRule } = tenantModels;
  const rule = await AssignmentRule.findByIdAndDelete(ruleId);
  if (!rule) {
    throw new ApiError(404, 'Assignment rule not found');
  }
  return rule;
};

