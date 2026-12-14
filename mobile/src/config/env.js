export const env = {
  apiBaseUrl: String(process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:5000/api/v1').replace(
    /\/+$/,
    ''
  )
};

export const getServerOrigin = () => env.apiBaseUrl.replace(/\/api\/v1\/?$/, '');

