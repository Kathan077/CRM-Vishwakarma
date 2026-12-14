import apiClient from './apiClient';

export const dashboardApi = {
  async getSuperAdminDashboard(params = {}) {
    const { data } = await apiClient.get('/dashboard/super-admin', { params });
    return data.data;
  },

  async getCompanyDashboard(companyId, params = {}) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const { data } = await apiClient.get('/dashboard/company', { headers, params });
    return data.data;
  },

  async getEmployeeDashboard(companyId, params = {}) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const { data } = await apiClient.get('/dashboard/employee', { headers, params });
    return data.data;
  }
};

