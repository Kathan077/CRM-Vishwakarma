import apiClient from './apiClient.js';

export const assignmentRuleService = {
  async listRules() {
    const res = await apiClient.get('/assignment-rules');
    return res.data.data || [];
  },

  async createRule(payload) {
    const res = await apiClient.post('/assignment-rules', payload);
    return res.data.data;
  },

  async updateRule(ruleId, payload) {
    const res = await apiClient.put(`/assignment-rules/${ruleId}`, payload);
    return res.data.data;
  },

  async deleteRule(ruleId) {
    const res = await apiClient.delete(`/assignment-rules/${ruleId}`);
    return res.data;
  }
};

