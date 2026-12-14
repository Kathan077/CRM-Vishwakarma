import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as quotationService from '../services/quotation.service.js';
import { generateQuotationPdf } from '../services/quotationPdf.service.js';
import {
  buildQuotationWhatsAppShare,
  sendQuotationPdfViaWhatsApp
} from '../services/whatsapp.service.js';

export const listQuotations = asyncHandler(async (req, res) => {
  const { items, meta } = await quotationService.listQuotations(
    req.tenantModels,
    req.query,
    req.user
  );
  res.status(200).json(new ApiResponse(200, items, 'Quotations fetched', meta));
});

export const getQuotation = asyncHandler(async (req, res) => {
  const quotation = await quotationService.getQuotationById(
    req.tenantModels,
    req.params.id,
    req.user
  );
  res.status(200).json(new ApiResponse(200, quotation, 'Quotation details fetched'));
});

export const createQuotation = asyncHandler(async (req, res) => {
  const quotation = await quotationService.createQuotation(
    req.tenantModels,
    req.body,
    req.user,
    req.activeCompany
  );
  res.status(201).json(new ApiResponse(201, quotation, 'Quotation created'));
});

export const updateQuotation = asyncHandler(async (req, res) => {
  const quotation = await quotationService.updateQuotation(
    req.tenantModels,
    req.params.id,
    req.body,
    req.user,
    req.activeCompany
  );
  res.status(200).json(new ApiResponse(200, quotation, 'Quotation updated'));
});

export const approveQuotation = asyncHandler(async (req, res) => {
  const quotation = await quotationService.approveQuotation(
    req.tenantModels,
    req.params.id,
    req.user
  );
  res.status(200).json(new ApiResponse(200, quotation, 'Quotation approved'));
});

export const downloadQuotationPdf = asyncHandler(async (req, res) => {
  const quotation = await quotationService.getQuotationById(
    req.tenantModels,
    req.params.id,
    req.user
  );
  const { fileName, fullPath } = await generateQuotationPdf(quotation);
  await req.tenantModels.Quotation.updateOne(
    { _id: quotation._id },
    { $set: { pdfPath: `/storage/quotations/${fileName}` } }
  );

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);
  res.sendFile(fullPath);
});

export const shareQuotationOnWhatsApp = asyncHandler(async (req, res) => {
  // Enforce ownership check for sales employees first
  await quotationService.getQuotationById(req.tenantModels, req.params.id, req.user);
  const sharePayload = await buildQuotationWhatsAppShare(req.tenantModels, req.params.id, {
    message: req.query?.message,
    mobileNumber: req.query?.mobileNumber
  });
  res.status(200).json(new ApiResponse(200, sharePayload, 'WhatsApp share link generated'));
});

export const sendQuotationPdfOnWhatsApp = asyncHandler(async (req, res) => {
  await quotationService.getQuotationById(req.tenantModels, req.params.id, req.user);
  const result = await sendQuotationPdfViaWhatsApp(
    req.tenantModels,
    req.params.id,
    req.body,
    req.user
  );
  res.status(200).json(new ApiResponse(200, result, 'Quotation PDF sent on WhatsApp'));
});

export const deleteQuotation = asyncHandler(async (req, res) => {
  await quotationService.deleteQuotation(req.tenantModels, req.params.id);
  res.status(200).json(new ApiResponse(200, null, 'Quotation deleted'));
});

