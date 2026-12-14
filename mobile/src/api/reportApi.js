import apiClient from './apiClient';

export const reportApi = {
  async getCompanySalesReport(params = {}, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const { data } = await apiClient.get('/reports/company', { params, headers });
    return data.data;
  },

  async getEmployeePerformanceReport(params = {}, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const { data } = await apiClient.get('/reports/employees', { params, headers });
    return data.data;
  },

  async getConsolidatedReport(params = {}) {
    const { data } = await apiClient.get('/reports/consolidated', { params });
    return data.data;
  }
};

