import apiClient from './apiClient.js';

export const contactService = {
  async listContacts(params = {}, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const res = await apiClient.get('/contacts', { params, headers });
    return { items: res.data.data || [], meta: res.data.meta };
  },

  async listOptions() {
    const res = await apiClient.get('/contacts/options');
    return res.data.data || { sources: [], industries: [] };
  },

  async addOption(category, label) {
    const res = await apiClient.post('/contacts/options', { category, label });
    return res.data.data;
  },

  async checkPhoneDuplicate(payload) {
    const res = await apiClient.post('/contacts/check-phone', payload);
    return res.data.data;
  },

  async checkDuplicates(payload) {
    const res = await apiClient.post('/contacts/check-duplicate', payload);
    return res.data.data;
  },

  async exportCsv(params = {}) {
    const res = await apiClient.get('/contacts/export', { params, responseType: 'blob' });
    const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'contacts-directory.csv');
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  async getContact(contactId) {
    const res = await apiClient.get(`/contacts/${contactId}`);
    return res.data.data;
  },

  async createContact(payload, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const res = await apiClient.post('/contacts', payload, { headers });
    return res.data.data;
  },

  async updateContact(contactId, payload) {
    const res = await apiClient.put(`/contacts/${contactId}`, payload);
    return res.data.data;
  },

  async deleteContact(contactId) {
    const res = await apiClient.delete(`/contacts/${contactId}`);
    return res.data;
  },

  async createPhoneSyncLink(payload) {
    const res = await apiClient.post('/contacts/phone-sync-link', payload);
    return res.data.data;
  },

  async downloadPhoneSyncVcfDirect(payload, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const res = await apiClient.post('/contacts/phone-sync-vcf', payload, {
      responseType: 'blob',
      headers
    });
    const disposition = res.headers['content-disposition'] || '';
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const filename = match?.[1] || 'contacts.vcf';

    const blob = new Blob([res.data], { type: 'text/vcard;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
    return filename;
  }
};

