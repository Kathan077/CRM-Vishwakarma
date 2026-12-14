import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { getMasterModels } from '../config/masterDb.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { assertMobileReadOnlyAllowed } from './mobileReadOnly.middleware.js';

export const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Authentication token missing or invalid');
  }

  const token = authHeader.slice(7).trim();
  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtAccessSecret);
  } catch {
    throw new ApiError(401, 'Invalid or expired access token');
  }

  const { User } = getMasterModels();
  const user = await User.findById(decoded.sub).lean();
  if (!user || !user.isActive) {
    throw new ApiError(401, 'User account is inactive or no longer exists');
  }

  req.user = user;
  req.clientMode = decoded.clientMode === 'mobile-readonly' ? 'mobile-readonly' : 'web';
  assertMobileReadOnlyAllowed(req);
  next();
});

