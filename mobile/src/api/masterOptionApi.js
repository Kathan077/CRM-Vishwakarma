import apiClient from './apiClient';

export const masterOptionApi = {
  async listOptions(category = '', companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const params = category ? { category } : {};
    const { data } = await apiClient.get('/master-options', { params, headers });
    return data?.data || { items: [], grouped: {} };
  }
};

