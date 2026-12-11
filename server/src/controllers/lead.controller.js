import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as leadService from '../services/lead.service.js';

export const listLeads = asyncHandler(async (req, res) => {
  const { items, meta } = await leadService.listLeads(req.tenantModels, req.query, req.user);
  res.status(200).json(new ApiResponse(200, items, 'Leads fetched', meta));
});

export const listLeadSources = asyncHandler(async (req, res) => {
  const sources = await leadService.listLeadSources(req.tenantModels);
  res.status(200).json(new ApiResponse(200, sources, 'Lead sources fetched'));
});

export const createLeadSource = asyncHandler(async (req, res) => {
  const created = await leadService.createLeadSource(req.tenantModels, req.body.label, req.user);
  res.status(201).json(new ApiResponse(201, created, 'Lead source added'));
});

export const getLeadPipeline = asyncHandler(async (req, res) => {
  const pipeline = await leadService.getLeadPipeline(req.tenantModels, req.query, req.user);
  res.status(200).json(new ApiResponse(200, pipeline, 'Lead pipeline fetched'));
});

export const getLead = asyncHandler(async (req, res) => {
  const lead = await leadService.getLeadById(req.tenantModels, req.params.id, req.user);
  res.status(200).json(new ApiResponse(200, lead, 'Lead details fetched'));
});

export const createLead = asyncHandler(async (req, res) => {
  const lead = await leadService.createLead(
    req.tenantModels,
    req.body,
    req.user,
    req.activeCompany
  );
  res.status(201).json(new ApiResponse(201, lead, 'Lead created successfully'));
});

export const updateLead = asyncHandler(async (req, res) => {
  const lead = await leadService.updateLead(
    req.tenantModels,
    req.params.id,
    req.body,
    req.user,
    req.activeCompany
  );
  res.status(200).json(new ApiResponse(200, lead, 'Lead updated successfully'));
});

export const updateLeadStatus = asyncHandler(async (req, res) => {
  const lead = await leadService.updateLeadStatus(
    req.tenantModels,
    req.params.id,
    req.body,
    req.user
  );
  res.status(200).json(new ApiResponse(200, lead, 'Lead status updated'));
});

export const assignLead = asyncHandler(async (req, res) => {
  const lead = await leadService.assignLead(
    req.tenantModels,
    req.params.id,
    req.body,
    req.user,
    req.activeCompany
  );
  res.status(200).json(new ApiResponse(200, lead, 'Lead assigned successfully'));
});

export const addLeadRemark = asyncHandler(async (req, res) => {
  const activity = await leadService.addLeadRemark(
    req.tenantModels,
    req.params.id,
    req.body,
    req.user
  );
  res.status(201).json(new ApiResponse(201, activity, 'Remark added'));
});

export const convertLeadToCustomer = asyncHandler(async (req, res) => {
  const customer = await leadService.convertLeadToCustomer(
    req.tenantModels,
    req.params.id,
    req.user
  );
  res.status(201).json(new ApiResponse(201, customer, 'Lead converted to customer'));
});

export const deleteLead = asyncHandler(async (req, res) => {
  await leadService.deleteLead(req.tenantModels, req.params.id);
  res.status(200).json(new ApiResponse(200, null, 'Lead deleted'));
});

