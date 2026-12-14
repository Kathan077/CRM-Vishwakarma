import apiClient from './apiClient';

export const followUpApi = {
  async listFollowUps(params = {}, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const { data } = await apiClient.get('/follow-ups', { params, headers });
    return { items: data.data || [], meta: data.meta || {} };
  },

  async getCalendarSummary(params = {}, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const { data } = await apiClient.get('/follow-ups/calendar', { params, headers });
    return data.data;
  }
};

