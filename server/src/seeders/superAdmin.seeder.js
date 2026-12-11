import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { ROLES } from '../config/constants.js';
import { getDefaultPermissionsForRole } from '../config/permissions.js';
import { closeMasterDb, connectMasterDb } from '../config/masterDb.js';
import { logger } from '../config/logger.js';

const seedSuperAdmin = async () => {
  const { models } = await connectMasterDb();
  const { User } = models;
  const { loginId, name, email, password } = env.seedSuperAdmin;

  const existing = await User.findOne({ loginId: loginId.toLowerCase() });
  if (existing) {
    logger.info(`Super Admin '${loginId}' already exists. Skipping.`);
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await User.create({
    loginId: loginId.toLowerCase(),
    name,
    email,
    passwordHash,
    role: ROLES.SUPER_ADMIN,
    assignedCompanyIds: [],
    permissions: getDefaultPermissionsForRole(ROLES.SUPER_ADMIN),
    isActive: true
  });

  logger.info(`Super Admin seeded successfully (loginId: ${loginId})`);
};

seedSuperAdmin()
  .catch((err) => {
    logger.error('Super Admin seeder failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeMasterDb();
  });

