import apiClient from './apiClient.js';

async function downloadBinary(url, params = {}, mimeType = 'text/csv;charset=utf-8', fallbackFilename = 'report.csv') {
  const res = await apiClient.get(url, {
    params,
    responseType: 'blob',
    timeout: 45000
  });

  const disposition = res.headers['content-disposition'] || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || fallbackFilename;

  const blob = new Blob([res.data], { type: mimeType });
  const objectUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(objectUrl);
  return filename;
}

export const reportService = {
  async getCompanySalesReport(params = {}) {
    const res = await apiClient.get('/reports/company', { params });
    return res.data.data;
  },

  async getEmployeePerformanceReport(params = {}) {
    const res = await apiClient.get('/reports/employees', { params });
    return res.data.data;
  },

  async getPipelineSourceReport(params = {}) {
    const res = await apiClient.get('/reports/pipeline-sources', { params });
    return res.data.data;
  },

  async getProductReport(params = {}) {
    const res = await apiClient.get('/reports/products', { params });
    return res.data.data;
  },

  async getCustomerReport(params = {}) {
    const res = await apiClient.get('/reports/customers', { params });
    return res.data.data;
  },

  async getContactReport(params = {}) {
    const res = await apiClient.get('/reports/contacts', { params });
    return res.data.data;
  },

  async getConsolidatedReport(params = {}) {
    const res = await apiClient.get('/reports/consolidated', { params });
    return res.data.data;
  },

  exportCompanySalesCsv(params = {}) {
    return downloadBinary('/reports/company', { ...params, format: 'csv' }, 'text/csv;charset=utf-8', 'company-sales-report.csv');
  },

  exportEmployeePerformanceCsv(params = {}) {
    return downloadBinary('/reports/employees', { ...params, format: 'csv' }, 'text/csv;charset=utf-8', 'employee-performance-report.csv');
  },

  exportPipelineSourceCsv(params = {}) {
    return downloadBinary('/reports/pipeline-sources', { ...params, format: 'csv' }, 'text/csv;charset=utf-8', 'lead-source-pipeline-report.csv');
  },

  exportProductCsv(params = {}) {
    return downloadBinary('/reports/products', { ...params, format: 'csv' }, 'text/csv;charset=utf-8', 'product-demand-report.csv');
  },

  exportCustomerCsv(params = {}) {
    return downloadBinary('/reports/customers', { ...params, format: 'csv' }, 'text/csv;charset=utf-8', 'customer-ledger-report.csv');
  },

  exportContactCsv(params = {}) {
    return downloadBinary('/reports/contacts', { ...params, format: 'csv' }, 'text/csv;charset=utf-8', 'contacts-source-report.csv');
  },

  exportConsolidatedCsv(params = {}) {
    return downloadBinary('/reports/consolidated', { ...params, format: 'csv' }, 'text/csv;charset=utf-8', 'consolidated-report.csv');
  },

  exportReportPdf(params = {}) {
    const slug = String(params.reportType || 'company').replace(/[^a-zA-Z0-9-_]/g, '-');
    return downloadBinary(
      '/reports/export/pdf',
      params,
      'application/pdf',
      `vishwakarma-${slug}-report.pdf`
    );
  },

  async sendReportPdfOnWhatsApp(payload = {}) {
    const res = await apiClient.post('/reports/whatsapp-send', payload, {
      timeout: 45000
    });
    return res.data.data;
  }
};
