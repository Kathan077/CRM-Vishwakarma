import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as leadAssignmentService from '../services/leadAssignment.service.js';

export const listRules = asyncHandler(async (req, res) => {
  const rules = await leadAssignmentService.listAssignmentRules(req.tenantModels);
  res.status(200).json(new ApiResponse(200, rules, 'Assignment rules fetched'));
});

export const matchRule = asyncHandler(async (req, res) => {
  const match = await leadAssignmentService.resolveAutoAssignedEmployeeDetails(
    req.tenantModels,
    { state: req.query.state, city: req.query.city },
    req.activeCompany._id
  );
  res.status(200).json(
    new ApiResponse(
      200,
      match
        ? {
            matched: true,
            assignedTo: String(match.assignedTo),
            assignedToName: match.assignedToUser?.name || '',
            assignedToIds: (match.assignedToIds || []).map(String),
            assignedToNames: (match.assignedToUsers || []).map((u) => u.name).filter(Boolean),
            matchedBy: match.matchedBy,
            state: match.state,
            city: match.city
          }
        : { matched: false },
      'Geo assignment match checked'
    )
  );
});

export const createRule = asyncHandler(async (req, res) => {
  const rule = await leadAssignmentService.createAssignmentRule(
    req.tenantModels,
    req.body,
    req.user,
    req.activeCompany
  );
  res.status(201).json(new ApiResponse(201, rule, 'Assignment rule created'));
});

export const updateRule = asyncHandler(async (req, res) => {
  const rule = await leadAssignmentService.updateAssignmentRule(
    req.tenantModels,
    req.params.id,
    req.body,
    req.activeCompany,
    req.user
  );
  res.status(200).json(new ApiResponse(200, rule, 'Assignment rule updated'));
});

export const applyRule = asyncHandler(async (req, res) => {
  const stats = await leadAssignmentService.applyAssignmentRuleById(
    req.tenantModels,
    req.params.id,
    req.user,
    req.activeCompany
  );
  res
    .status(200)
    .json(new ApiResponse(200, stats, 'Rule applied to existing unassigned records'));
});

export const deleteRule = asyncHandler(async (req, res) => {
  await leadAssignmentService.deleteAssignmentRule(req.tenantModels, req.params.id);
  res.status(200).json(new ApiResponse(200, null, 'Assignment rule deleted'));
});

