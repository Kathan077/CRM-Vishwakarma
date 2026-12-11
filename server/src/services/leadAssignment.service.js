import { ROLES } from '../config/constants.js';
import { getMasterModels } from '../config/masterDb.js';
import { ApiError } from '../utils/ApiError.js';
import { getUsersMapByIds } from './user.service.js';

const escapeRegex = (val) => String(val).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Validates that an employee belongs to the active company before assignment.
 */
export const verifyCompanyEmployee = async (employeeId, companyId) => {
  const { User } = getMasterModels();
  const employee = await User.findOne({
    _id: employeeId,
    isActive: true,
    $or: [{ role: ROLES.SUPER_ADMIN }, { assignedCompanyIds: companyId }]
  })
    .select('name loginId role')
    .lean();

  if (!employee) {
    throw new ApiError(400, 'Selected employee is not active or does not belong to this company');
  }
  return employee;
};

/**
 * Finds the best matching active geographical rule (exact state+city first, then state fallback).
 */
export const resolveAutoAssignedEmployee = async (tenantModels, { state, city }) => {
  const { AssignmentRule } = tenantModels;
  if (!state) return null;

  const stateRegex = new RegExp(`^${escapeRegex(state.trim())}$`, 'i');

  if (city && city.trim()) {
    const cityRegex = new RegExp(`^${escapeRegex(city.trim())}$`, 'i');
    const exactMatch = await AssignmentRule.findOne({
      state: stateRegex,
      city: cityRegex,
      isActive: true
    })
      .sort({ priority: 1, createdAt: 1 })
      .lean();

    if (exactMatch) return exactMatch.assignedTo;
  }

  const stateFallback = await AssignmentRule.findOne({
    state: stateRegex,
    city: '',
    isActive: true
  })
    .sort({ priority: 1, createdAt: 1 })
    .lean();

  return stateFallback ? stateFallback.assignedTo : null;
};

export const listAssignmentRules = async (tenantModels) => {
  const { AssignmentRule } = tenantModels;
  const rules = await AssignmentRule.find().sort({ state: 1, city: 1, priority: 1 }).lean();
  const userMap = await getUsersMapByIds(rules.map((r) => r.assignedTo));

  return rules.map((rule) => ({
    ...rule,
    assignedToUser: userMap.get(String(rule.assignedTo)) || null
  }));
};

export const createAssignmentRule = async (tenantModels, payload, actor, activeCompany) => {
  await verifyCompanyEmployee(payload.assignedTo, activeCompany._id);
  const { AssignmentRule } = tenantModels;
  return AssignmentRule.create({
    ...payload,
    createdBy: actor._id
  });
};

export const updateAssignmentRule = async (tenantModels, ruleId, payload, activeCompany) => {
  if (payload.assignedTo) {
    await verifyCompanyEmployee(payload.assignedTo, activeCompany._id);
  }
  const { AssignmentRule } = tenantModels;
  const rule = await AssignmentRule.findByIdAndUpdate(
    ruleId,
    { $set: payload },
    { new: true, runValidators: true }
  );
  if (!rule) {
    throw new ApiError(404, 'Assignment rule not found');
  }
  return rule;
};

export const deleteAssignmentRule = async (tenantModels, ruleId) => {
  const { AssignmentRule } = tenantModels;
  const rule = await AssignmentRule.findByIdAndDelete(ruleId);
  if (!rule) {
    throw new ApiError(404, 'Assignment rule not found');
  }
  return rule;
};

