import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as productService from '../services/product.service.js';

export const listProducts = asyncHandler(async (req, res) => {
  const { items, meta } = await productService.listProducts(req.tenantModels, req.query);
  res.status(200).json(new ApiResponse(200, items, 'Products fetched', meta));
});

export const listSpecPresets = asyncHandler(async (req, res) => {
  const presets = await productService.listSpecPresets(req.tenantModels);
  res.status(200).json(new ApiResponse(200, presets, 'Specification presets fetched'));
});

export const createSpecPreset = asyncHandler(async (req, res) => {
  const preset = await productService.createSpecPreset(req.tenantModels, req.body, req.user);
  res.status(201).json(new ApiResponse(201, preset, 'Specification saved to dropdown'));
});

export const updateSpecPreset = asyncHandler(async (req, res) => {
  const preset = await productService.updateSpecPreset(
    req.tenantModels,
    req.params.presetId,
    req.body
  );
  res.status(200).json(new ApiResponse(200, preset, 'Specification preset updated'));
});

export const deleteSpecPreset = asyncHandler(async (req, res) => {
  await productService.deleteSpecPreset(req.tenantModels, req.params.presetId);
  res.status(200).json(new ApiResponse(200, null, 'Specification preset deleted'));
});

export const listPaymentTerms = asyncHandler(async (req, res) => {
  const terms = await productService.listPaymentTerms(req.tenantModels);
  res.status(200).json(new ApiResponse(200, terms, 'Payment terms fetched'));
});

export const createPaymentTerm = asyncHandler(async (req, res) => {
  const term = await productService.createPaymentTerm(
    req.tenantModels,
    req.body.label,
    req.user
  );
  res.status(201).json(new ApiResponse(201, term, 'Payment term saved to dropdown'));
});

export const getProduct = asyncHandler(async (req, res) => {
  const product = await productService.getProductById(req.tenantModels, req.params.id);
  res.status(200).json(new ApiResponse(200, product, 'Product fetched'));
});

export const createProduct = asyncHandler(async (req, res) => {
  const product = await productService.createProduct(req.tenantModels, req.body, req.user);
  res.status(201).json(new ApiResponse(201, product, 'Product created'));
});

export const updateProduct = asyncHandler(async (req, res) => {
  const product = await productService.updateProduct(req.tenantModels, req.params.id, req.body);
  res.status(200).json(new ApiResponse(200, product, 'Product updated'));
});

export const deleteProduct = asyncHandler(async (req, res) => {
  await productService.deleteProduct(req.tenantModels, req.params.id);
  res.status(200).json(new ApiResponse(200, null, 'Product deleted'));
});

