import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as followUpService from '../services/followUp.service.js';

export const listFollowUps = asyncHandler(async (req, res) => {
  const { items, meta } = await followUpService.listFollowUps(req.tenantModels, req.query, req.user);
  res.status(200).json(new ApiResponse(200, items, 'Follow-ups fetched', meta));
});

export const getCalendarSummary = asyncHandler(async (req, res) => {
  const data = await followUpService.getCalendarSummary(
    req.tenantModels,
    req.query,
    req.user,
    req.activeCompany
  );
  res.status(200).json(new ApiResponse(200, data, 'Follow-up calendar fetched'));
});

export const createFollowUp = asyncHandler(async (req, res) => {
  const followUp = await followUpService.createFollowUp(
    req.tenantModels,
    req.body,
    req.user,
    req.activeCompany
  );
  res.status(201).json(new ApiResponse(201, followUp, 'Follow-up scheduled'));
});

export const updateFollowUp = asyncHandler(async (req, res) => {
  const followUp = await followUpService.updateFollowUp(
    req.tenantModels,
    req.params.id,
    req.body,
    req.user,
    req.activeCompany
  );
  res.status(200).json(new ApiResponse(200, followUp, 'Follow-up updated'));
});

export const completeFollowUp = asyncHandler(async (req, res) => {
  const followUp = await followUpService.completeFollowUp(
    req.tenantModels,
    req.params.id,
    req.body,
    req.user
  );
  res.status(200).json(new ApiResponse(200, followUp, 'Follow-up marked completed'));
});

export const deleteFollowUp = asyncHandler(async (req, res) => {
  await followUpService.deleteFollowUp(req.tenantModels, req.params.id);
  res.status(200).json(new ApiResponse(200, null, 'Follow-up deleted'));
});

