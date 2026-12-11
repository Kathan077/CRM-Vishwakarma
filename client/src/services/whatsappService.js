import apiClient from './apiClient.js';

export const whatsappService = {
  async getStatus() {
    const res = await apiClient.get('/whatsapp/status');
    return res.data.data;
  },

  async connect() {
    const res = await apiClient.post('/whatsapp/connect');
    return res.data.data;
  },

  async disconnect() {
    const res = await apiClient.post('/whatsapp/disconnect');
    return res.data.data;
  }
};

