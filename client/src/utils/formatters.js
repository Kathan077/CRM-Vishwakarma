import { env } from '../config/env.js';

export const resolveAssetUrl = (assetPath = '') => {
  if (!assetPath) return '';
  if (/^https?:\/\//i.test(assetPath)) return assetPath;
  const origin = env.apiBaseUrl.replace(/\/api\/v1\/?$/, '');
  return `${origin}${assetPath.startsWith('/') ? '' : '/'}${assetPath}`;
};

export const formatINR = (amount) => {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2
  }).format(num);
};

export const formatNumber = (value) => {
  return new Intl.NumberFormat('en-IN').format(Number(value || 0));
};

export const formatDate = (value) => {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};

export const formatDateTime = (value) => {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

export const getInitials = (name = '') => {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const formatAssigneesSummary = (
  record,
  { fallback = 'Unassigned', full = false } = {}
) => {
  const users =
    Array.isArray(record?.assignedToUsers) && record.assignedToUsers.length > 0
      ? record.assignedToUsers
      : record?.assignedToUser
        ? [record.assignedToUser]
        : [];
  const names = users.map((u) => u?.name).filter(Boolean);
  if (names.length === 0) return fallback;
  if (full || names.length === 1) return names.join(', ');
  return `${names[0]} +${names.length - 1}`;
};

