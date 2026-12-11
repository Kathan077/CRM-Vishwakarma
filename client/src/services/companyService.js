import apiClient from './apiClient.js';

export const companyService = {
  async listCompanies() {
    const res = await apiClient.get('/companies');
    return res.data.data;
  },

  async getCompany(companyId) {
    const res = await apiClient.get(`/companies/${companyId}`);
    return res.data.data;
  },

  async createCompany(payload) {
    const res = await apiClient.post('/companies', payload);
    return res.data.data;
  },

  async updateCompany(companyId, payload) {
    const res = await apiClient.put(`/companies/${companyId}`, payload);
    return res.data.data;
  },

  async uploadLogo(companyId, file) {
    const formData = new FormData();
    formData.append('logo', file);
    const res = await apiClient.post(`/companies/${companyId}/logo`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return res.data.data;
  },

  async uploadLetterhead(companyId, slot, file) {
    const formData = new FormData();
    formData.append('image', file);
    const res = await apiClient.post(`/companies/${companyId}/letterhead/${slot}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return res.data.data;
  },

  async removeLetterhead(companyId, slot) {
    const res = await apiClient.delete(`/companies/${companyId}/letterhead/${slot}`);
    return res.data.data;
  }
};

