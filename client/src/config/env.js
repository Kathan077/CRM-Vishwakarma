const rawApiBaseUrl = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1'
)
  .trim()
  .replace(/\/+$/, '');

export const env = {
  apiBaseUrl: rawApiBaseUrl.endsWith('/api/v1')
    ? rawApiBaseUrl
    : `${rawApiBaseUrl}/api/v1`
};

