import apiClient from './apiClient.js';

export const dashboardService = {
  async getSuperAdminDashboard(params = {}) {
    const res = await apiClient.get('/dashboard/super-admin', { params });
    return res.data.data;
  },

  async getCompanyDashboard(companyId, params = {}) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const res = await apiClient.get('/dashboard/company', { headers, params });
    return res.data.data;
  },

  async getEmployeeDashboard(companyId, params = {}) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const res = await apiClient.get('/dashboard/employee', { headers, params });
    return res.data.data;
  }
};
