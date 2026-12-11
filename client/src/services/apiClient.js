import axios from 'axios';
import { env } from '../config/env.js';
import { tokenStorage } from '../utils/storage.js';

const apiClient = axios.create({
  baseURL: env.apiBaseUrl,
  headers: {
    'Content-Type': 'application/json'
  },
  timeout: 60000
});

let refreshPromise = null;

apiClient.interceptors.request.use(
  (config) => {
    const accessToken = tokenStorage.getAccessToken();
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }

    const modalCompanyId =
      typeof window !== 'undefined' ? window.__CRM_MODAL_COMPANY_ID__ : '';
    const activeCompanyId = modalCompanyId || tokenStorage.getActiveCompanyId();
    if (activeCompanyId && !config.headers['x-company-id']) {
      config.headers['x-company-id'] = activeCompanyId;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const requestUrl = originalRequest?.url || '';

    const isAuthEndpoint =
      requestUrl.includes('/auth/login') || requestUrl.includes('/auth/refresh');

    if (status === 401 && !originalRequest?._retry && !isAuthEndpoint) {
      const refreshToken = tokenStorage.getRefreshToken();
      if (!refreshToken) {
        tokenStorage.clearTokens();
        window.dispatchEvent(new CustomEvent('auth:session-expired'));
        return Promise.reject(error);
      }

      originalRequest._retry = true;

      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post(`${env.apiBaseUrl}/auth/refresh`, { refreshToken }, { timeout: 60000 })
            .then((res) => {
              const tokens = res.data?.data;
              if (!tokens?.accessToken) {
                throw new Error('Refresh response missing access token');
              }
              tokenStorage.setTokens(tokens);
              return tokens.accessToken;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }

        const newAccessToken = await refreshPromise;
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        tokenStorage.clearTokens();
        window.dispatchEvent(new CustomEvent('auth:session-expired'));
        return Promise.reject(refreshError);
      }
    }

    const serverMsg = error.response?.data?.message;
    if (serverMsg && typeof serverMsg === 'string') {
      error.message = serverMsg;
    }
    if (status !== undefined) {
      error.statusCode = status;
    }

    return Promise.reject(error);
  }
);

export default apiClient;

