import { ROLES } from '../config/constants.js';
import { ACTIONS, MODULES } from '../config/permissions.js';
import { hasModulePermission } from '../middleware/permission.middleware.js';
import { ApiError } from '../utils/ApiError.js';
import {
  parsePaginationParams,
  buildPaginationMeta,
  buildSearchRegex
} from '../utils/paginationHelper.js';
import { getUsersMapByIds } from './user.service.js';
import { verifyCompanyEmployee } from './leadAssignment.service.js';

const hydrateCustomersWithUsers = async (customers) => {
  const userMap = await getUsersMapByIds(customers.map((c) => c.assignedTo));
  return customers.map((customer) => ({
    ...customer,
    assignedToUser: customer.assignedTo
      ? userMap.get(String(customer.assignedTo)) || null
      : null
  }));
};

export const listCustomers = async (tenantModels, query = {}, actor) => {
  const { Customer } = tenantModels;
  const { page, limit, skip, sort } = parsePaginationParams(query);

  const filter = {};
  if (actor.role === ROLES.SALES_EMPLOYEE) {
    filter.assignedTo = actor._id;
  } else if (query.assignedTo) {
    filter.assignedTo = query.assignedTo;
  }

  if (query.labelId) {
    filter.labelIds = query.labelId;
  } else if (query.labelIds) {
    const ids = String(query.labelIds).split(',').map((s) => s.trim()).filter(Boolean);
    if (ids.length > 0) filter.labelIds = { $in: ids };
  }
  if (query.city) filter.city = buildSearchRegex(query.city);
  if (query.state) filter.state = buildSearchRegex(query.state);
  if (query.isActive !== undefined) {
    filter.isActive = query.isActive === 'true';
  }
  if (query.search) {
    const regex = buildSearchRegex(query.search);
    filter.$or = [
      { customerName: regex },
      { contactPerson: regex },
      { mobileNumber: regex },
      { email: regex },
      { gstNumber: regex }
    ];
  }

  const [customers, total] = await Promise.all([
    Customer.find(filter)
      .populate('labelIds', 'name color')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Customer.countDocuments(filter)
  ]);

  return {
    items: await hydrateCustomersWithUsers(customers),
    meta: buildPaginationMeta(total, page, limit)
  };
};

export const getCustomerProfileWithHistory = async (tenantModels, customerId, actor) => {
  const { Customer, Lead, LeadActivity, Quotation, Order, FollowUp } = tenantModels;
  const customer = await Customer.findById(customerId)
    .populate('labelIds', 'name color description')
    .lean();

  if (!customer) {
    throw new ApiError(404, 'Customer not found');
  }

  if (
    actor.role === ROLES.SALES_EMPLOYEE &&
    String(customer.assignedTo || '') !== String(actor._id)
  ) {
    throw new ApiError(403, 'Access denied to customer not assigned to you');
  }

  // Match leads either explicitly linked by customerId or by mobileNumber
  const [leads, quotations, orders, followUps, [hydratedCustomer]] = await Promise.all([
    Lead.find({
      $or: [{ customerId: customer._id }, { mobileNumber: customer.mobileNumber }]
    })
      .populate('labelIds', 'name color')
      .sort({ createdAt: -1 })
      .lean(),
    Quotation.find({ customerId: customer._id })
      .select('quotationNumber grandTotal status validUntil pdfPath createdAt')
      .sort({ createdAt: -1 })
      .lean(),
    Order.find({ customerId: customer._id })
      .select('orderNumber grandTotal orderStatus expectedDeliveryDate createdAt')
      .sort({ createdAt: -1 })
      .lean(),
    FollowUp.find({ customerId: customer._id }).sort({ scheduledAt: -1 }).lean(),
    hydrateCustomersWithUsers([customer])
  ]);

  const leadIds = leads.map((l) => l._id);
  const communicationHistory = await LeadActivity.find({
    $or: [{ customerId: customer._id }, { leadId: { $in: leadIds } }]
  })
    .sort({ createdAt: -1 })
    .lean();

  const historyUserMap = await getUsersMapByIds([
    ...leads.map((l) => l.assignedTo),
    ...followUps.map((f) => f.assignedTo)
  ]);

  return {
    customer: hydratedCustomer,
    history: {
      leads: leads.map((l) => ({
        ...l,
        assignedToUser: l.assignedTo ? historyUserMap.get(String(l.assignedTo)) || null : null
      })),
      quotations,
      orders,
      followUps: followUps.map((f) => ({
        ...f,
        assignedToUser: f.assignedTo ? historyUserMap.get(String(f.assignedTo)) || null : null
      })),
      communicationHistory
    }
  };
};

export const createCustomer = async (tenantModels, payload, actor, activeCompany) => {
  const { Customer } = tenantModels;
  let assignedTo = payload.assignedTo || null;

  if (assignedTo) {
    await verifyCompanyEmployee(assignedTo, activeCompany._id);
  } else if (actor.role === ROLES.SALES_EMPLOYEE) {
    assignedTo = actor._id;
  }

  const customer = await Customer.create({
    ...payload,
    assignedTo,
    createdBy: actor._id
  });

  const populated = await Customer.findById(customer._id)
    .populate('labelIds', 'name color')
    .lean();
  const [hydrated] = await hydrateCustomersWithUsers([populated]);
  return hydrated;
};

export const updateCustomer = async (tenantModels, customerId, payload, actor, activeCompany) => {
  const { Customer } = tenantModels;
  const existing = await Customer.findById(customerId);
  if (!existing) {
    throw new ApiError(404, 'Customer not found');
  }

  if (
    actor.role === ROLES.SALES_EMPLOYEE &&
    String(existing.assignedTo || '') !== String(actor._id)
  ) {
    throw new ApiError(403, 'Access denied to update this customer');
  }

  const isAssigneeChanging =
    payload.assignedTo !== undefined &&
    String(payload.assignedTo || '') !== String(existing.assignedTo || '');

  if (isAssigneeChanging) {
    if (!hasModulePermission(actor, MODULES.CUSTOMERS, ACTIONS.ASSIGN)) {
      throw new ApiError(403, 'Permission denied: requires assign access on customers');
    }
    if (payload.assignedTo) {
      await verifyCompanyEmployee(payload.assignedTo, activeCompany._id);
    }
  }

  Object.assign(existing, payload);
  await existing.save();

  const populated = await Customer.findById(existing._id)
    .populate('labelIds', 'name color')
    .lean();
  const [hydrated] = await hydrateCustomersWithUsers([populated]);
  return hydrated;
};

export const assignCustomer = async (tenantModels, customerId, assignedTo, activeCompany) => {
  await verifyCompanyEmployee(assignedTo, activeCompany._id);
  const { Customer } = tenantModels;
  const customer = await Customer.findByIdAndUpdate(
    customerId,
    { $set: { assignedTo } },
    { new: true }
  )
    .populate('labelIds', 'name color')
    .lean();

  if (!customer) {
    throw new ApiError(404, 'Customer not found');
  }

  const [hydrated] = await hydrateCustomersWithUsers([customer]);
  return hydrated;
};

export const deleteCustomer = async (tenantModels, customerId) => {
  const { Customer, Quotation, Order } = tenantModels;
  const [hasQuotes, hasOrders] = await Promise.all([
    Quotation.exists({ customerId }),
    Order.exists({ customerId })
  ]);
  if (hasQuotes || hasOrders) {
    throw new ApiError(
      409,
      'Cannot delete customer with existing quotations or orders. Deactivate instead.'
    );
  }

  const customer = await Customer.findByIdAndDelete(customerId);
  if (!customer) {
    throw new ApiError(404, 'Customer not found');
  }
  return customer;
};

