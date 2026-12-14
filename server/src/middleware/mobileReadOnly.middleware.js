import { ApiError } from '../utils/ApiError.js';

const SAFE_READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// Auth session lifecycle endpoints that must always work from Mobile
const ALWAYS_ALLOWED_MOBILE_MUTATIONS = [
  { method: 'POST', pattern: /^\/auth\/login$/i },
  { method: 'POST', pattern: /^\/auth\/refresh$/i },
  { method: 'POST', pattern: /^\/auth\/logout$/i }
];

// Whitelist for selective minimal write actions in Mobile App (empty = strict read-only)
const ALLOWED_MOBILE_SELECTIVE_WRITES = [
  // Example for future minimal edits when requested:
  // { method: 'POST', pattern: /^\/leads\/[^/]+\/remarks$/i },
  // { method: 'PATCH', pattern: /^\/follow-ups\/[^/]+\/complete$/i },
];

const normalizeApiSubPath = (req) => {
  const fullPath = String(req.originalUrl || req.url || '').split('?')[0];
  return fullPath.replace(/^\/api\/v1/i, '') || '/';
};

export const isMobileReadOnlyRequest = (req) => {
  const headerMode = String(req.headers?.['x-client-mode'] || '').trim().toLowerCase();
  return req.clientMode === 'mobile-readonly' || headerMode === 'mobile-readonly';
};

export const assertMobileReadOnlyAllowed = (req) => {
  if (!isMobileReadOnlyRequest(req)) return;

  const method = String(req.method || 'GET').toUpperCase();
  if (SAFE_READ_METHODS.has(method)) return;

  const subPath = normalizeApiSubPath(req);
  const allowedList = [...ALWAYS_ALLOWED_MOBILE_MUTATIONS, ...ALLOWED_MOBILE_SELECTIVE_WRITES];
  const isWhitelisted = allowedList.some(
    (rule) => rule.method === method && rule.pattern.test(subPath)
  );

  if (!isWhitelisted) {
    throw new ApiError(
      403,
      'Mobile Viewer is in Read-Only mode. Create, edit, and delete actions are disabled.'
    );
  }
};

export const mobileReadOnlyGuard = (req, _res, next) => {
  assertMobileReadOnlyAllowed(req);
  next();
};

