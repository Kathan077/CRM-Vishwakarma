import { APP_POLICY } from '../config/appPolicy';
import apiClient from './apiClient';

export const authApi = {
  async login({ loginId, password }) {
    const clientMode = APP_POLICY.readOnlyMode ? 'mobile-readonly' : 'web';
    const { data } = await apiClient.post('/auth/login', {
      loginId,
      password,
      clientMode
    });
    return data.data;
  },

  async getMe() {
    const { data } = await apiClient.get('/auth/me');
    return data.data;
  },

  async logout(refreshToken) {
    if (!refreshToken) return;
    await apiClient.post('/auth/logout', { refreshToken });
  }
};

