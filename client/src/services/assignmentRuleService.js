import apiClient from './apiClient.js';

export const assignmentRuleService = {
  async listRules() {
    const res = await apiClient.get('/assignment-rules');
    return res.data.data || [];
  },

  async matchRule({ state, city = '' }) {
    if (!state || !String(state).trim()) return { matched: false };
    const res = await apiClient.get('/assignment-rules/match', {
      params: { state: String(state).trim(), city: String(city || '').trim() }
    });
    return res.data.data || { matched: false };
  },

  async createRule(payload) {
    const res = await apiClient.post('/assignment-rules', payload);
    return res.data.data;
  },

  async updateRule(ruleId, payload) {
    const res = await apiClient.put(`/assignment-rules/${ruleId}`, payload);
    return res.data.data;
  },

  async applyRule(ruleId) {
    const res = await apiClient.post(`/assignment-rules/${ruleId}/apply`);
    return res.data.data || { contactsUpdated: 0, leadsUpdated: 0 };
  },

  async deleteRule(ruleId) {
    const res = await apiClient.delete(`/assignment-rules/${ruleId}`);
    return res.data;
  }
};

