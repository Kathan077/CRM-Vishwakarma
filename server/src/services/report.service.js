import { LEAD_STATUSES, QUOTATION_STATUSES } from '../config/constants.js';
import { getMasterModels } from '../config/masterDb.js';
import { getTenantModels, resolveCompanyDbName } from '../config/tenantDbManager.js';
import { ApiError } from '../utils/ApiError.js';
import { convertToCsv } from '../utils/csvHelper.js';
import { formatDateIndia } from '../utils/dateHelper.js';
import { buildSearchRegex } from '../utils/paginationHelper.js';
import { getUsersMapByIds } from './user.service.js';

const buildDateMatch = (fromDate, toDate, field = 'createdAt') => {
  if (!fromDate && !toDate) return {};
  const range = {};
  if (fromDate) range.$gte = new Date(fromDate);
  if (toDate) {
    const end = new Date(toDate);
    end.setHours(23, 59, 59, 999);
    range.$lte = end;
  }
  return { [field]: range };
};

const round2 = (num) => Number(Number(num || 0).toFixed(2));

const formatPeriodLabel = (periodKey) => {
  if (!periodKey) return '';
  if (periodKey.length === 7) {
    const [yr, mo] = periodKey.split('-');
    const dt = new Date(Number(yr), Number(mo) - 1, 1);
    return dt.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
  }
  const dt = new Date(periodKey);
  if (Number.isNaN(dt.getTime())) return periodKey;
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
};

const shouldUseDailyTrend = (fromDate, toDate) => {
  if (!fromDate || !toDate) return false;
  const diffDays = (new Date(toDate) - new Date(fromDate)) / (1000 * 60 * 60 * 24);
  return diffDays <= 45;
};

export const getCompanySalesReport = async (tenantModels, query = {}) => {
  const { Lead, Quotation, Order, FollowUp } = tenantModels;
  const dateFilter = buildDateMatch(query.fromDate, query.toDate);
  const useDaily = shouldUseDailyTrend(query.fromDate, query.toDate);
  const dateFmt = useDaily ? '%Y-%m-%d' : '%Y-%m';
  const now = new Date();

  const [
    leadsCount,
    convertedLeadsCount,
    quotationsAgg,
    quotationStatusAgg,
    ordersAgg,
    ordersGstAgg,
    ordersList,
    pendingQuotes,
    quoteTrendAgg,
    orderTrendAgg,
    pendingFollowUpsCount,
    overdueFollowUpsCount
  ] = await Promise.all([
    Lead.countDocuments(dateFilter),
    Lead.countDocuments({ ...dateFilter, status: 'Order Confirmed' }),
    Quotation.aggregate([
      { $match: { ...dateFilter, status: { $ne: 'REJECTED' } } },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          totalValue: { $sum: '$grandTotal' },
          totalTaxable: { $sum: '$totalTaxableAmount' },
          totalCgst: { $sum: '$totalCgst' },
          totalSgst: { $sum: '$totalSgst' },
          totalIgst: { $sum: '$totalIgst' },
          totalReceived: { $sum: '$receivedAmount' },
          totalBalance: { $sum: '$balanceAmount' }
        }
      }
    ]),
    Quotation.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalValue: { $sum: '$grandTotal' }
        }
      }
    ]),
    Order.aggregate([
      { $match: { ...dateFilter, orderStatus: { $ne: 'CANCELLED' } } },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          totalValue: { $sum: '$grandTotal' },
          totalTaxable: { $sum: '$subtotal' },
          totalGst: { $sum: '$totalGst' }
        }
      }
    ]),
    Quotation.aggregate([
      { $match: { ...dateFilter, status: 'ACCEPTED' } },
      {
        $group: {
          _id: null,
          cgst: { $sum: '$totalCgst' },
          sgst: { $sum: '$totalSgst' },
          igst: { $sum: '$totalIgst' }
        }
      }
    ]),
    Order.find(dateFilter)
      .populate('customerId', 'customerName gstNumber mobileNumber city state')
      .sort({ createdAt: -1 })
      .limit(query.format === 'csv' ? 10000 : 200)
      .lean(),
    Quotation.find({
      ...dateFilter,
      status: { $in: ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'SENT'] }
    })
      .select(
        'quotationNumber customRefNo recipientType customerSnapshot grandTotal balanceAmount receivedAmount status quotationDate validUntil createdAt'
      )
      .sort({ createdAt: -1 })
      .limit(25)
      .lean(),
    Quotation.aggregate([
      { $match: { ...dateFilter, status: { $ne: 'REJECTED' } } },
      {
        $group: {
          _id: { $dateToString: { format: dateFmt, date: '$createdAt', timezone: '+05:30' } },
          quotationsCount: { $sum: 1 },
          quotedValue: { $sum: '$grandTotal' }
        }
      },
      { $sort: { _id: 1 } }
    ]),
    Order.aggregate([
      { $match: { ...dateFilter, orderStatus: { $ne: 'CANCELLED' } } },
      {
        $group: {
          _id: { $dateToString: { format: dateFmt, date: '$createdAt', timezone: '+05:30' } },
          ordersCount: { $sum: 1 },
          salesRevenue: { $sum: '$grandTotal' }
        }
      },
      { $sort: { _id: 1 } }
    ]),
    FollowUp.countDocuments({ status: 'PENDING' }),
    FollowUp.countDocuments({ status: 'PENDING', scheduledAt: { $lt: now } })
  ]);

  const qStats = quotationsAgg[0] || {};
  const oStats = ordersAgg[0] || {};
  const acceptedTax = ordersGstAgg[0] || {};
  const quotationsCount = qStats.count || 0;
  const quotationsValue = round2(qStats.totalValue);
  const ordersCount = oStats.count || 0;
  const ordersValue = round2(oStats.totalValue);

  const summary = {
    leadsCount,
    convertedLeadsCount,
    conversionRate: leadsCount > 0 ? round2((convertedLeadsCount / leadsCount) * 100) : 0,
    quotationsCount,
    quotationsValue,
    quoteWinRate: quotationsCount > 0 ? round2((ordersCount / quotationsCount) * 100) : 0,
    ordersCount,
    ordersValue,
    avgOrderValue: ordersCount > 0 ? round2(ordersValue / ordersCount) : 0,
    totalTaxable: round2(oStats.totalTaxable),
    totalGst: round2(oStats.totalGst),
    totalCgst: round2(acceptedTax.cgst || qStats.totalCgst || 0),
    totalSgst: round2(acceptedTax.sgst || qStats.totalSgst || 0),
    totalIgst: round2(acceptedTax.igst || qStats.totalIgst || 0),
    totalQuotedReceived: round2(qStats.totalReceived),
    totalQuotedBalance: round2(qStats.totalBalance),
    pendingFollowUpsCount,
    overdueFollowUpsCount
  };

  const statusMap = new Map(quotationStatusAgg.map((s) => [s._id, s]));
  const quotationBreakdown = QUOTATION_STATUSES.map((st) => ({
    status: st,
    count: statusMap.get(st)?.count || 0,
    totalValue: round2(statusMap.get(st)?.totalValue || 0)
  }));

  const periodKeys = new Set([
    ...quoteTrendAgg.map((q) => q._id),
    ...orderTrendAgg.map((o) => o._id)
  ]);
  const qtMap = new Map(quoteTrendAgg.map((x) => [x._id, x]));
  const otMap = new Map(orderTrendAgg.map((x) => [x._id, x]));
  const trend = [...periodKeys].sort().map((period) => ({
    period,
    label: formatPeriodLabel(period),
    quotationsCount: qtMap.get(period)?.quotationsCount || 0,
    quotedValue: round2(qtMap.get(period)?.quotedValue || 0),
    ordersCount: otMap.get(period)?.ordersCount || 0,
    salesRevenue: round2(otMap.get(period)?.salesRevenue || 0)
  }));

  if (query.format === 'csv') {
    const csvRows = ordersList.map((o) => ({
      orderNumber: o.orderNumber,
      customerName: o.customerId?.customerName || '',
      gstNumber: o.customerId?.gstNumber || '',
      orderStatus: o.orderStatus,
      subtotal: o.subtotal,
      totalGst: o.totalGst,
      grandTotal: o.grandTotal,
      createdAt: new Date(o.createdAt).toISOString().slice(0, 10)
    }));
    const csv = convertToCsv(csvRows, [
      { header: 'Order Number', key: 'orderNumber' },
      { header: 'Customer Name', key: 'customerName' },
      { header: 'GSTIN', key: 'gstNumber' },
      { header: 'Status', key: 'orderStatus' },
      { header: 'Taxable Amount', key: 'subtotal' },
      { header: 'GST Amount', key: 'totalGst' },
      { header: 'Grand Total', key: 'grandTotal' },
      { header: 'Date', key: 'createdAt' }
    ]);
    return { csv, summary };
  }

  return { summary, quotationBreakdown, trend, pendingQuotes, orders: ordersList };
};

export const getEmployeePerformanceReport = async (tenantModels, query = {}) => {
  const { Lead, Quotation, Order, FollowUp } = tenantModels;
  const dateFilter = buildDateMatch(query.fromDate, query.toDate);
  const now = new Date();

  const [leadStats, quoteStats, orderStats, followUpStats] = await Promise.all([
    Lead.aggregate([
      { $match: { ...dateFilter, assignedTo: { $ne: null } } },
      {
        $group: {
          _id: '$assignedTo',
          leadsAssigned: { $sum: 1 },
          leadsConverted: {
            $sum: { $cond: [{ $eq: ['$status', 'Order Confirmed'] }, 1, 0] }
          }
        }
      }
    ]),
    Quotation.aggregate([
      { $match: { ...dateFilter, status: { $ne: 'REJECTED' } } },
      {
        $group: {
          _id: '$createdBy',
          quotationsCount: { $sum: 1 },
          quotationsValue: { $sum: '$grandTotal' }
        }
      }
    ]),
    Order.aggregate([
      { $match: { ...dateFilter, orderStatus: { $ne: 'CANCELLED' }, assignedTo: { $ne: null } } },
      {
        $group: {
          _id: '$assignedTo',
          ordersCount: { $sum: 1 },
          revenue: { $sum: '$grandTotal' }
        }
      }
    ]),
    FollowUp.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: '$assignedTo',
          followUpsCompleted: {
            $sum: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, 1, 0] }
          },
          followUpsPending: {
            $sum: { $cond: [{ $eq: ['$status', 'PENDING'] }, 1, 0] }
          },
          followUpsOverdue: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$status', 'PENDING'] }, { $lt: ['$scheduledAt', now] }] },
                1,
                0
              ]
            }
          }
        }
      }
    ])
  ]);

  const idSet = new Set([
    ...leadStats.map((x) => String(x._id)),
    ...quoteStats.map((x) => String(x._id)),
    ...orderStats.map((x) => String(x._id)),
    ...followUpStats.map((x) => String(x._id))
  ]);

  const userMap = await getUsersMapByIds([...idSet]);
  const toMap = (arr) => new Map(arr.map((x) => [String(x._id), x]));
  const lMap = toMap(leadStats);
  const qMap = toMap(quoteStats);
  const oMap = toMap(orderStats);
  const fMap = toMap(followUpStats);

  const rows = [...idSet].map((uid) => {
    const user = userMap.get(uid);
    const l = lMap.get(uid);
    const q = qMap.get(uid);
    const o = oMap.get(uid);
    const f = fMap.get(uid);

    const leadsAssigned = l?.leadsAssigned || 0;
    const leadsConverted = l?.leadsConverted || 0;
    const followUpsCompleted = f?.followUpsCompleted || 0;
    const followUpsPending = f?.followUpsPending || 0;
    const followUpsOverdue = f?.followUpsOverdue || 0;
    const totalFu = followUpsCompleted + followUpsPending;

    return {
      employeeId: uid,
      name: user?.name || 'Unknown',
      loginId: user?.loginId || '',
      role: user?.role || '',
      leadsAssigned,
      leadsConverted,
      conversionRate: leadsAssigned > 0 ? round2((leadsConverted / leadsAssigned) * 100) : 0,
      quotationsCount: q?.quotationsCount || 0,
      quotationsValue: round2(q?.quotationsValue || 0),
      ordersCount: o?.ordersCount || 0,
      revenue: round2(o?.revenue || 0),
      followUpsCompleted,
      followUpsPending,
      followUpsOverdue,
      followUpDisciplineRate: totalFu > 0 ? round2((followUpsCompleted / totalFu) * 100) : 100
    };
  });

  if (query.format === 'csv') {
    const csv = convertToCsv(rows, [
      { header: 'Employee Name', key: 'name' },
      { header: 'Login ID', key: 'loginId' },
      { header: 'Leads Assigned', key: 'leadsAssigned' },
      { header: 'Leads Converted', key: 'leadsConverted' },
      { header: 'Conversion %', key: 'conversionRate' },
      { header: 'Quotations Created', key: 'quotationsCount' },
      { header: 'Quotations Value', key: 'quotationsValue' },
      { header: 'Orders Confirmed', key: 'ordersCount' },
      { header: 'Revenue', key: 'revenue' },
      { header: 'Follow-ups Completed', key: 'followUpsCompleted' },
      { header: 'Follow-ups Pending', key: 'followUpsPending' },
      { header: 'Follow-ups Overdue', key: 'followUpsOverdue' }
    ]);
    return { csv, rows };
  }

  return { rows };
};

export const getPipelineAndSourceReport = async (tenantModels, query = {}) => {
  const { Lead, Order } = tenantModels;
  const dateFilter = buildDateMatch(query.fromDate, query.toDate);

  const [stageAgg, sourceAgg, regionAgg, lostReasonAgg, ordersByLeadAgg] = await Promise.all([
    Lead.aggregate([
      { $match: dateFilter },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]),
    Lead.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: { $ifNull: ['$source', 'Direct'] },
          leadsCount: { $sum: 1 },
          convertedCount: {
            $sum: { $cond: [{ $eq: ['$status', 'Order Confirmed'] }, 1, 0] }
          },
          lostCount: {
            $sum: { $cond: [{ $eq: ['$status', 'Lost'] }, 1, 0] }
          }
        }
      },
      { $sort: { leadsCount: -1 } }
    ]),
    Lead.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: { state: '$state', city: '$city' },
          leadsCount: { $sum: 1 },
          convertedCount: {
            $sum: { $cond: [{ $eq: ['$status', 'Order Confirmed'] }, 1, 0] }
          }
        }
      },
      { $sort: { leadsCount: -1 } },
      { $limit: 40 }
    ]),
    Lead.aggregate([
      { $match: { ...dateFilter, status: 'Lost' } },
      {
        $group: {
          _id: {
            $cond: [
              { $gt: [{ $strLenCP: { $ifNull: ['$lostReason', ''] } }, 0] },
              '$lostReason',
              'Not Specified'
            ]
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } }
    ]),
    Order.aggregate([
      { $match: { ...dateFilter, orderStatus: { $ne: 'CANCELLED' }, leadId: { $ne: null } } },
      {
        $lookup: {
          from: 'leads',
          localField: 'leadId',
          foreignField: '_id',
          as: 'lead'
        }
      },
      { $unwind: { path: '$lead', preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: { $ifNull: ['$lead.source', 'Direct'] },
          ordersCount: { $sum: 1 },
          revenue: { $sum: '$grandTotal' }
        }
      }
    ])
  ]);

  const stageMap = new Map(stageAgg.map((s) => [s._id, s.count]));
  const totalLeads = stageAgg.reduce((acc, s) => acc + s.count, 0);
  const stages = LEAD_STATUSES.map((stage) => {
    const count = stageMap.get(stage) || 0;
    return {
      stage,
      count,
      sharePct: totalLeads > 0 ? round2((count / totalLeads) * 100) : 0
    };
  });

  const orderSourceMap = new Map(ordersByLeadAgg.map((o) => [o._id, o]));
  const sources = sourceAgg.map((s) => {
    const ord = orderSourceMap.get(s._id);
    return {
      source: s._id || 'Direct',
      leadsCount: s.leadsCount,
      convertedCount: s.convertedCount,
      lostCount: s.lostCount,
      conversionRate: s.leadsCount > 0 ? round2((s.convertedCount / s.leadsCount) * 100) : 0,
      ordersCount: ord?.ordersCount || 0,
      revenue: round2(ord?.revenue || 0)
    };
  });

  const regions = regionAgg.map((r) => ({
    state: r._id?.state || '-',
    city: r._id?.city || '-',
    leadsCount: r.leadsCount,
    convertedCount: r.convertedCount,
    conversionRate: r.leadsCount > 0 ? round2((r.convertedCount / r.leadsCount) * 100) : 0
  }));

  const lostReasons = lostReasonAgg.map((l) => ({
    reason: l._id || 'Not Specified',
    count: l.count
  }));

  if (query.format === 'csv') {
    const csv = convertToCsv(sources, [
      { header: 'Lead Source', key: 'source' },
      { header: 'Total Leads', key: 'leadsCount' },
      { header: 'Won Leads', key: 'convertedCount' },
      { header: 'Lost Leads', key: 'lostCount' },
      { header: 'Conversion %', key: 'conversionRate' },
      { header: 'Orders Count', key: 'ordersCount' },
      { header: 'Revenue (INR)', key: 'revenue' }
    ]);
    return { csv, sources, stages, regions, lostReasons };
  }

  return { totalLeads, stages, sources, regions, lostReasons };
};

export const getProductPerformanceReport = async (tenantModels, query = {}) => {
  const { Quotation, Order, Product } = tenantModels;
  const dateFilter = buildDateMatch(query.fromDate, query.toDate);

  const [quotedItemsAgg, soldItemsAgg, activeCatalogCount] = await Promise.all([
    Quotation.aggregate([
      { $match: { ...dateFilter, status: { $ne: 'REJECTED' } } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.productName',
          hsnCode: { $first: '$items.hsnCode' },
          unit: { $first: '$items.unit' },
          quotedLines: { $sum: 1 },
          quotedQty: { $sum: '$items.quantity' },
          quotedValue: { $sum: '$items.lineTotal' },
          avgUnitPrice: { $avg: '$items.unitPrice' }
        }
      }
    ]),
    Order.aggregate([
      { $match: { ...dateFilter, orderStatus: { $ne: 'CANCELLED' } } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.productName',
          hsnCode: { $first: '$items.hsnCode' },
          unit: { $first: '$items.unit' },
          orderCount: { $sum: 1 },
          soldQty: { $sum: '$items.quantity' },
          soldValue: { $sum: '$items.lineTotal' },
          gstCollected: {
            $sum: {
              $add: [
                { $ifNull: ['$items.cgstAmount', 0] },
                { $ifNull: ['$items.sgstAmount', 0] },
                { $ifNull: ['$items.igstAmount', 0] }
              ]
            }
          }
        }
      }
    ]),
    Product.countDocuments({ isActive: true })
  ]);

  const productNames = new Set([
    ...quotedItemsAgg.map((q) => q._id),
    ...soldItemsAgg.map((s) => s._id)
  ]);
  const qMap = new Map(quotedItemsAgg.map((x) => [x._id, x]));
  const sMap = new Map(soldItemsAgg.map((x) => [x._id, x]));

  const products = [...productNames]
    .filter(Boolean)
    .map((name) => {
      const q = qMap.get(name);
      const s = sMap.get(name);
      return {
        productName: name,
        hsnCode: s?.hsnCode || q?.hsnCode || '-',
        unit: s?.unit || q?.unit || 'Pcs',
        quotedCount: q?.quotedLines || 0,
        quotedQty: round2(q?.quotedQty || 0),
        quotedValue: round2(q?.quotedValue || 0),
        orderCount: s?.orderCount || 0,
        soldQty: round2(s?.soldQty || 0),
        soldValue: round2(s?.soldValue || 0),
        avgUnitPrice: round2(q?.avgUnitPrice || 0),
        gstCollected: round2(s?.gstCollected || 0)
      };
    })
    .sort((a, b) => b.soldValue - a.soldValue || b.quotedValue - a.quotedValue);

  const summary = {
    activeCatalogCount,
    productsQuotedCount: products.filter((p) => p.quotedCount > 0).length,
    productsSoldCount: products.filter((p) => p.soldQty > 0).length,
    totalSoldValue: round2(products.reduce((acc, p) => acc + p.soldValue, 0)),
    totalQuotedValue: round2(products.reduce((acc, p) => acc + p.quotedValue, 0))
  };

  if (query.format === 'csv') {
    const csv = convertToCsv(products, [
      { header: 'Product Name', key: 'productName' },
      { header: 'HSN Code', key: 'hsnCode' },
      { header: 'Unit', key: 'unit' },
      { header: 'Times Quoted', key: 'quotedCount' },
      { header: 'Quoted Qty', key: 'quotedQty' },
      { header: 'Quoted Value (INR)', key: 'quotedValue' },
      { header: 'Orders Count', key: 'orderCount' },
      { header: 'Sold Qty', key: 'soldQty' },
      { header: 'Sold Revenue (INR)', key: 'soldValue' }
    ]);
    return { csv, summary, products };
  }

  return { summary, products };
};

export const getCustomerSummaryReport = async (tenantModels, query = {}) => {
  const { Customer, Quotation, Order, FollowUp } = tenantModels;
  const dateFilter = buildDateMatch(query.fromDate, query.toDate);

  if (query.customerId) {
    const customer = await Customer.findById(query.customerId).lean();
    if (!customer) {
      throw new ApiError(404, 'Customer not found');
    }

    const [quotations, orders, followUps] = await Promise.all([
      Quotation.find({ ...dateFilter, customerId: customer._id })
        .select(
          'quotationNumber customRefNo quotationDate grandTotal receivedAmount balanceAmount totalGst status'
        )
        .sort({ createdAt: -1 })
        .lean(),
      Order.find({ ...dateFilter, customerId: customer._id })
        .select('orderNumber orderStatus subtotal totalGst grandTotal createdAt')
        .sort({ createdAt: -1 })
        .lean(),
      FollowUp.find({ ...dateFilter, customerId: customer._id })
        .select('reminderNote status scheduledAt completedAt')
        .sort({ scheduledAt: -1 })
        .limit(20)
        .lean()
    ]);

    const nonRejectedQuotes = quotations.filter((q) => q.status !== 'REJECTED');
    const activeOrders = orders.filter((o) => o.orderStatus !== 'CANCELLED');
    const statement = {
      customer,
      quotations,
      orders,
      followUps,
      totals: {
        quotationsCount: nonRejectedQuotes.length,
        quotedValue: round2(nonRejectedQuotes.reduce((acc, q) => acc + Number(q.grandTotal || 0), 0)),
        ordersCount: activeOrders.length,
        ordersValue: round2(activeOrders.reduce((acc, o) => acc + Number(o.grandTotal || 0), 0)),
        receivedAmount: round2(nonRejectedQuotes.reduce((acc, q) => acc + Number(q.receivedAmount || 0), 0)),
        balanceAmount: round2(nonRejectedQuotes.reduce((acc, q) => acc + Number(q.balanceAmount || 0), 0))
      }
    };
    return { statement };
  }

  const [customersList, quoteAgg, orderAgg] = await Promise.all([
    Customer.find({ isActive: true })
      .select('customerName contactPerson mobileNumber email city state gstNumber createdAt')
      .sort({ customerName: 1 })
      .lean(),
    Quotation.aggregate([
      { $match: { ...dateFilter, customerId: { $ne: null }, status: { $ne: 'REJECTED' } } },
      {
        $group: {
          _id: '$customerId',
          quotationsCount: { $sum: 1 },
          quotedValue: { $sum: '$grandTotal' },
          receivedAmount: { $sum: '$receivedAmount' },
          balanceAmount: { $sum: '$balanceAmount' },
          lastQuoteAt: { $max: '$createdAt' }
        }
      }
    ]),
    Order.aggregate([
      { $match: { ...dateFilter, customerId: { $ne: null }, orderStatus: { $ne: 'CANCELLED' } } },
      {
        $group: {
          _id: '$customerId',
          ordersCount: { $sum: 1 },
          ordersValue: { $sum: '$grandTotal' },
          lastOrderAt: { $max: '$createdAt' }
        }
      }
    ])
  ]);

  const qMap = new Map(quoteAgg.map((x) => [String(x._id), x]));
  const oMap = new Map(orderAgg.map((x) => [String(x._id), x]));

  const customers = customersList
    .map((c) => {
      const q = qMap.get(String(c._id));
      const o = oMap.get(String(c._id));
      return {
        customerId: c._id,
        customerName: c.customerName,
        contactPerson: c.contactPerson,
        mobileNumber: c.mobileNumber,
        email: c.email || '',
        city: c.city || '',
        state: c.state || '',
        gstNumber: c.gstNumber || '',
        quotationsCount: q?.quotationsCount || 0,
        quotedValue: round2(q?.quotedValue || 0),
        ordersCount: o?.ordersCount || 0,
        ordersValue: round2(o?.ordersValue || 0),
        receivedAmount: round2(q?.receivedAmount || 0),
        balanceAmount: round2(q?.balanceAmount || 0),
        lastActivityAt: o?.lastOrderAt || q?.lastQuoteAt || c.createdAt
      };
    })
    .sort((a, b) => b.ordersValue - a.ordersValue || b.quotedValue - a.quotedValue);

  const summary = {
    totalCustomers: customers.length,
    activeBuyingCustomers: customers.filter((c) => c.ordersCount > 0).length,
    totalRevenue: round2(customers.reduce((acc, c) => acc + c.ordersValue, 0)),
    totalQuoted: round2(customers.reduce((acc, c) => acc + c.quotedValue, 0))
  };

  if (query.format === 'csv') {
    const csv = convertToCsv(customers, [
      { header: 'Customer Name', key: 'customerName' },
      { header: 'Contact Person', key: 'contactPerson' },
      { header: 'Mobile', key: 'mobileNumber' },
      { header: 'City', key: 'city' },
      { header: 'State', key: 'state' },
      { header: 'GSTIN', key: 'gstNumber' },
      { header: 'Quotations', key: 'quotationsCount' },
      { header: 'Quoted Value (INR)', key: 'quotedValue' },
      { header: 'Orders', key: 'ordersCount' },
      { header: 'Order Revenue (INR)', key: 'ordersValue' },
      { header: 'Received Amount (INR)', key: 'receivedAmount' },
      { header: 'Balance (INR)', key: 'balanceAmount' }
    ]);
    return { csv, summary, customers };
  }

  return { summary, customers };
};

const parseFilterArray = (rawVal) => {
  if (!rawVal) return [];
  const list = Array.isArray(rawVal)
    ? rawVal
    : String(rawVal)
        .split(',')
        .map((s) => s.trim());
  return [...new Set(list.filter(Boolean))];
};

export const getContactSourceReport = async (tenantModels, query = {}) => {
  const { Contact, MasterOption } = tenantModels;
  const dateFilter = buildDateMatch(query.fromDate, query.toDate, 'creationDate');

  const selectedSources = parseFilterArray(query.sourceDetails || query.sourceDetail);
  const matchMode = query.matchMode === 'all' ? 'all' : 'any';

  const filter = { ...dateFilter };
  if (selectedSources.length > 0) {
    if (matchMode === 'all') {
      filter.sourceDetails = { $all: selectedSources };
    } else {
      filter.$or = [
        { sourceDetails: { $in: selectedSources } },
        { source: { $in: selectedSources } }
      ];
    }
  }
  if (query.industryType) filter.industryType = query.industryType;
  if (query.state) filter.state = query.state;
  if (query.city) filter.city = query.city;
  if (query.status) filter.status = query.status;
  if (query.enteredBy) filter.enteredBy = query.enteredBy;
  if (query.search) {
    const regex = buildSearchRegex(query.search);
    const searchOr = [
      { contactNumber: regex },
      { companyName: regex },
      { contactPerson: regex },
      { mobileNumber: regex },
      { email: regex },
      { city: regex },
      { state: regex },
      { industryType: regex },
      { gstNumber: regex },
      { sourceDetails: regex }
    ];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchOr }];
      delete filter.$or;
    } else {
      filter.$or = searchOr;
    }
  }

  const [contactsRaw, allSnapshot, masterSources] = await Promise.all([
    Contact.find(filter).sort({ creationDate: -1, createdAt: -1 }).lean(),
    Contact.find({})
      .select('source sourceDetails state city industryType enteredBy createdBy')
      .lean(),
    MasterOption.find({ category: 'CONTACT_SOURCE', isActive: true })
      .select('label')
      .lean()
  ]);

  const allUserIds = [
    ...contactsRaw.map((c) => c.enteredBy || c.createdBy),
    ...allSnapshot.map((c) => c.enteredBy || c.createdBy)
  ].filter(Boolean);
  const userMap = await getUsersMapByIds(allUserIds);

  const sourceMap = new Map();
  const stateMap = new Map();
  const industryMap = new Map();

  const contacts = contactsRaw.map((c) => {
    const tags =
      Array.isArray(c.sourceDetails) && c.sourceDetails.length > 0
        ? c.sourceDetails
        : [c.source || 'Direct'];
    const isConverted = c.status === 'CONVERTED_TO_LEAD';

    tags.forEach((tag) => {
      const cleanTag = String(tag || '').trim() || 'Direct';
      const entry = sourceMap.get(cleanTag) || {
        source: cleanTag,
        totalContacts: 0,
        newContacts: 0,
        convertedContacts: 0
      };
      entry.totalContacts += 1;
      if (isConverted) entry.convertedContacts += 1;
      else entry.newContacts += 1;
      sourceMap.set(cleanTag, entry);
    });

    const stKey = String(c.state || '').trim() || 'Unspecified';
    const stEntry = stateMap.get(stKey) || {
      state: stKey,
      country: c.country || 'India',
      totalContacts: 0,
      convertedContacts: 0
    };
    stEntry.totalContacts += 1;
    if (isConverted) stEntry.convertedContacts += 1;
    stateMap.set(stKey, stEntry);

    const indKey = String(c.industryType || '').trim() || 'Unspecified';
    const indEntry = industryMap.get(indKey) || {
      industryType: indKey,
      totalContacts: 0,
      convertedContacts: 0
    };
    indEntry.totalContacts += 1;
    if (isConverted) indEntry.convertedContacts += 1;
    industryMap.set(indKey, indEntry);

    const enteredUser = userMap.get(String(c.enteredBy || c.createdBy || ''));
    return {
      _id: c._id,
      contactNumber: c.contactNumber || '-',
      creationDate: c.creationDate || c.createdAt,
      creationDateLabel: formatDateIndia(c.creationDate || c.createdAt),
      companyName: c.companyName,
      contactPerson: c.contactPerson,
      designation: c.designation || '',
      mobileNumber: `${c.countryCode ? `${c.countryCode} ` : ''}${c.mobileNumber || ''}`.trim(),
      email: c.email || '',
      city: c.city || '',
      state: c.state || '',
      country: c.country || 'India',
      industryType: c.industryType || '',
      gstNumber: c.gstNumber || '',
      sourceDetails: tags,
      sourceTagsText: tags.join(', '),
      status: c.status || 'NEW',
      enteredByName: enteredUser?.name || '-'
    };
  });

  const sourceBreakdown = [...sourceMap.values()]
    .map((s) => ({
      ...s,
      conversionRate: s.totalContacts > 0 ? round2((s.convertedContacts / s.totalContacts) * 100) : 0
    }))
    .sort((a, b) => b.totalContacts - a.totalContacts);

  const stateBreakdown = [...stateMap.values()]
    .map((s) => ({
      ...s,
      conversionRate: s.totalContacts > 0 ? round2((s.convertedContacts / s.totalContacts) * 100) : 0
    }))
    .sort((a, b) => b.totalContacts - a.totalContacts);

  const industryBreakdown = [...industryMap.values()]
    .map((i) => ({
      ...i,
      conversionRate: i.totalContacts > 0 ? round2((i.convertedContacts / i.totalContacts) * 100) : 0
    }))
    .sort((a, b) => b.totalContacts - a.totalContacts);

  const totalContacts = contacts.length;
  const convertedContactsCount = contacts.filter((c) => c.status === 'CONVERTED_TO_LEAD').length;
  const newContactsCount = totalContacts - convertedContactsCount;

  const summary = {
    totalContacts,
    newContactsCount,
    convertedContactsCount,
    conversionRate: totalContacts > 0 ? round2((convertedContactsCount / totalContacts) * 100) : 0,
    uniqueSourcesCount: sourceBreakdown.length,
    uniqueStatesCount: stateBreakdown.filter((s) => s.state !== 'Unspecified').length
  };

  // Distinct dropdown & chip options across company contacts
  const allSourcesSet = new Set(masterSources.map((m) => m.label).filter(Boolean));
  const allStatesSet = new Set();
  const allCitiesSet = new Set();
  const allIndustriesSet = new Set();
  const enteredByMap = new Map();

  for (const snap of allSnapshot) {
    (Array.isArray(snap.sourceDetails) && snap.sourceDetails.length > 0
      ? snap.sourceDetails
      : [snap.source]
    )
      .filter(Boolean)
      .forEach((t) => allSourcesSet.add(t));
    if (snap.state) allStatesSet.add(snap.state);
    if (snap.city) allCitiesSet.add(snap.city);
    if (snap.industryType) allIndustriesSet.add(snap.industryType);
    const uid = String(snap.enteredBy || snap.createdBy || '');
    if (uid && !enteredByMap.has(uid) && userMap.has(uid)) {
      enteredByMap.set(uid, { _id: uid, name: userMap.get(uid).name });
    }
  }

  const filterOptions = {
    sources: [...allSourcesSet].sort((a, b) => a.localeCompare(b)),
    states: [...allStatesSet].sort((a, b) => a.localeCompare(b)),
    cities: [...allCitiesSet].sort((a, b) => a.localeCompare(b)),
    industryTypes: [...allIndustriesSet].sort((a, b) => a.localeCompare(b)),
    employees: [...enteredByMap.values()].sort((a, b) => a.name.localeCompare(b.name))
  };

  if (query.format === 'csv') {
    const csv = convertToCsv(contacts, [
      { header: 'Contact No.', key: 'contactNumber' },
      { header: 'Creation Date', key: 'creationDateLabel' },
      { header: 'Company Name', key: 'companyName' },
      { header: 'Contact Person', key: 'contactPerson' },
      { header: 'Designation', key: 'designation' },
      { header: 'Mobile', key: 'mobileNumber' },
      { header: 'Email', key: 'email' },
      { header: 'Source / Exhibition Tags', key: 'sourceTagsText' },
      { header: 'Industry Type', key: 'industryType' },
      { header: 'City', key: 'city' },
      { header: 'State', key: 'state' },
      { header: 'Country', key: 'country' },
      { header: 'GSTIN', key: 'gstNumber' },
      { header: 'Status', key: 'status' },
      { header: 'Entered By', key: 'enteredByName' }
    ]);
    return {
      csv,
      summary,
      sourceBreakdown,
      stateBreakdown,
      industryBreakdown,
      filterOptions,
      contacts,
      appliedFilters: { selectedSources, matchMode }
    };
  }

  return {
    summary,
    sourceBreakdown,
    stateBreakdown,
    industryBreakdown,
    filterOptions,
    contacts,
    appliedFilters: { selectedSources, matchMode }
  };
};

export const getConsolidatedReport = async (query = {}) => {
  const { Company } = getMasterModels();
  const companies = await Company.find({ isActive: true }).sort({ createdAt: 1 }).lean();

  const perCompany = await Promise.all(
    companies.map(async (company) => {
      const tenantModels = getTenantModels(resolveCompanyDbName(company));
      const { summary } = await getCompanySalesReport(tenantModels, query);
      return {
        companyId: company._id,
        companyName: company.name,
        gstNumber: company.gstNumber,
        ...summary
      };
    })
  );

  if (query.format === 'csv') {
    const csv = convertToCsv(perCompany, [
      { header: 'Company Name', key: 'companyName' },
      { header: 'GSTIN', key: 'gstNumber' },
      { header: 'Leads', key: 'leadsCount' },
      { header: 'Converted Leads', key: 'convertedLeadsCount' },
      { header: 'Conversion %', key: 'conversionRate' },
      { header: 'Quotations', key: 'quotationsCount' },
      { header: 'Quotations Value', key: 'quotationsValue' },
      { header: 'Orders', key: 'ordersCount' },
      { header: 'Orders Revenue', key: 'ordersValue' },
      { header: 'Total GST', key: 'totalGst' }
    ]);
    return { csv, companies: perCompany };
  }

  return { companies: perCompany };
};
