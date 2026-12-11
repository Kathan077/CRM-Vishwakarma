import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as leadAssignmentService from '../services/leadAssignment.service.js';

export const listRules = asyncHandler(async (req, res) => {
  const rules = await leadAssignmentService.listAssignmentRules(req.tenantModels);
  res.status(200).json(new ApiResponse(200, rules, 'Assignment rules fetched'));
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
    req.activeCompany
  );
  res.status(200).json(new ApiResponse(200, rule, 'Assignment rule updated'));
});

export const deleteRule = asyncHandler(async (req, res) => {
  await leadAssignmentService.deleteAssignmentRule(req.tenantModels, req.params.id);
  res.status(200).json(new ApiResponse(200, null, 'Assignment rule deleted'));
});

