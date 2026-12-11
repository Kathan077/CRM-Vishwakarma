import apiClient from './apiClient.js';

export const userService = {
  async listUsers(params = {}) {
    const res = await apiClient.get('/users', { params });
    return { items: res.data.data, meta: res.data.meta };
  },

  async listCompanyEmployees(companyId) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const res = await apiClient.get('/users/company-employees', { headers });
    return res.data.data;
  },

  async getUser(userId) {
    const res = await apiClient.get(`/users/${userId}`);
    return res.data.data;
  },

  async createUser(payload) {
    const res = await apiClient.post('/users', payload);
    return res.data.data;
  },

  async updateUser(userId, payload) {
    const res = await apiClient.put(`/users/${userId}`, payload);
    return res.data.data;
  },

  async updateUserPermissions(userId, permissions) {
    const res = await apiClient.patch(`/users/${userId}/permissions`, { permissions });
    return res.data.data;
  },

  async getRoleTemplate(role) {
    const res = await apiClient.get(`/users/role-template/${role}`);
    return res.data.data;
  }
};

