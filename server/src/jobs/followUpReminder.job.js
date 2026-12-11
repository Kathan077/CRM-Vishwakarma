import cron from 'node-cron';
import { logger } from '../config/logger.js';
import { getMasterModels } from '../config/masterDb.js';
import { getTenantModels, resolveCompanyDbName } from '../config/tenantDbManager.js';

/**
 * Periodically marks overdue pending follow-ups as MISSED across all active company DBs.
 */
export const startFollowUpReminderJob = () => {
  const task = cron.schedule('*/30 * * * *', async () => {
    try {
      const { Company } = getMasterModels();
      const companies = await Company.find({ isActive: true }).lean();
      const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const seenDbs = new Set();

      for (const company of companies) {
        const targetDb = resolveCompanyDbName(company);
        if (!targetDb || seenDbs.has(targetDb)) continue;
        seenDbs.add(targetDb);
        const { FollowUp } = getTenantModels(targetDb);
        await FollowUp.updateMany(
          { status: 'PENDING', scheduledAt: { $lt: cutoff } },
          { $set: { status: 'MISSED' } }
        );
      }
    } catch (err) {
      logger.error('Follow-up reminder cron error:', err);
    }
  });

  return task;
};

