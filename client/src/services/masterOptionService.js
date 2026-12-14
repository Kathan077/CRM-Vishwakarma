import apiClient from './apiClient.js';

export const masterOptionService = {
  async listOptions(category = '') {
    const params = category ? { category } : {};
    const res = await apiClient.get('/master-options', { params });
    return res.data.data || { items: [], grouped: {} };
  },

  async createOption(category, label, value) {
    const body = value !== undefined ? { category, label, value } : { category, label };
    const res = await apiClient.post('/master-options', body);
    return res.data.data;
  },

  async updateOption(optionId, label, value) {
    const body = value !== undefined ? { label, value } : { label };
    const res = await apiClient.put(`/master-options/${optionId}`, body);
    return res.data.data;
  },

  async deleteOption(optionId) {
    const res = await apiClient.delete(`/master-options/${optionId}`);
    return res.data;
  }
};
