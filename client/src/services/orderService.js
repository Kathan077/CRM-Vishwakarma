import apiClient from './apiClient.js';

export const orderService = {
  async listOrders(params = {}) {
    const res = await apiClient.get('/orders', { params });
    return { items: res.data.data || [], meta: res.data.meta };
  },

  async getOrder(orderId) {
    const res = await apiClient.get(`/orders/${orderId}`);
    return res.data.data;
  },

  async createOrder(payload) {
    const res = await apiClient.post('/orders', payload);
    return res.data.data;
  },

  async updateOrderStatus(orderId, { orderStatus, remarks = '', expectedDeliveryDate }) {
    const body = { orderStatus, remarks };
    if (expectedDeliveryDate !== undefined) {
      body.expectedDeliveryDate = expectedDeliveryDate || null;
    }
    const res = await apiClient.patch(`/orders/${orderId}/status`, body);
    return res.data.data;
  }
};

