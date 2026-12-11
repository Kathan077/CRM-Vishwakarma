import apiClient from './apiClient.js';

export const leadService = {
  async listLeads(params = {}, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const res = await apiClient.get('/leads', { params, headers });
    return { items: res.data.data || [], meta: res.data.meta };
  },

  async listSources() {
    const res = await apiClient.get('/leads/sources');
    return res.data.data || [];
  },

  async addSource(label) {
    const res = await apiClient.post('/leads/sources', { label });
    return res.data.data;
  },

  async getLeadPipeline(params = {}) {
    const res = await apiClient.get('/leads/pipeline', { params });
    return res.data.data || {};
  },

  async getLead(leadId) {
    const res = await apiClient.get(`/leads/${leadId}`);
    return res.data.data;
  },

  async createLead(payload, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const res = await apiClient.post('/leads', payload, { headers });
    return res.data.data;
  },

  async updateLead(leadId, payload) {
    const res = await apiClient.put(`/leads/${leadId}`, payload);
    return res.data.data;
  },

  async updateLeadStatus(leadId, { status, remark = '', lostReason = '' }, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const res = await apiClient.patch(
      `/leads/${leadId}/status`,
      { status, remark, lostReason },
      { headers }
    );
    return res.data.data;
  },

  async assignLead(leadId, { assignedTo, remark = '' }) {
    const res = await apiClient.patch(`/leads/${leadId}/assign`, {
      assignedTo,
      remark
    });
    return res.data.data;
  },

  async addLeadRemark(leadId, remark) {
    const res = await apiClient.post(`/leads/${leadId}/remarks`, { remark });
    return res.data.data;
  },

  async convertLeadToCustomer(leadId) {
    const res = await apiClient.post(`/leads/${leadId}/convert-to-customer`);
    return res.data.data;
  },

  async deleteLead(leadId) {
    const res = await apiClient.delete(`/leads/${leadId}`);
    return res.data;
  }
};

