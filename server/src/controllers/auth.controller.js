import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as authService from '../services/auth.service.js';

export const login = asyncHandler(async (req, res) => {
  const headerMode = String(req.headers['x-client-mode'] || '').trim().toLowerCase();
  const clientMode =
    req.body.clientMode === 'mobile-readonly' || headerMode === 'mobile-readonly'
      ? 'mobile-readonly'
      : 'web';

  const result = await authService.loginUser({
    ...req.body,
    clientMode,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'] || ''
  });
  res.status(200).json(new ApiResponse(200, result, 'Logged in successfully'));
});

export const refresh = asyncHandler(async (req, res) => {
  const result = await authService.refreshSession({
    refreshToken: req.body.refreshToken,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'] || ''
  });
  res.status(200).json(new ApiResponse(200, result, 'Session refreshed'));
});

export const logout = asyncHandler(async (req, res) => {
  await authService.logoutUser({ refreshToken: req.body?.refreshToken });
  res.status(200).json(new ApiResponse(200, null, 'Logged out successfully'));
});

export const me = asyncHandler(async (req, res) => {
  const result = await authService.getCurrentUserProfile(req.user);
  res.status(200).json(new ApiResponse(200, result, 'Profile fetched'));
});

export const changePassword = asyncHandler(async (req, res) => {
  await authService.changeUserPassword({
    userId: req.user._id,
    ...req.body
  });
  res.status(200).json(new ApiResponse(200, null, 'Password updated successfully'));
});

