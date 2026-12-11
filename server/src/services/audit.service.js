import { getMasterModels } from '../config/masterDb.js';

export const recordAuditLog = async ({
  actorId,
  actorLoginId,
  companyId = null,
  module,
  action,
  targetId = '',
  summary = '',
  metadata = {},
  ipAddress = ''
}) => {
  try {
    const { AuditLog } = getMasterModels();
    await AuditLog.create({
      actorId,
      actorLoginId,
      companyId,
      module,
      action,
      targetId: String(targetId || ''),
      summary,
      metadata,
      ipAddress
    });
  } catch {
    // Audit logging must not crash primary business transactions
  }
};

