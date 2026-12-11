import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';
import { companySchema } from '../models/master/Company.model.js';
import { userSchema } from '../models/master/User.model.js';
import { refreshTokenSchema } from '../models/master/RefreshToken.model.js';
import { auditLogSchema } from '../models/master/AuditLog.model.js';

let masterConnection = null;
let masterModels = null;

/**
 * Establishes and caches the Master MongoDB connection (companies, users, tokens, audit logs).
 */
export const connectMasterDb = async () => {
  if (masterConnection && masterConnection.readyState === 1) {
    return { connection: masterConnection, models: masterModels };
  }

  masterConnection = mongoose.createConnection(env.mongodbUri, {
    dbName: env.masterDbName,
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 10000
  });

  await masterConnection.asPromise();

  masterModels = {
    Company: masterConnection.model('Company', companySchema),
    User: masterConnection.model('User', userSchema),
    RefreshToken: masterConnection.model('RefreshToken', refreshTokenSchema),
    AuditLog: masterConnection.model('AuditLog', auditLogSchema)
  };

  logger.info(`Connected to Master MongoDB database: ${env.masterDbName}`);
  return { connection: masterConnection, models: masterModels };
};

export const getMasterConnection = () => {
  if (!masterConnection) {
    throw new Error('Master DB has not been initialized. Call connectMasterDb() first.');
  }
  return masterConnection;
};

export const getMasterModels = () => {
  if (!masterModels) {
    throw new Error('Master models have not been initialized. Call connectMasterDb() first.');
  }
  return masterModels;
};

export const closeMasterDb = async () => {
  if (masterConnection) {
    await masterConnection.close();
    masterConnection = null;
    masterModels = null;
    logger.info('Master MongoDB connection closed.');
  }
};

