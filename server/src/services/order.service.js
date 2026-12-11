import { COUNTER_KEYS, ROLES } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';
import { calculateQuotationTotals } from '../utils/gstHelper.js';
import { getNextSequenceNumber } from '../utils/sequenceGenerator.js';
import {
  parsePaginationParams,
  buildPaginationMeta,
  buildSearchRegex
} from '../utils/paginationHelper.js';
import { getUsersMapByIds } from './user.service.js';
import { verifyCompanyEmployee } from './leadAssignment.service.js';

export const listOrders = async (tenantModels, query = {}, actor) => {
  const { Order } = tenantModels;
  const { page, limit, skip, sort } = parsePaginationParams(query);

  const filter = {};
  if (actor.role === ROLES.SALES_EMPLOYEE) {
    filter.$or = [{ assignedTo: actor._id }, { createdBy: actor._id }];
  } else if (query.assignedTo) {
    filter.assignedTo = query.assignedTo;
  }

  if (query.orderStatus) filter.orderStatus = query.orderStatus;
  if (query.customerId) filter.customerId = query.customerId;
  if (query.search) {
    const regex = buildSearchRegex(query.search);
    filter.$or = [{ orderNumber: regex }, { deliveryAddress: regex }, { remarks: regex }];
  }

  const [items, total] = await Promise.all([
    Order.find(filter)
      .populate('customerId', 'customerName contactPerson mobileNumber gstNumber')
      .populate('quotationId', 'quotationNumber grandTotal')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Order.countDocuments(filter)
  ]);

  const userMap = await getUsersMapByIds(items.map((o) => o.assignedTo));
  const hydrated = items.map((order) => ({
    ...order,
    assignedToUser: order.assignedTo ? userMap.get(String(order.assignedTo)) || null : null
  }));

  return {
    items: hydrated,
    meta: buildPaginationMeta(total, page, limit)
  };
};

export const getOrderById = async (tenantModels, orderId, actor) => {
  const { Order } = tenantModels;
  const order = await Order.findById(orderId)
    .populate('customerId', 'customerName contactPerson mobileNumber email address gstNumber')
    .populate('quotationId', 'quotationNumber grandTotal status')
    .populate('leadId', 'leadNumber status')
    .lean();

  if (!order) {
    throw new ApiError(404, 'Order not found');
  }

  if (
    actor.role === ROLES.SALES_EMPLOYEE &&
    String(order.assignedTo || '') !== String(actor._id) &&
    String(order.createdBy) !== String(actor._id)
  ) {
    throw new ApiError(403, 'Access denied to this order');
  }

  const userMap = await getUsersMapByIds([order.assignedTo, order.createdBy]);
  return {
    ...order,
    assignedToUser: order.assignedTo ? userMap.get(String(order.assignedTo)) || null : null,
    createdByUser: userMap.get(String(order.createdBy)) || null
  };
};

export const createOrder = async (tenantModels, payload, actor, activeCompany) => {
  const { Order, Quotation, Customer, Lead, LeadActivity, Counter } = tenantModels;

  let customerId = payload.customerId;
  let leadId = payload.leadId || null;
  let items = payload.items || [];
  let subtotal = 0;
  let totalGst = 0;
  let grandTotal = 0;
  let deliveryAddress = payload.deliveryAddress || '';

  if (payload.quotationId) {
    const quotation = await Quotation.findById(payload.quotationId);
    if (!quotation) {
      throw new ApiError(404, 'Referenced quotation not found');
    }
    if (quotation.status === 'REJECTED') {
      throw new ApiError(400, 'Cannot create an order from a rejected quotation');
    }
    const existingActiveOrder = await Order.exists({
      quotationId: quotation._id,
      orderStatus: { $ne: 'CANCELLED' }
    });
    if (existingActiveOrder) {
      throw new ApiError(409, 'An active order already exists for this quotation');
    }
    customerId = quotation.customerId;
    leadId = leadId || quotation.leadId || null;

    // Auto-link or create Customer when converting a Lead-only Quotation into an Order
    if (!customerId) {
      const snap = quotation.customerSnapshot || {};
      const leadDoc = leadId ? await Lead.findById(leadId) : null;

      if (leadDoc?.customerId) {
        customerId = leadDoc.customerId;
      } else {
        const phone = String(snap.mobileNumber || leadDoc?.mobileNumber || '').trim();
        let existingCustomer = phone
          ? await Customer.findOne({ mobileNumber: phone }).lean()
          : null;

        if (!existingCustomer) {
          const createdCustomer = await Customer.create({
            customerName:
              snap.customerName || leadDoc?.customerOrCompanyName || 'Customer',
            contactPerson:
              snap.contactPerson ||
              leadDoc?.contactPerson ||
              snap.customerName ||
              'Contact Person',
            mobileNumber: phone || '0000000000',
            email: snap.email || leadDoc?.email || '',
            address: snap.address || '',
            city: snap.city || leadDoc?.city || '',
            state: snap.state || leadDoc?.state || '',
            gstNumber: snap.gstNumber || '',
            assignedTo: leadDoc?.assignedTo || actor._id,
            labelIds: leadDoc?.labelIds || [],
            createdBy: actor._id
          });
          existingCustomer = createdCustomer;
        }
        customerId = existingCustomer._id;
      }

      if (leadDoc && !leadDoc.customerId) {
        leadDoc.customerId = customerId;
        leadDoc.status = 'Order Confirmed';
        leadDoc.convertedAt = leadDoc.convertedAt || new Date();
        await leadDoc.save();
      }
      quotation.customerId = customerId;
    }

    items = quotation.items;
    subtotal = quotation.totalTaxableAmount;
    totalGst = quotation.totalGst;
    grandTotal = quotation.grandTotal;
    deliveryAddress = deliveryAddress || quotation.customerSnapshot?.address || '';

    quotation.status = 'ACCEPTED';
    await quotation.save();
  } else {
    if (!customerId || items.length === 0) {
      throw new ApiError(400, 'Customer and items are required when creating a direct order');
    }
    const customer = await Customer.findById(customerId).lean();
    if (!customer) {
      throw new ApiError(404, 'Customer not found');
    }
    const totals = calculateQuotationTotals({
      items,
      companyState: activeCompany.address?.state || '',
      customerState: customer.state || ''
    });
    items = totals.items;
    subtotal = totals.totalTaxableAmount;
    totalGst = totals.totalGst;
    grandTotal = totals.grandTotal;
    deliveryAddress = deliveryAddress || customer.address || '';
  }

  let assignedTo = actor._id;
  if (actor.role !== ROLES.SALES_EMPLOYEE && payload.assignedTo) {
    await verifyCompanyEmployee(payload.assignedTo, activeCompany._id);
    assignedTo = payload.assignedTo;
  }

  const orderNumber = await getNextSequenceNumber(
    Counter,
    `${COUNTER_KEYS.ORDER}_${activeCompany.codePrefix}`,
    'ORD',
    activeCompany.codePrefix
  );

  const order = await Order.create({
    orderNumber,
    quotationId: payload.quotationId || null,
    customerId,
    leadId,
    items,
    subtotal,
    totalGst,
    grandTotal,
    orderStatus: 'CONFIRMED',
    expectedDeliveryDate: payload.expectedDeliveryDate || null,
    deliveryAddress,
    remarks: payload.remarks || '',
    assignedTo,
    createdBy: actor._id
  });

  if (leadId) {
    await Lead.updateOne({ _id: leadId }, { $set: { status: 'Order Confirmed' } });
  }

  await LeadActivity.create({
    leadId,
    customerId,
    activityType: 'ORDER_CONFIRMED',
    newValue: orderNumber,
    remark: `Order ${orderNumber} confirmed (INR ${grandTotal})`,
    performedBy: actor._id,
    performedByName: actor.name
  });

  return order;
};

export const updateOrderStatus = async (tenantModels, orderId, payload, actor) => {
  const { Order } = tenantModels;
  const order = await Order.findById(orderId);
  if (!order) {
    throw new ApiError(404, 'Order not found');
  }

  if (
    actor.role === ROLES.SALES_EMPLOYEE &&
    String(order.assignedTo || '') !== String(actor._id) &&
    String(order.createdBy) !== String(actor._id)
  ) {
    throw new ApiError(403, 'Access denied to update this order');
  }

  order.orderStatus = payload.orderStatus;
  if (payload.remarks) order.remarks = payload.remarks;
  if (payload.expectedDeliveryDate !== undefined) {
    order.expectedDeliveryDate = payload.expectedDeliveryDate;
  }

  await order.save();
  return order;
};

