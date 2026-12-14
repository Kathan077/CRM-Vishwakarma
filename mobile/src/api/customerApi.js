import apiClient from './apiClient';

export const customerApi = {
  async listCustomers(params = {}, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const { data } = await apiClient.get('/customers', { params, headers });
    return { items: data.data || [], meta: data.meta || {} };
  }
};

