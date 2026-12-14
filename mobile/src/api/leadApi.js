import apiClient from './apiClient';

export const leadApi = {
  async listLeads(params = {}, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const { data } = await apiClient.get('/leads', { params, headers });
    return { items: data.data || [], meta: data.meta || {} };
  },

  async getLeadPipeline(params = {}, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const { data } = await apiClient.get('/leads/pipeline', { params, headers });
    return data.data || {};
  },

  async getLead(leadId, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const { data } = await apiClient.get(`/leads/${leadId}`, { headers });
    return data.data;
  }
};

