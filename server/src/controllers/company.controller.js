import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as companyService from '../services/company.service.js';

export const listCompanies = asyncHandler(async (req, res) => {
  const companies = await companyService.listCompanies(req.user);
  res.status(200).json(new ApiResponse(200, companies, 'Companies fetched'));
});

export const getCompany = asyncHandler(async (req, res) => {
  const company = await companyService.getCompanyById(req.params.id, req.user);
  res.status(200).json(new ApiResponse(200, company, 'Company details fetched'));
});

export const createCompany = asyncHandler(async (req, res) => {
  const company = await companyService.createCompany(req.body, req.user, req.ip);
  res.status(201).json(new ApiResponse(201, company, 'Company created successfully'));
});

export const updateCompany = asyncHandler(async (req, res) => {
  const company = await companyService.updateCompany(req.params.id, req.body, req.user, req.ip);
  res.status(200).json(new ApiResponse(200, company, 'Company updated successfully'));
});

export const uploadLogo = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'Logo image file is required');
  }
  const logoPath = `/storage/logos/${req.file.filename}`;
  const company = await companyService.updateCompanyLogo(req.params.id, logoPath, req.user, req.ip);
  res.status(200).json(new ApiResponse(200, company, 'Company logo uploaded'));
});

export const uploadLetterhead = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'Letterhead image file is required');
  }
  const imagePath = `/storage/logos/${req.file.filename}`;
  const company = await companyService.updateCompanyLetterhead(
    req.params.id,
    req.params.slot,
    imagePath,
    req.user,
    req.ip
  );
  res.status(200).json(new ApiResponse(200, company, `Company ${req.params.slot} letterhead uploaded`));
});

export const removeLetterhead = asyncHandler(async (req, res) => {
  const company = await companyService.updateCompanyLetterhead(
    req.params.id,
    req.params.slot,
    '',
    req.user,
    req.ip
  );
  res.status(200).json(new ApiResponse(200, company, `Company ${req.params.slot} letterhead removed`));
});

