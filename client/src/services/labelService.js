import apiClient from './apiClient.js';

export const labelService = {
  async listLabels({ includeInactive = true, scope = '', companyId = null } = {}) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const params = { includeInactive: includeInactive ? 'true' : 'false' };
    if (scope) params.scope = scope;
    const res = await apiClient.get('/labels', {
      params,
      headers
    });
    return res.data.data || [];
  },

  async createLabel(payload) {
    const res = await apiClient.post('/labels', payload);
    return res.data.data;
  },

  async updateLabel(labelId, payload) {
    const res = await apiClient.put(`/labels/${labelId}`, payload);
    return res.data.data;
  },

  async deleteLabel(labelId) {
    const res = await apiClient.delete(`/labels/${labelId}`);
    return res.data;
  }
};

