import apiClient from './apiClient.js';

export const customerService = {
  async listCustomers(params = {}, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const res = await apiClient.get('/customers', { params, headers });
    return { items: res.data.data || [], meta: res.data.meta };
  },

  async getCustomerProfile(customerId) {
    const res = await apiClient.get(`/customers/${customerId}`);
    return res.data.data;
  },

  async createCustomer(payload, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const res = await apiClient.post('/customers', payload, { headers });
    return res.data.data;
  },

  async updateCustomer(customerId, payload) {
    const res = await apiClient.put(`/customers/${customerId}`, payload);
    return res.data.data;
  },

  async assignCustomer(customerId, assignedTo) {
    const res = await apiClient.patch(`/customers/${customerId}/assign`, { assignedTo });
    return res.data.data;
  },

  async deleteCustomer(customerId) {
    const res = await apiClient.delete(`/customers/${customerId}`);
    return res.data;
  }
};

