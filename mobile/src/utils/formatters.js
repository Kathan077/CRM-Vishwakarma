import { getServerOrigin } from '../config/env';

export const resolveAssetUrl = (assetPath = '') => {
  if (!assetPath) return '';
  if (/^https?:\/\//i.test(assetPath)) return assetPath;
  const origin = getServerOrigin();
  return `${origin}${assetPath.startsWith('/') ? '' : '/'}${assetPath}`;
};

export const formatINR = (amount) => {
  const num = Number(amount || 0);
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(num);
  } catch {
    return `₹${Math.round(num).toLocaleString('en-IN')}`;
  }
};

export const formatCompactINR = (amount) => {
  const num = Number(amount || 0);
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2)}Cr`;
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(2)}L`;
  if (abs >= 1e3) return `${sign}₹${(abs / 1e3).toFixed(1)}K`;
  return formatINR(num);
};

export const formatNumber = (value) => Number(value || 0).toLocaleString('en-IN');

export const formatDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};

export const formatDateTime = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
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

