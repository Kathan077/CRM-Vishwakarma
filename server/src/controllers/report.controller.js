import { ROLES } from '../config/constants.js';
import { ACTIONS, MODULES } from '../config/permissions.js';
import { hasModulePermission } from '../middleware/permission.middleware.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as reportService from '../services/report.service.js';
import { generateExecutiveReportPdfBuffer } from '../services/reportPdf.service.js';
import { sendPdfBufferViaWhatsApp } from '../services/whatsapp.service.js';

const assertExportPermissionIfCsv = (req) => {
  if (req.query.format === 'csv' && !hasModulePermission(req.user, MODULES.REPORTS, ACTIONS.EXPORT)) {
    throw new ApiError(403, 'Permission denied: requires export access on reports');
  }
};

const assertExportPermission = (req) => {
  if (!hasModulePermission(req.user, MODULES.REPORTS, ACTIONS.EXPORT)) {
    throw new ApiError(403, 'Permission denied: requires export access on reports');
  }
};

const resolveReportDataForExport = async (req, reportType, dateQuery) => {
  if (reportType === 'consolidated') {
    if (req.user.role !== ROLES.SUPER_ADMIN) {
      throw new ApiError(403, 'Consolidated report is restricted to Super Admin');
    }
    return reportService.getConsolidatedReport(dateQuery);
  }
  if (reportType === 'employees') {
    return reportService.getEmployeePerformanceReport(req.tenantModels, dateQuery);
  }
  if (reportType === 'pipeline') {
    return reportService.getPipelineAndSourceReport(req.tenantModels, dateQuery);
  }
  if (reportType === 'products') {
    return reportService.getProductPerformanceReport(req.tenantModels, dateQuery);
  }
  if (reportType === 'customers' || reportType === 'customer-statement') {
    return reportService.getCustomerSummaryReport(req.tenantModels, dateQuery);
  }
  if (reportType === 'contacts') {
    return reportService.getContactSourceReport(req.tenantModels, dateQuery);
  }
  return reportService.getCompanySalesReport(req.tenantModels, dateQuery);
};

export const getCompanySalesReport = asyncHandler(async (req, res) => {
  assertExportPermissionIfCsv(req);
  const result = await reportService.getCompanySalesReport(req.tenantModels, req.query);
  if (req.query.format === 'csv') {
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="company-sales-report.csv"');
    return res.status(200).send(result.csv);
  }
  return res.status(200).json(new ApiResponse(200, result, 'Company sales report fetched'));
});

export const getEmployeePerformanceReport = asyncHandler(async (req, res) => {
  assertExportPermissionIfCsv(req);
  const result = await reportService.getEmployeePerformanceReport(req.tenantModels, req.query);
  if (req.query.format === 'csv') {
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="employee-performance-report.csv"');
    return res.status(200).send(result.csv);
  }
  return res.status(200).json(new ApiResponse(200, result, 'Employee performance report fetched'));
});

export const getPipelineAndSourceReport = asyncHandler(async (req, res) => {
  assertExportPermissionIfCsv(req);
  const result = await reportService.getPipelineAndSourceReport(req.tenantModels, req.query);
  if (req.query.format === 'csv') {
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="lead-source-pipeline-report.csv"');
    return res.status(200).send(result.csv);
  }
  return res.status(200).json(new ApiResponse(200, result, 'Pipeline & source report fetched'));
});

export const getProductPerformanceReport = asyncHandler(async (req, res) => {
  assertExportPermissionIfCsv(req);
  const result = await reportService.getProductPerformanceReport(req.tenantModels, req.query);
  if (req.query.format === 'csv') {
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="product-demand-report.csv"');
    return res.status(200).send(result.csv);
  }
  return res.status(200).json(new ApiResponse(200, result, 'Product demand report fetched'));
});

export const getCustomerSummaryReport = asyncHandler(async (req, res) => {
  assertExportPermissionIfCsv(req);
  const result = await reportService.getCustomerSummaryReport(req.tenantModels, req.query);
  if (req.query.format === 'csv') {
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="customer-ledger-report.csv"');
    return res.status(200).send(result.csv);
  }
  return res.status(200).json(new ApiResponse(200, result, 'Customer summary report fetched'));
});

export const getContactSourceReport = asyncHandler(async (req, res) => {
  assertExportPermissionIfCsv(req);
  const result = await reportService.getContactSourceReport(req.tenantModels, req.query);
  if (req.query.format === 'csv') {
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="contacts-source-report.csv"');
    return res.status(200).send(result.csv);
  }
  return res.status(200).json(new ApiResponse(200, result, 'Contacts multi-source report fetched'));
});

export const getConsolidatedReport = asyncHandler(async (req, res) => {
  assertExportPermissionIfCsv(req);
  const result = await reportService.getConsolidatedReport(req.query);
  if (req.query.format === 'csv') {
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="consolidated-report.csv"');
    return res.status(200).send(result.csv);
  }
  return res.status(200).json(new ApiResponse(200, result, 'Consolidated report fetched'));
});

export const exportReportPdf = asyncHandler(async (req, res) => {
  assertExportPermission(req);
  const reportType = String(req.query.reportType || 'company');
  const data = await resolveReportDataForExport(req, reportType, req.query);

  const pdfBuffer = await generateExecutiveReportPdfBuffer({
    reportType,
    company: req.company || null,
    dateRange: { fromDate: req.query.fromDate, toDate: req.query.toDate },
    data
  });

  const safeSlug = reportType.replace(/[^a-zA-Z0-9-_]/g, '-');
  const fileName = `vishwakarma-${safeSlug}-report.pdf`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  return res.status(200).send(pdfBuffer);
});

export const sendReportPdfOnWhatsApp = asyncHandler(async (req, res) => {
  assertExportPermission(req);
  const {
    reportType = 'company',
    fromDate = '',
    toDate = '',
    customerId = '',
    sourceDetails = '',
    matchMode = '',
    industryType = '',
    state = '',
    city = '',
    status = '',
    enteredBy = '',
    search = '',
    mobileNumber = '',
    message = ''
  } = req.body || {};

  const query = {};
  if (fromDate) query.fromDate = fromDate;
  if (toDate) query.toDate = toDate;
  if (customerId) query.customerId = customerId;
  if (sourceDetails) query.sourceDetails = sourceDetails;
  if (matchMode) query.matchMode = matchMode;
  if (industryType) query.industryType = industryType;
  if (state) query.state = state;
  if (city) query.city = city;
  if (status) query.status = status;
  if (enteredBy) query.enteredBy = enteredBy;
  if (search) query.search = search;

  const data = await resolveReportDataForExport(req, reportType, query);
  const pdfBuffer = await generateExecutiveReportPdfBuffer({
    reportType,
    company: req.company || null,
    dateRange: { fromDate, toDate },
    data
  });

  const companyLabel = req.company?.name || 'Vishwakarma Group';
  const defaultTitleMap = {
    company: 'Executive Sales & GST Report',
    employees: 'Team Performance Report',
    pipeline: 'Pipeline & Lead Source Report',
    products: 'Product & Machinery Demand Report',
    customers: 'Customer Business Summary',
    contacts: 'Contacts & Exhibition Source Report',
    'customer-statement': `Account Statement - ${data?.statement?.customer?.customerName || 'Customer'}`,
    consolidated: 'Group Consolidated Report'
  };
  const label = defaultTitleMap[reportType] || 'Executive Report';
  const caption =
    String(message || '').trim() ||
    `Hello,\nPlease find attached *${label}* from *${companyLabel}*.`;

  const result = await sendPdfBufferViaWhatsApp({
    userId: req.user._id,
    mobileNumber,
    pdfBuffer,
    fileName: `vishwakarma-${reportType}-report`,
    caption
  });

  return res.status(200).json(new ApiResponse(200, result, 'Report PDF sent on WhatsApp'));
});
