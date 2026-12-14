import apiClient from './apiClient.js';

export const productService = {
  async listProducts(params = {}) {
    const res = await apiClient.get('/products', { params });
    return { items: res.data.data || [], meta: res.data.meta };
  },

  async getProduct(productId) {
    const res = await apiClient.get(`/products/${productId}`);
    return res.data.data;
  },

  async createProduct(payload) {
    const res = await apiClient.post('/products', payload);
    return res.data.data;
  },

  async updateProduct(productId, payload) {
    const res = await apiClient.put(`/products/${productId}`, payload);
    return res.data.data;
  },

  async deleteProduct(productId) {
    const res = await apiClient.delete(`/products/${productId}`);
    return res.data;
  },

  async listSpecPresets() {
    const res = await apiClient.get('/products/spec-presets');
    return res.data.data || [];
  },

  async createSpecPreset(payload) {
    const res = await apiClient.post('/products/spec-presets', payload);
    return res.data.data;
  },

  async updateSpecPreset(presetId, payload) {
    const res = await apiClient.put(`/products/spec-presets/${presetId}`, payload);
    return res.data.data;
  },

  async deleteSpecPreset(presetId) {
    const res = await apiClient.delete(`/products/spec-presets/${presetId}`);
    return res.data;
  },

  async listPaymentTerms() {
    const res = await apiClient.get('/products/payment-terms');
    return res.data.data || [];
  },

  async createPaymentTerm(label) {
    const res = await apiClient.post('/products/payment-terms', { label });
    return res.data.data;
  }
};

