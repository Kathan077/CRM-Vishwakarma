import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as orderService from '../services/order.service.js';

export const listOrders = asyncHandler(async (req, res) => {
  const { items, meta } = await orderService.listOrders(req.tenantModels, req.query, req.user);
  res.status(200).json(new ApiResponse(200, items, 'Orders fetched', meta));
});

export const getOrder = asyncHandler(async (req, res) => {
  const order = await orderService.getOrderById(req.tenantModels, req.params.id, req.user);
  res.status(200).json(new ApiResponse(200, order, 'Order details fetched'));
});

export const createOrder = asyncHandler(async (req, res) => {
  const order = await orderService.createOrder(
    req.tenantModels,
    req.body,
    req.user,
    req.activeCompany
  );
  res.status(201).json(new ApiResponse(201, order, 'Order confirmed successfully'));
});

export const updateOrderStatus = asyncHandler(async (req, res) => {
  const order = await orderService.updateOrderStatus(
    req.tenantModels,
    req.params.id,
    req.body,
    req.user
  );
  res.status(200).json(new ApiResponse(200, order, 'Order status updated'));
});

