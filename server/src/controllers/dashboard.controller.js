import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as dashboardService from '../services/dashboard.service.js';

export const getSuperAdminDashboard = asyncHandler(async (req, res) => {
  const data = await dashboardService.getSuperAdminDashboard(req.query);
  res.status(200).json(new ApiResponse(200, data, 'Super Admin dashboard fetched'));
});

export const getCompanyDashboard = asyncHandler(async (req, res) => {
  const data = await dashboardService.getCompanyDashboard(
    req.tenantModels,
    req.activeCompany,
    req.query
  );
  res.status(200).json(new ApiResponse(200, data, 'Company dashboard fetched'));
});

export const getEmployeeDashboard = asyncHandler(async (req, res) => {
  const data = await dashboardService.getEmployeeDashboard(
    req.tenantModels,
    req.user,
    req.activeCompany,
    req.query
  );
  res.status(200).json(new ApiResponse(200, data, 'Employee dashboard fetched'));
});

