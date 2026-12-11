import { ROLES } from '../config/constants.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as whatsappService from '../services/whatsapp.service.js';

export const getStatus = asyncHandler(async (req, res) => {
  const status = await whatsappService.getWhatsAppStatus(req.user._id);
  const canManageConnection = [ROLES.SUPER_ADMIN, ROLES.ADMIN].includes(req.user.role);
  res
    .status(200)
    .json(new ApiResponse(200, { ...status, canManageConnection }, 'Central office WhatsApp status fetched'));
});

export const connect = asyncHandler(async (req, res) => {
  const status = await whatsappService.connectUserWhatsApp(req.user._id);
  res
    .status(200)
    .json(new ApiResponse(200, { ...status, canManageConnection: true }, 'Central office WhatsApp connection initiated'));
});

export const disconnect = asyncHandler(async (req, res) => {
  const status = await whatsappService.disconnectUserWhatsApp(req.user._id);
  res
    .status(200)
    .json(new ApiResponse(200, { ...status, canManageConnection: true }, 'Central office WhatsApp disconnected'));
});

