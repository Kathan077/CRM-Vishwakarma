import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as contactService from '../services/contact.service.js';

export const listContacts = asyncHandler(async (req, res) => {
  const { items, meta } = await contactService.listContacts(req.tenantModels, req.query, req.user);
  res.status(200).json(new ApiResponse(200, items, 'Contacts fetched', meta));
});

export const exportContactsCsv = asyncHandler(async (req, res) => {
  const csv = await contactService.exportContactsCsv(req.tenantModels, req.query, req.user);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="contacts-directory.csv"');
  res.status(200).send(csv);
});

export const listContactOptions = asyncHandler(async (req, res) => {
  const options = await contactService.listContactOptions(req.tenantModels);
  res.status(200).json(new ApiResponse(200, options, 'Contact options fetched'));
});

export const createContactOption = asyncHandler(async (req, res) => {
  const created = await contactService.createContactOption(req.tenantModels, req.body, req.user);
  res.status(201).json(new ApiResponse(201, created, 'Option added to dropdown'));
});

export const checkPhoneDuplicate = asyncHandler(async (req, res) => {
  const result = await contactService.checkPhoneDuplicate(req.tenantModels, req.body);
  res.status(200).json(new ApiResponse(200, result, 'Phone check completed'));
});

export const checkContactDuplicates = asyncHandler(async (req, res) => {
  const result = await contactService.checkContactDuplicates(req.tenantModels, req.body);
  res.status(200).json(new ApiResponse(200, result, 'Duplicate validation completed'));
});

export const getContact = asyncHandler(async (req, res) => {
  const contact = await contactService.getContactById(req.tenantModels, req.params.id, req.user);
  res.status(200).json(new ApiResponse(200, contact, 'Contact details fetched'));
});

export const createContact = asyncHandler(async (req, res) => {
  const contact = await contactService.createContact(
    req.tenantModels,
    req.body,
    req.user,
    req.activeCompany
  );
  res.status(201).json(new ApiResponse(201, contact, 'Contact created successfully'));
});

export const updateContact = asyncHandler(async (req, res) => {
  const contact = await contactService.updateContact(
    req.tenantModels,
    req.params.id,
    req.body,
    req.user,
    req.activeCompany
  );
  res.status(200).json(new ApiResponse(200, contact, 'Contact updated successfully'));
});

export const deleteContact = asyncHandler(async (req, res) => {
  await contactService.deleteContact(req.tenantModels, req.params.id);
  res.status(200).json(new ApiResponse(200, null, 'Contact deleted'));
});

export const createPhoneSyncLink = asyncHandler(async (req, res) => {
  const result = await contactService.createPhoneSyncLink(
    req.tenantModels,
    req.body,
    req.user,
    req.activeCompany
  );
  res.status(200).json(new ApiResponse(200, result, 'Phone sync QR link generated'));
});

export const downloadPhoneSyncVcfDirect = asyncHandler(async (req, res) => {
  const { vcfContent, filename } = await contactService.downloadPhoneSyncVcfDirect(
    req.tenantModels,
    req.body,
    req.user,
    req.activeCompany
  );
  res.setHeader('Content-Type', 'text/vcard; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.status(200).send(vcfContent);
});

export const downloadPhoneSyncVcfByToken = asyncHandler(async (req, res) => {
  const { vcfContent, filename } = await contactService.downloadPhoneSyncVcfByToken(
    req.params.tokenFile
  );
  res.setHeader('Content-Type', 'text/vcard; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.status(200).send(vcfContent);
});

