import { env } from '../config/env.js';
import { MAX_COMPANIES, ROLES } from '../config/constants.js';
import { getMasterModels } from '../config/masterDb.js';
import { getTenantModels } from '../config/tenantDbManager.js';
import { ApiError } from '../utils/ApiError.js';
import { recordAuditLog } from './audit.service.js';

const toSlug = (text) =>
  String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const listCompanies = async (user) => {
  const { Company } = getMasterModels();
  if (user.role === ROLES.SUPER_ADMIN) {
    return Company.find().sort({ createdAt: 1 }).lean();
  }
  return Company.find({ _id: { $in: user.assignedCompanyIds || [] } })
    .sort({ createdAt: 1 })
    .lean();
};

export const getCompanyById = async (companyId, user) => {
  const { Company } = getMasterModels();
  if (
    user.role !== ROLES.SUPER_ADMIN &&
    !(user.assignedCompanyIds || []).map(String).includes(String(companyId))
  ) {
    throw new ApiError(403, 'Access denied to this company');
  }
  const company = await Company.findById(companyId).lean();
  if (!company) {
    throw new ApiError(404, 'Company not found');
  }
  return company;
};

export const createCompany = async (payload, actor, ipAddress) => {
  const { Company } = getMasterModels();
  const totalCount = await Company.countDocuments();
  if (totalCount >= MAX_COMPANIES) {
    throw new ApiError(400, `Maximum limit of ${MAX_COMPANIES} companies reached`);
  }

  const slug = payload.slug ? toSlug(payload.slug) : toSlug(payload.name);
  const dbName = `${env.tenantDbPrefix}${payload.codePrefix.toLowerCase()}`.slice(0, 36);

  const company = await Company.create({
    ...payload,
    slug,
    dbName
  });

  // Pre-register isolated tenant collections/indexes
  getTenantModels(company.dbName);

  await recordAuditLog({
    actorId: actor._id,
    actorLoginId: actor.loginId,
    companyId: company._id,
    module: 'companies',
    action: 'add',
    targetId: company._id,
    summary: `Created company ${company.name} (${company.gstNumber})`,
    ipAddress
  });

  return company;
};

export const updateCompany = async (companyId, payload, actor, ipAddress) => {
  const { Company } = getMasterModels();
  // Prevent mutating dbName or slug once tenant DB is provisioned
  const { dbName: _db, slug: _slug, ...safePayload } = payload;

  const company = await Company.findByIdAndUpdate(
    companyId,
    { $set: safePayload },
    { new: true, runValidators: true }
  );

  if (!company) {
    throw new ApiError(404, 'Company not found');
  }

  await recordAuditLog({
    actorId: actor._id,
    actorLoginId: actor.loginId,
    companyId: company._id,
    module: 'companies',
    action: 'edit',
    targetId: company._id,
    summary: `Updated company ${company.name}`,
    ipAddress
  });

  return company;
};

export const updateCompanyLogo = async (companyId, logoPath, actor, ipAddress) => {
  const { Company } = getMasterModels();
  const company = await Company.findByIdAndUpdate(
    companyId,
    { $set: { logoPath } },
    { new: true }
  );
  if (!company) {
    throw new ApiError(404, 'Company not found');
  }

  await recordAuditLog({
    actorId: actor._id,
    actorLoginId: actor.loginId,
    companyId: company._id,
    module: 'companies',
    action: 'edit',
    targetId: company._id,
    summary: `Updated logo for ${company.name}`,
    ipAddress
  });

  return company;
};

export const updateCompanyLetterhead = async (companyId, slot, imagePath, actor, ipAddress) => {
  if (!['header', 'footer'].includes(slot)) {
    throw new ApiError(400, 'Letterhead slot must be "header" or "footer"');
  }
  const field = slot === 'header' ? 'headerImagePath' : 'footerImagePath';
  const { Company } = getMasterModels();
  const company = await Company.findByIdAndUpdate(
    companyId,
    { $set: { [field]: imagePath || '' } },
    { new: true }
  );
  if (!company) {
    throw new ApiError(404, 'Company not found');
  }

  await recordAuditLog({
    actorId: actor._id,
    actorLoginId: actor.loginId,
    companyId: company._id,
    module: 'companies',
    action: 'edit',
    targetId: company._id,
    summary: `${imagePath ? 'Updated' : 'Removed'} ${slot} letterhead for ${company.name}`,
    ipAddress
  });

  return company;
};
