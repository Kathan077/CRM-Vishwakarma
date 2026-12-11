import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as userService from '../services/user.service.js';
import { getRoleTemplatePermissions } from '../services/permission.service.js';

export const listUsers = asyncHandler(async (req, res) => {
  const { items, meta } = await userService.listUsers(req.query, req.user, req.activeCompany);
  res.status(200).json(new ApiResponse(200, items, 'Users fetched', meta));
});

export const listCompanyEmployees = asyncHandler(async (req, res) => {
  const employees = await userService.listCompanyEmployees(req.activeCompany._id);
  res.status(200).json(new ApiResponse(200, employees, 'Company employees fetched'));
});

export const getUser = asyncHandler(async (req, res) => {
  const user = await userService.getUserById(req.params.id, req.user, req.activeCompany);
  res.status(200).json(new ApiResponse(200, user, 'User fetched'));
});

export const createUser = asyncHandler(async (req, res) => {
  const user = await userService.createUser(req.body, req.user, req.activeCompany, req.ip);
  res.status(201).json(new ApiResponse(201, user, 'User created successfully'));
});

export const updateUser = asyncHandler(async (req, res) => {
  const user = await userService.updateUser(
    req.params.id,
    req.body,
    req.user,
    req.activeCompany,
    req.ip
  );
  res.status(200).json(new ApiResponse(200, user, 'User updated successfully'));
});

export const updateUserPermissions = asyncHandler(async (req, res) => {
  const user = await userService.updateUserPermissions(
    req.params.id,
    req.body.permissions,
    req.user,
    req.activeCompany,
    req.ip
  );
  res.status(200).json(new ApiResponse(200, user, 'Permissions updated successfully'));
});

export const getRolePermissionTemplate = asyncHandler(async (req, res) => {
  const template = getRoleTemplatePermissions(req.params.role);
  res.status(200).json(new ApiResponse(200, template, 'Role permission template fetched'));
});

