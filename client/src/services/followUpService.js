import apiClient from './apiClient.js';

export const followUpService = {
  async listFollowUps(params = {}) {
    const res = await apiClient.get('/follow-ups', { params });
    return { items: res.data.data || [], meta: res.data.meta };
  },

  async getCalendarSummary(params = {}) {
    const res = await apiClient.get('/follow-ups/calendar', { params });
    return res.data.data;
  },

  async createFollowUp(payload, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const res = await apiClient.post('/follow-ups', payload, { headers });
    return res.data.data;
  },

  async updateFollowUp(followUpId, payload) {
    const res = await apiClient.put(`/follow-ups/${followUpId}`, payload);
    return res.data.data;
  },

  async completeFollowUp(followUpId, outcomeInput, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const body =
      typeof outcomeInput === 'string'
        ? { outcomeRemarks: outcomeInput }
        : outcomeInput;
    const res = await apiClient.patch(`/follow-ups/${followUpId}/complete`, body, { headers });
    return res.data.data;
  },

  async deleteFollowUp(followUpId) {
    const res = await apiClient.delete(`/follow-ups/${followUpId}`);
    return res.data;
  }
};

