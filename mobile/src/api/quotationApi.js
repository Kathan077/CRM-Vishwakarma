import apiClient from './apiClient';

export const quotationApi = {
  async listQuotations(params = {}, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const { data } = await apiClient.get('/quotations', { params, headers });
    return { items: data.data || [], meta: data.meta || {} };
  },

  async getQuotation(quotationId, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const { data } = await apiClient.get(`/quotations/${quotationId}`, { headers });
    return data.data;
  }
};

