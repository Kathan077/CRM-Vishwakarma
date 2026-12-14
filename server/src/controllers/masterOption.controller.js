import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as masterOptionService from '../services/masterOption.service.js';

export const listMasterOptions = asyncHandler(async (req, res) => {
  const data = await masterOptionService.listMasterOptions(
    req.tenantModels,
    req.query,
    req.activeCompany
  );
  res.status(200).json(new ApiResponse(200, data, 'Master options fetched'));
});

export const createMasterOption = asyncHandler(async (req, res) => {
  const created = await masterOptionService.createMasterOption(req.tenantModels, req.body, req.user);
  res.status(201).json(new ApiResponse(201, created, 'Master option added'));
});

export const updateMasterOption = asyncHandler(async (req, res) => {
  const updated = await masterOptionService.updateMasterOption(
    req.tenantModels,
    req.params.id,
    req.body
  );
  res.status(200).json(new ApiResponse(200, updated, 'Master option updated'));
});

export const deleteMasterOption = asyncHandler(async (req, res) => {
  await masterOptionService.deleteMasterOption(req.tenantModels, req.params.id);
  res.status(200).json(new ApiResponse(200, null, 'Master option deleted'));
});

