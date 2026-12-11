import bcrypt from 'bcryptjs';
import { ROLES } from '../config/constants.js';
import { getDefaultPermissionsForRole } from '../config/permissions.js';
import { getMasterModels } from '../config/masterDb.js';
import { ApiError } from '../utils/ApiError.js';
import { parsePaginationParams, buildPaginationMeta, buildSearchRegex } from '../utils/paginationHelper.js';
import { resolveEffectivePermissions } from '../middleware/permission.middleware.js';
import { sanitizePermissionsInput } from './permission.service.js';
import { recordAuditLog } from './audit.service.js';

const COMPANY_ADMIN_MANAGEABLE_ROLES = [ROLES.MANAGER, ROLES.SALES_EMPLOYEE];

const assertCanManageTargetRole = (actor, targetRole) => {
  if (actor.role === ROLES.SUPER_ADMIN) return;
  if (actor.role === ROLES.COMPANY_ADMIN) {
    if (!COMPANY_ADMIN_MANAGEABLE_ROLES.includes(targetRole)) {
      throw new ApiError(403, 'Company Admin can only manage Managers and Sales Employees');
    }
    return;
  }
  throw new ApiError(403, 'You are not authorized to manage user accounts');
};

export const listUsers = async (query, actor, activeCompany) => {
  const { User } = getMasterModels();
  const { page, limit, skip, sort } = parsePaginationParams(query);

  const filter = {};
  if (actor.role !== ROLES.SUPER_ADMIN) {
    filter.assignedCompanyIds = activeCompany._id;
    filter.role =
      query.role && query.role !== ROLES.SUPER_ADMIN
        ? query.role
        : { $ne: ROLES.SUPER_ADMIN };
  } else {
    if (query.companyId) {
      filter.assignedCompanyIds = query.companyId;
    }
    if (query.role) {
      filter.role = query.role;
    }
  }

  if (query.isActive !== undefined) {
    filter.isActive = query.isActive === 'true';
  }
  if (query.search) {
    const regex = buildSearchRegex(query.search);
    filter.$or = [{ name: regex }, { loginId: regex }, { email: regex }, { phone: regex }];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .populate('assignedCompanyIds', 'name slug codePrefix gstNumber')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter)
  ]);

  return {
    items: users.map((u) => ({
      ...u,
      effectivePermissions: resolveEffectivePermissions(u)
    })),
    meta: buildPaginationMeta(total, page, limit)
  };
};

export const listCompanyEmployees = async (companyId) => {
  const { User } = getMasterModels();
  return User.find({
    assignedCompanyIds: companyId,
    isActive: true,
    role: { $in: [ROLES.COMPANY_ADMIN, ROLES.MANAGER, ROLES.SALES_EMPLOYEE] }
  })
    .select('name loginId role phone email')
    .sort({ name: 1 })
    .lean();
};

export const getUsersMapByIds = async (userIds = []) => {
  const uniqueIds = [...new Set(userIds.filter(Boolean).map(String))];
  if (uniqueIds.length === 0) return new Map();

  const { User } = getMasterModels();
  const users = await User.find({ _id: { $in: uniqueIds } })
    .select('name loginId role phone email')
    .lean();

  return new Map(users.map((u) => [String(u._id), u]));
};

export const getUserById = async (userId, actor, activeCompany) => {
  const { User } = getMasterModels();
  const user = await User.findById(userId)
    .populate('assignedCompanyIds', 'name slug codePrefix gstNumber')
    .lean();

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  if (actor.role !== ROLES.SUPER_ADMIN) {
    const belongsToCompany = (user.assignedCompanyIds || []).some(
      (c) => String(c._id || c) === String(activeCompany._id)
    );
    if (!belongsToCompany || user.role === ROLES.SUPER_ADMIN) {
      throw new ApiError(403, 'Access denied to this user account');
    }
  }

  return {
    ...user,
    effectivePermissions: resolveEffectivePermissions(user)
  };
};

export const createUser = async (payload, actor, activeCompany, ipAddress) => {
  assertCanManageTargetRole(actor, payload.role);

  const { User, Company } = getMasterModels();
  let assignedCompanyIds = payload.assignedCompanyIds || [];

  if (actor.role === ROLES.COMPANY_ADMIN) {
    const actorIds = new Set((actor.assignedCompanyIds || []).map(String));
    const requestedIds = [...new Set((assignedCompanyIds || []).map(String))].filter(Boolean);
    if (requestedIds.length > 0) {
      const allAuthorized = requestedIds.every((id) => actorIds.has(id));
      if (!allAuthorized) {
        throw new ApiError(403, 'Access denied: cannot assign user outside your companies');
      }
      assignedCompanyIds = requestedIds;
    } else {
      assignedCompanyIds = [activeCompany._id];
    }
  } else if (payload.role !== ROLES.SUPER_ADMIN) {
    if (assignedCompanyIds.length === 0 && activeCompany) {
      assignedCompanyIds = [activeCompany._id];
    }
    assignedCompanyIds = [...new Set(assignedCompanyIds.map(String))].filter(Boolean);
    if (assignedCompanyIds.length === 0) {
      throw new ApiError(400, 'Non-Super-Admin users must be assigned to at least one company');
    }
    const validCompanies = await Company.countDocuments({ _id: { $in: assignedCompanyIds } });
    if (validCompanies !== assignedCompanyIds.length) {
      throw new ApiError(400, 'One or more assigned companies do not exist');
    }
  } else {
    assignedCompanyIds = [];
  }

  const passwordHash = await bcrypt.hash(payload.password, 12);
  const permissions = payload.permissions
    ? sanitizePermissionsInput(payload.permissions, payload.role === ROLES.SUPER_ADMIN)
    : getDefaultPermissionsForRole(payload.role);

  const user = await User.create({
    loginId: payload.loginId,
    name: payload.name,
    email: payload.email,
    phone: payload.phone,
    passwordHash,
    role: payload.role,
    assignedCompanyIds,
    permissions
  });

  await recordAuditLog({
    actorId: actor._id,
    actorLoginId: actor.loginId,
    companyId: assignedCompanyIds[0] || null,
    module: 'users',
    action: 'add',
    targetId: user._id,
    summary: `Created user ${user.loginId} with role ${user.role}`,
    ipAddress
  });

  const userObj = user.toObject();
  delete userObj.passwordHash;
  return {
    ...userObj,
    effectivePermissions: resolveEffectivePermissions(userObj)
  };
};

export const updateUser = async (userId, payload, actor, activeCompany, ipAddress) => {
  const { User } = getMasterModels();
  const targetUser = await User.findById(userId);
  if (!targetUser) {
    throw new ApiError(404, 'User not found');
  }

  if (actor.role !== ROLES.SUPER_ADMIN) {
    const belongs = (targetUser.assignedCompanyIds || []).map(String).includes(String(activeCompany._id));
    if (!belongs) {
      throw new ApiError(403, 'Access denied: user belongs to another company');
    }
    assertCanManageTargetRole(actor, targetUser.role);
    if (payload.role) {
      assertCanManageTargetRole(actor, payload.role);
    }
    delete payload.assignedCompanyIds;
  }

  const previousRole = targetUser.role;
  if (payload.password) {
    targetUser.passwordHash = await bcrypt.hash(payload.password, 12);
  }
  if (payload.name !== undefined) targetUser.name = payload.name;
  if (payload.email !== undefined) targetUser.email = payload.email;
  if (payload.phone !== undefined) targetUser.phone = payload.phone;
  if (payload.role !== undefined) targetUser.role = payload.role;
  if (payload.isActive !== undefined) targetUser.isActive = payload.isActive;
  if (payload.assignedCompanyIds !== undefined) {
    const uniqueCompanyIds = [...new Set((payload.assignedCompanyIds || []).map(String))].filter(Boolean);
    if (targetUser.role !== ROLES.SUPER_ADMIN && uniqueCompanyIds.length === 0) {
      throw new ApiError(400, 'Non-Super-Admin users must be assigned to at least one company');
    }
    if (targetUser.role !== ROLES.SUPER_ADMIN && uniqueCompanyIds.length > 0) {
      const { Company } = getMasterModels();
      const validCompanies = await Company.countDocuments({ _id: { $in: uniqueCompanyIds } });
      if (validCompanies !== uniqueCompanyIds.length) {
        throw new ApiError(400, 'One or more assigned companies do not exist');
      }
    }
    targetUser.assignedCompanyIds =
      targetUser.role === ROLES.SUPER_ADMIN ? [] : uniqueCompanyIds;
  }
  if (payload.permissions !== undefined) {
    targetUser.permissions = sanitizePermissionsInput(
      payload.permissions,
      targetUser.role === ROLES.SUPER_ADMIN
    );
    targetUser.markModified('permissions');
  } else if (payload.role && payload.role !== previousRole) {
    targetUser.permissions = getDefaultPermissionsForRole(payload.role);
    targetUser.markModified('permissions');
  }

  await targetUser.save();

  await recordAuditLog({
    actorId: actor._id,
    actorLoginId: actor.loginId,
    companyId: activeCompany?._id || targetUser.assignedCompanyIds?.[0] || null,
    module: 'users',
    action: 'edit',
    targetId: targetUser._id,
    summary: `Updated user ${targetUser.loginId}`,
    ipAddress
  });

  const userObj = targetUser.toObject();
  delete userObj.passwordHash;
  return {
    ...userObj,
    effectivePermissions: resolveEffectivePermissions(userObj)
  };
};

export const updateUserPermissions = async (userId, permissionsInput, actor, activeCompany, ipAddress) => {
  const { User } = getMasterModels();
  const targetUser = await User.findById(userId);
  if (!targetUser) {
    throw new ApiError(404, 'User not found');
  }

  if (actor.role !== ROLES.SUPER_ADMIN) {
    const belongs = (targetUser.assignedCompanyIds || []).map(String).includes(String(activeCompany._id));
    if (!belongs || !COMPANY_ADMIN_MANAGEABLE_ROLES.includes(targetUser.role)) {
      throw new ApiError(403, 'Cannot edit permissions for this user');
    }
  }

  targetUser.permissions = sanitizePermissionsInput(
    permissionsInput,
    targetUser.role === ROLES.SUPER_ADMIN
  );
  targetUser.markModified('permissions');
  await targetUser.save();

  await recordAuditLog({
    actorId: actor._id,
    actorLoginId: actor.loginId,
    companyId: activeCompany?._id || targetUser.assignedCompanyIds?.[0] || null,
    module: 'users',
    action: 'edit',
    targetId: targetUser._id,
    summary: `Updated module permissions for ${targetUser.loginId}`,
    ipAddress
  });

  const userObj = targetUser.toObject();
  delete userObj.passwordHash;
  return {
    ...userObj,
    effectivePermissions: resolveEffectivePermissions(userObj)
  };
};
