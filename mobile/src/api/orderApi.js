import apiClient from './apiClient';

export const orderApi = {
  async listOrders(params = {}, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const { data } = await apiClient.get('/orders', { params, headers });
    return { items: data.data || [], meta: data.meta || {} };
  },

  async getOrder(orderId, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const { data } = await apiClient.get(`/orders/${orderId}`, { headers });
    return data.data;
  }
};

