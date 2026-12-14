import axios from 'axios';
import { APP_POLICY } from '../config/appPolicy';
import { env } from '../config/env';
import { emitSessionExpired } from '../utils/authEvents';
import { sessionStorage } from '../utils/storage';

const apiClient = axios.create({
  baseURL: env.apiBaseUrl,
  headers: {
    'Content-Type': 'application/json'
  },
  timeout: 45000
});

let refreshPromise = null;

apiClient.interceptors.request.use(
  (config) => {
    const accessToken = sessionStorage.getAccessToken();
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }

    if (APP_POLICY.readOnlyMode && !config.headers['x-client-mode']) {
      config.headers['x-client-mode'] = 'mobile-readonly';
    }

    const activeCompanyId = sessionStorage.getActiveCompanyId();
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
      const refreshToken = sessionStorage.getRefreshToken();
      if (!refreshToken) {
        await sessionStorage.clearAll();
        emitSessionExpired();
        return Promise.reject(error);
      }

      originalRequest._retry = true;

      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post(
              `${env.apiBaseUrl}/auth/refresh`,
              { refreshToken },
              {
                timeout: 45000,
                headers: APP_POLICY.readOnlyMode
                  ? { 'x-client-mode': 'mobile-readonly' }
                  : undefined
              }
            )
            .then(async (res) => {
              const tokens = res.data?.data;
              if (!tokens?.accessToken) {
                throw new Error('Refresh response missing access token');
              }
              await sessionStorage.setTokens(tokens);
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
        await sessionStorage.clearAll();
        emitSessionExpired();
        return Promise.reject(refreshError);
      }
    }

    const serverMsg = error.response?.data?.message;
    if (serverMsg && typeof serverMsg === 'string') {
      error.message = serverMsg;
    } else if (!error.response && error.message === 'Network Error') {
      error.message = 'Unable to connect to CRM server. Check internet or API URL.';
    }
    if (status !== undefined) {
      error.statusCode = status;
    }

    return Promise.reject(error);
  }
);

export default apiClient;

