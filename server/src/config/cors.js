import { env } from './env.js';
import { ApiError } from '../utils/ApiError.js';

const LOCAL_DEV_ORIGIN_REGEX = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;

export const corsOptions = {
  origin(origin, callback) {
    if (!origin || env.corsOrigins.includes(origin)) {
      return callback(null, true);
    }
    if (env.nodeEnv === 'development' && LOCAL_DEV_ORIGIN_REGEX.test(origin)) {
      return callback(null, true);
    }
    return callback(new ApiError(403, `Origin ${origin} not allowed by CORS policy`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-company-id']
};
