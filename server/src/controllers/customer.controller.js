import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as customerService from '../services/customer.service.js';

export const listCustomers = asyncHandler(async (req, res) => {
  const { items, meta } = await customerService.listCustomers(req.tenantModels, req.query, req.user);
  res.status(200).json(new ApiResponse(200, items, 'Customers fetched', meta));
});

export const getCustomerProfile = asyncHandler(async (req, res) => {
  const profile = await customerService.getCustomerProfileWithHistory(
    req.tenantModels,
    req.params.id,
    req.user
  );
  res.status(200).json(new ApiResponse(200, profile, 'Customer profile and history fetched'));
});

export const createCustomer = asyncHandler(async (req, res) => {
  const customer = await customerService.createCustomer(
    req.tenantModels,
    req.body,
    req.user,
    req.activeCompany
  );
  res.status(201).json(new ApiResponse(201, customer, 'Customer created successfully'));
});

export const updateCustomer = asyncHandler(async (req, res) => {
  const customer = await customerService.updateCustomer(
    req.tenantModels,
    req.params.id,
    req.body,
    req.user,
    req.activeCompany
  );
  res.status(200).json(new ApiResponse(200, customer, 'Customer updated successfully'));
});

export const assignCustomer = asyncHandler(async (req, res) => {
  const customer = await customerService.assignCustomer(
    req.tenantModels,
    req.params.id,
    req.body.assignedTo,
    req.activeCompany
  );
  res.status(200).json(new ApiResponse(200, customer, 'Customer assigned successfully'));
});

export const deleteCustomer = asyncHandler(async (req, res) => {
  await customerService.deleteCustomer(req.tenantModels, req.params.id);
  res.status(200).json(new ApiResponse(200, null, 'Customer deleted'));
});

