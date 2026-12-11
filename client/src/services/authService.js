import apiClient from './apiClient.js';

export const authService = {
  async login({ loginId, password }) {
    const response = await apiClient.post('/auth/login', { loginId, password });
    return response.data.data;
  },

  async getMe() {
    const response = await apiClient.get('/auth/me');
    return response.data.data;
  },

  async logout(refreshToken) {
    const response = await apiClient.post('/auth/logout', { refreshToken });
    return response.data;
  },

  async changePassword({ currentPassword, newPassword }) {
    const response = await apiClient.patch('/auth/change-password', {
      currentPassword,
      newPassword
    });
    return response.data;
  }
};

