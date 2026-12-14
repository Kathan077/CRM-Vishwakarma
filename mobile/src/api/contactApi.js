import apiClient from './apiClient';

export const contactApi = {
  async listContacts(params = {}, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const { data } = await apiClient.get('/contacts', { params, headers });
    return { items: data.data || [], meta: data.meta || {} };
  },

  async getContact(contactId, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const { data } = await apiClient.get(`/contacts/${contactId}`, { headers });
    return data.data;
  }
};

