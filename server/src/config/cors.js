import { env } from './env.js';
import { ApiError } from '../utils/ApiError.js';

const LOCAL_DEV_ORIGIN_REGEX = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;
const DEFAULT_DEPLOYED_ORIGINS = ['https://crm-vishwakarma-client.vercel.app'];

export const corsOptions = {
  origin(origin, callback) {
    const normalizedOrigin = origin ? origin.trim().replace(/\/+$/, '') : '';
    if (
      !normalizedOrigin ||
      env.corsOrigins.includes('*') ||
      env.corsOrigins.includes(normalizedOrigin) ||
      DEFAULT_DEPLOYED_ORIGINS.includes(normalizedOrigin)
    ) {
      return callback(null, true);
    }
    if (env.nodeEnv === 'development' && LOCAL_DEV_ORIGIN_REGEX.test(normalizedOrigin)) {
      return callback(null, true);
    }
    return callback(new ApiError(403, `Origin ${origin} not allowed by CORS policy`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-company-id', 'x-client-mode']
};
