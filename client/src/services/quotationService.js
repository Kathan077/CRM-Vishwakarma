import apiClient from './apiClient.js';

export const quotationService = {
  async listQuotations(params = {}) {
    const res = await apiClient.get('/quotations', { params });
    return { items: res.data.data || [], meta: res.data.meta };
  },

  async getQuotation(quotationId) {
    const res = await apiClient.get(`/quotations/${quotationId}`);
    return res.data.data;
  },

  async createQuotation(payload) {
    const res = await apiClient.post('/quotations', payload);
    return res.data.data;
  },

  async updateQuotation(quotationId, payload) {
    const res = await apiClient.put(`/quotations/${quotationId}`, payload);
    return res.data.data;
  },

  async approveQuotation(quotationId, companyId = null) {
    const headers = companyId ? { 'x-company-id': companyId } : {};
    const res = await apiClient.patch(`/quotations/${quotationId}/approve`, {}, { headers });
    return res.data.data;
  },

  async deleteQuotation(quotationId) {
    const res = await apiClient.delete(`/quotations/${quotationId}`);
    return res.data;
  },

  async shareQuotationOnWhatsApp(quotationId, params = {}) {
    const res = await apiClient.get(`/quotations/${quotationId}/whatsapp-share`, { params });
    return res.data.data;
  },

  async sendQuotationPdfOnWhatsApp(quotationId, payload = {}) {
    const res = await apiClient.post(`/quotations/${quotationId}/whatsapp-send`, payload, {
      timeout: 45000
    });
    return res.data.data;
  },

  async downloadQuotationPdf(quotationId, quotationNumber = 'Quotation') {
    const res = await apiClient.get(`/quotations/${quotationId}/pdf`, {
      responseType: 'blob'
    });
    const blob = new Blob([res.data], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${String(quotationNumber).replace(/[^a-zA-Z0-9-_]/g, '_')}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
};

