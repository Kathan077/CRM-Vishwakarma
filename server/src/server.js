import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { closeMasterDb, connectMasterDb } from './config/masterDb.js';
import { createApp } from './app.js';
import { startFollowUpReminderJob } from './jobs/followUpReminder.job.js';
import {
  restoreSavedWhatsAppSessions,
  shutdownWhatsAppSessions
} from './services/whatsapp.service.js';

const bootstrap = async () => {
  await connectMasterDb();

  const app = createApp();
  const server = app.listen(env.port, () => {
    logger.info(`Vishwakarma CRM API listening on port ${env.port} (${env.nodeEnv})`);
  });

  const reminderTask = startFollowUpReminderJob();
  restoreSavedWhatsAppSessions().catch(() => {});

  const shutdown = async (signal) => {
    logger.info(`${signal} received. Shutting down gracefully...`);
    if (reminderTask) reminderTask.stop();
    shutdownWhatsAppSessions();
    server.close(async () => {
      await closeMasterDb();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

bootstrap().catch((err) => {
  logger.error('Failed to start server:', err);
  process.exit(1);
});

