import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ROLES } from '../config/constants.js';
import { getMasterModels } from '../config/masterDb.js';
import { ApiError } from '../utils/ApiError.js';
import { resolveEffectivePermissions } from '../middleware/permission.middleware.js';

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const parseDurationMs = (str) => {
  const match = /^(\d+)([smhd])$/.exec(String(str));
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const num = Number(match[1]);
  const unit = match[2];
  const multipliers = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return num * multipliers[unit];
};

const signAccessToken = (user, clientMode = 'web') => {
  return jwt.sign(
    {
      sub: String(user._id),
      loginId: user.loginId,
      role: user.role,
      clientMode
    },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );
};

const createRefreshTokenRecord = async (
  user,
  ipAddress = '',
  userAgent = '',
  clientMode = 'web'
) => {
  const { RefreshToken } = getMasterModels();
  const rawToken = jwt.sign(
    { sub: String(user._id), jti: crypto.randomUUID(), clientMode },
    env.jwtRefreshSecret,
    { expiresIn: env.jwtRefreshExpiresIn }
  );

  const expiresAt = new Date(Date.now() + parseDurationMs(env.jwtRefreshExpiresIn));
  await RefreshToken.create({
    userId: user._id,
    tokenHash: hashToken(rawToken),
    expiresAt,
    ipAddress,
    userAgent
  });

  return rawToken;
};

const loadUserCompanies = async (user) => {
  const { Company } = getMasterModels();
  if (user.role === ROLES.SUPER_ADMIN) {
    return Company.find({ isActive: true }).sort({ createdAt: 1 }).lean();
  }
  return Company.find({
    _id: { $in: user.assignedCompanyIds || [] },
    isActive: true
  })
    .sort({ createdAt: 1 })
    .lean();
};

export const loginUser = async ({
  loginId,
  password,
  clientMode = 'web',
  ipAddress,
  userAgent
}) => {
  const { User } = getMasterModels();
  const normalizedIdentifier = String(loginId || '').trim().toLowerCase();
  let user = await User.findOne({ loginId: normalizedIdentifier }).select('+passwordHash');
  if (!user && normalizedIdentifier.includes('@')) {
    user = await User.findOne({ email: normalizedIdentifier }).select('+passwordHash');
  }

  if (!user || !user.isActive) {
    throw new ApiError(401, 'Invalid login ID or password');
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    throw new ApiError(401, 'Invalid login ID or password');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const userObj = user.toObject();
  delete userObj.passwordHash;

  const normalizedMode = clientMode === 'mobile-readonly' ? 'mobile-readonly' : 'web';
  const [accessToken, refreshToken, companies] = await Promise.all([
    Promise.resolve(signAccessToken(userObj, normalizedMode)),
    createRefreshTokenRecord(userObj, ipAddress, userAgent, normalizedMode),
    loadUserCompanies(userObj)
  ]);

  return {
    accessToken,
    refreshToken,
    clientMode: normalizedMode,
    user: {
      ...userObj,
      effectivePermissions: resolveEffectivePermissions(userObj)
    },
    companies
  };
};

export const refreshSession = async ({ refreshToken, ipAddress, userAgent }) => {
  let decoded;
  try {
    decoded = jwt.verify(refreshToken, env.jwtRefreshSecret);
  } catch {
    throw new ApiError(401, 'Invalid or expired refresh token');
  }

  const { RefreshToken, User } = getMasterModels();
  const tokenHash = hashToken(refreshToken);
  const stored = await RefreshToken.findOne({ tokenHash, revokedAt: null });

  if (!stored || stored.expiresAt < new Date()) {
    throw new ApiError(401, 'Refresh token has been revoked or expired');
  }

  const user = await User.findById(decoded.sub).lean();
  if (!user || !user.isActive) {
    throw new ApiError(401, 'User account is inactive');
  }

  stored.revokedAt = new Date();
  await stored.save();

  const preservedMode = decoded.clientMode === 'mobile-readonly' ? 'mobile-readonly' : 'web';
  const newAccessToken = signAccessToken(user, preservedMode);
  const newRefreshToken = await createRefreshTokenRecord(
    user,
    ipAddress,
    userAgent,
    preservedMode
  );

  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
    clientMode: preservedMode
  };
};

export const logoutUser = async ({ refreshToken }) => {
  if (!refreshToken) return;
  const { RefreshToken } = getMasterModels();
  await RefreshToken.updateOne(
    { tokenHash: hashToken(refreshToken), revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
};

export const getCurrentUserProfile = async (user) => {
  const companies = await loadUserCompanies(user);
  return {
    user: {
      ...user,
      effectivePermissions: resolveEffectivePermissions(user)
    },
    companies
  };
};

export const changeUserPassword = async ({ userId, currentPassword, newPassword }) => {
  const { User, RefreshToken } = getMasterModels();
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) {
    throw new ApiError(400, 'Current password is incorrect');
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  await user.save();

  await RefreshToken.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
};

