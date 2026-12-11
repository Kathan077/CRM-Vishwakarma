import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as labelService from '../services/label.service.js';

export const listLabels = asyncHandler(async (req, res) => {
  const labels = await labelService.listLabels(req.tenantModels, req.query);
  res.status(200).json(new ApiResponse(200, labels, 'Custom labels fetched'));
});

export const createLabel = asyncHandler(async (req, res) => {
  const label = await labelService.createLabel(req.tenantModels, req.body, req.user);
  res.status(201).json(new ApiResponse(201, label, 'Custom label created'));
});

export const updateLabel = asyncHandler(async (req, res) => {
  const label = await labelService.updateLabel(req.tenantModels, req.params.id, req.body);
  res.status(200).json(new ApiResponse(200, label, 'Custom label updated'));
});

export const deleteLabel = asyncHandler(async (req, res) => {
  await labelService.deleteLabel(req.tenantModels, req.params.id);
  res.status(200).json(new ApiResponse(200, null, 'Custom label deleted'));
});

