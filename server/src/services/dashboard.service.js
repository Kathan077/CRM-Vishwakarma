import { LEAD_STATUSES } from '../config/constants.js';
import { getMasterModels } from '../config/masterDb.js';
import { getTenantModels, resolveCompanyDbName } from '../config/tenantDbManager.js';
import { getTodayRange } from '../utils/dateHelper.js';
import { getUsersMapByIds } from './user.service.js';
import { buildAssigneeScopeOr } from './leadAssignment.service.js';

const IST_OFFSET_MS = 330 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const VALID_RANGES = new Set(['7d', '30d', '90d', '6m']);

const normalizeRange = (rangeParam) =>
  VALID_RANGES.has(String(rangeParam || '').toLowerCase())
    ? String(rangeParam).toLowerCase()
    : '30d';

const toIstDate = (input = new Date()) => new Date(new Date(input).getTime() + IST_OFFSET_MS);

const formatShortDay = (utcDate) =>
  new Date(utcDate).toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short'
  });

const formatShortMonth = (utcDate) =>
  new Date(utcDate).toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    month: 'short',
    year: '2-digit'
  });

const startOfIstDayUtc = (year, monthIndex, day) =>
  new Date(Date.UTC(year, monthIndex, day, 0, 0, 0, 0) - IST_OFFSET_MS);

const buildTimeBuckets = (rangeKey) => {
  const nowIst = toIstDate(new Date());
  const y = nowIst.getUTCFullYear();
  const m = nowIst.getUTCMonth();
  const d = nowIst.getUTCDate();
  const todayStartUtc = startOfIstDayUtc(y, m, d);
  const endUtc = new Date(todayStartUtc.getTime() + DAY_MS - 1);

  if (rangeKey === '6m') {
    const buckets = [];
    for (let i = 5; i >= 0; i -= 1) {
      const target = new Date(Date.UTC(y, m - i, 1));
      const bYear = target.getUTCFullYear();
      const bMonth = target.getUTCMonth();
      const start = startOfIstDayUtc(bYear, bMonth, 1);
      const nextStart = startOfIstDayUtc(bYear, bMonth + 1, 1);
      const end = new Date(nextStart.getTime() - 1);
      buckets.push({
        key: `${bYear}-${String(bMonth + 1).padStart(2, '0')}`,
        label: formatShortMonth(start),
        start,
        end
      });
    }
    return { range: rangeKey, startDate: buckets[0].start, endDate: endUtc, buckets };
  }

  const totalDays = rangeKey === '7d' ? 7 : rangeKey === '90d' ? 90 : 30;
  const bucketSpan = rangeKey === '7d' ? 1 : rangeKey === '90d' ? 15 : 5;
  const bucketCount = Math.ceil(totalDays / bucketSpan);
  const periodStartUtc = new Date(todayStartUtc.getTime() - (totalDays - 1) * DAY_MS);

  const buckets = [];
  for (let i = 0; i < bucketCount; i += 1) {
    const bStart = new Date(periodStartUtc.getTime() + i * bucketSpan * DAY_MS);
    const rawEnd = new Date(bStart.getTime() + bucketSpan * DAY_MS - 1);
    const bEnd = rawEnd > endUtc ? endUtc : rawEnd;
    buckets.push({
      key: `b-${i}`,
      label: formatShortDay(bStart),
      start: bStart,
      end: bEnd
    });
  }

  return { range: rangeKey, startDate: periodStartUtc, endDate: endUtc, buckets };
};

const assignBucketIndex = (dateValue, buckets) => {
  if (!dateValue) return -1;
  const ts = new Date(dateValue).getTime();
  for (let i = 0; i < buckets.length; i += 1) {
    if (ts >= buckets[i].start.getTime() && ts <= buckets[i].end.getTime()) {
      return i;
    }
  }
  return -1;
};

const computeSeriesAndFollowUpStats = ({
  rangeConfig,
  quotations = [],
  orders = [],
  followUps = [],
  now = new Date()
}) => {
  const { buckets } = rangeConfig;
  const performanceSeries = buckets.map((b) => ({
    key: b.key,
    label: b.label,
    quotationsCount: 0,
    quotedValue: 0,
    approvedQuotesCount: 0,
    ordersCount: 0,
    salesRevenue: 0
  }));

  const followUpSeries = buckets.map((b) => ({
    key: b.key,
    label: b.label,
    completed: 0,
    pending: 0,
    overdue: 0
  }));

  for (const q of quotations) {
    const idx = assignBucketIndex(q.quotationDate || q.createdAt, buckets);
    if (idx === -1) continue;
    performanceSeries[idx].quotationsCount += 1;
    performanceSeries[idx].quotedValue += Number(q.grandTotal || 0);
    if (q.status === 'APPROVED' || q.status === 'ACCEPTED' || q.status === 'SENT') {
      performanceSeries[idx].approvedQuotesCount += 1;
    }
  }

  for (const o of orders) {
    if (o.orderStatus === 'CANCELLED') continue;
    const idx = assignBucketIndex(o.createdAt, buckets);
    if (idx === -1) continue;
    performanceSeries[idx].ordersCount += 1;
    performanceSeries[idx].salesRevenue += Number(o.grandTotal || 0);
  }

  let completedInRange = 0;
  let pendingInRange = 0;
  let overdueInRange = 0;

  for (const f of followUps) {
    const idx = assignBucketIndex(f.scheduledAt || f.createdAt, buckets);
    const isOverdue = f.status === 'PENDING' && new Date(f.scheduledAt) < now;
    if (f.status === 'COMPLETED') completedInRange += 1;
    else if (isOverdue) overdueInRange += 1;
    else if (f.status === 'PENDING') pendingInRange += 1;

    if (idx === -1) continue;
    if (f.status === 'COMPLETED') followUpSeries[idx].completed += 1;
    else if (isOverdue) followUpSeries[idx].overdue += 1;
    else if (f.status === 'PENDING') followUpSeries[idx].pending += 1;
  }

  const totalActioned = completedInRange + pendingInRange + overdueInRange;
  const followUpCompletionRate =
    totalActioned > 0 ? Math.round((completedInRange / totalActioned) * 100) : 0;

  return {
    performanceSeries,
    followUpSeries,
    followUpSummary: {
      completed: completedInRange,
      pending: pendingInRange,
      overdue: overdueInRange,
      completionRate: followUpCompletionRate
    }
  };
};

const computeFunnel = ({
  totalContacts = 0,
  totalLeads = 0,
  quotationsGenerated = 0,
  ordersConfirmed = 0
}) => [
  { key: 'contacts', label: 'Contacts', count: totalContacts },
  { key: 'leads', label: 'Leads', count: totalLeads },
  { key: 'quotations', label: 'Quotations', count: quotationsGenerated },
  { key: 'orders', label: 'Orders Won', count: ordersConfirmed }
];

const tagCompanyContext = (row, company) => ({
  ...row,
  companyId: String(company._id),
  companyName: company.name,
  codePrefix: company.codePrefix
});

/**
 * Fetches live preview lists for all individual CRM module sections.
 */
const fetchCompanySectionFeeds = async (
  tenantModels,
  company,
  { actorId = null, limit = 10, includeFollowUpAllStatuses = true } = {}
) => {
  const { Contact, Lead, FollowUp, Customer, Quotation, Order } = tenantModels;
  const now = new Date();

  const contactFilter = { status: { $ne: 'ARCHIVED' } };
  const leadFilter = {};
  const customerFilter = { isActive: true };
  const quoteFilter = {};
  const orderFilter = {};
  const followUpFilter = includeFollowUpAllStatuses ? {} : { status: 'PENDING' };

  if (actorId) {
    contactFilter.$or = [...buildAssigneeScopeOr(actorId), { createdBy: actorId }];
    leadFilter.$or = buildAssigneeScopeOr(actorId);
    customerFilter.assignedTo = actorId;
    quoteFilter.createdBy = actorId;
    orderFilter.assignedTo = actorId;
    followUpFilter.$or = buildAssigneeScopeOr(actorId);
  }

  const [contactsRaw, leadsRaw, followUpsRaw, customersRaw, quotationsRaw, ordersRaw] =
    await Promise.all([
      Contact
        ? Contact.find(contactFilter)
            .select(
              'companyName contactPerson mobileNumber email city state source status labelIds assignedTo convertedLeadId notes createdAt'
            )
            .populate('labelIds', 'name color')
            .sort({ createdAt: -1 })
            .limit(limit)
            .lean()
        : Promise.resolve([]),
      Lead.find(leadFilter)
        .select(
          'leadNumber customerOrCompanyName contactPerson mobileNumber email city state source status assignedTo remarks createdAt'
        )
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean(),
      FollowUp.find(followUpFilter)
        .populate(
          'leadId',
          'leadNumber customerOrCompanyName contactPerson mobileNumber status city state'
        )
        .populate('customerId', 'customerName contactPerson mobileNumber')
        .sort({ status: -1, scheduledAt: 1 })
        .limit(limit + 4)
        .lean(),
      Customer.find(customerFilter)
        .select(
          'customerName contactPerson mobileNumber email gstNumber city state assignedTo createdAt'
        )
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean(),
      Quotation.find(quoteFilter)
        .select(
          'quotationNumber customRefNo revisionNumber quotationDate customerSnapshot grandTotal status createdAt items'
        )
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean(),
      Order.find(orderFilter)
        .populate('customerId', 'customerName contactPerson mobileNumber city state')
        .select('orderNumber customerId quotationId grandTotal subtotal totalGst orderStatus expectedDeliveryDate deliveryAddress assignedTo createdAt items')
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean()
    ]);

  const empIds = [
    ...contactsRaw.map((c) => c.assignedTo),
    ...leadsRaw.map((l) => l.assignedTo),
    ...followUpsRaw.map((f) => f.assignedTo),
    ...customersRaw.map((cu) => cu.assignedTo),
    ...ordersRaw.map((o) => o.assignedTo)
  ].filter(Boolean);

  const userMap = await getUsersMapByIds(empIds);

  const hydrate = (list) =>
    list.map((item) =>
      tagCompanyContext(
        {
          ...item,
          assignedToUser: item.assignedTo ? userMap.get(String(item.assignedTo)) || null : null
        },
        company
      )
    );

  // Put pending/overdue follow-ups first sorted by earliest scheduledAt
  const sortedFollowUps = [...followUpsRaw].sort((a, b) => {
    if (a.status === 'PENDING' && b.status !== 'PENDING') return -1;
    if (a.status !== 'PENDING' && b.status === 'PENDING') return 1;
    if (a.status === 'PENDING') {
      return new Date(a.scheduledAt) - new Date(b.scheduledAt);
    }
    return new Date(b.scheduledAt) - new Date(a.scheduledAt);
  });

  const actionFollowUps = hydrate(sortedFollowUps.slice(0, limit)).map((fu) => ({
    ...fu,
    isOverdue: fu.status === 'PENDING' && new Date(fu.scheduledAt) < now
  }));

  const recentQuotations = quotationsRaw.map((q) =>
    tagCompanyContext(
      {
        ...q,
        itemsCount: Array.isArray(q.items) ? q.items.length : 0,
        items: undefined
      },
      company
    )
  );

  const recentOrders = hydrate(ordersRaw).map((o) => ({
    ...o,
    itemsCount: Array.isArray(o.items) ? o.items.length : 0,
    items: undefined
  }));

  return {
    recentContacts: hydrate(contactsRaw),
    recentLeads: hydrate(leadsRaw),
    actionFollowUps,
    recentCustomers: hydrate(customersRaw),
    recentQuotations,
    recentOrders
  };
};

const getCompanyAnalytics = async (company, rangeConfig) => {
  const tenantModels = getTenantModels(resolveCompanyDbName(company));
  const { Lead, Customer, Quotation, Order, FollowUp, Contact } = tenantModels;
  const now = new Date();
  const { start, end } = getTodayRange();

  const [
    totalContacts,
    unconvertedContacts,
    totalLeads,
    newEnquiries,
    assignedLeads,
    convertedLeads,
    lostLeads,
    totalCustomers,
    quotationsGenerated,
    ordersConfirmed,
    followUpsDue,
    followUpsOverdue,
    followUpsCompleted,
    orderRevenueAgg,
    quoteValueAgg,
    pendingApprovalQuotesCount,
    rangeQuotations,
    rangeOrders,
    rangeFollowUps,
    pipelineAgg
  ] = await Promise.all([
    Contact ? Contact.countDocuments({ status: { $ne: 'ARCHIVED' } }) : Promise.resolve(0),
    Contact
      ? Contact.countDocuments({ status: { $in: ['NEW', 'QUALIFIED'] } })
      : Promise.resolve(0),
    Lead.countDocuments(),
    Lead.countDocuments({ status: 'New Enquiry' }),
    Lead.countDocuments({ assignedTo: { $ne: null } }),
    Lead.countDocuments({ status: 'Order Confirmed' }),
    Lead.countDocuments({ status: 'Lost' }),
    Customer.countDocuments({ isActive: true }),
    Quotation.countDocuments(),
    Order.countDocuments({ orderStatus: { $ne: 'CANCELLED' } }),
    FollowUp.countDocuments({ status: 'PENDING', scheduledAt: { $lte: end } }),
    FollowUp.countDocuments({ status: 'PENDING', scheduledAt: { $lt: now } }),
    FollowUp.countDocuments({ status: 'COMPLETED' }),
    Order.aggregate([
      { $match: { orderStatus: { $ne: 'CANCELLED' } } },
      { $group: { _id: null, totalRevenue: { $sum: '$grandTotal' } } }
    ]),
    Quotation.aggregate([{ $group: { _id: null, totalValue: { $sum: '$grandTotal' } } }]),
    Quotation.countDocuments({ status: { $in: ['DRAFT', 'PENDING_APPROVAL'] } }),
    Quotation.find({
      $or: [
        { quotationDate: { $gte: rangeConfig.startDate, $lte: rangeConfig.endDate } },
        { createdAt: { $gte: rangeConfig.startDate, $lte: rangeConfig.endDate } }
      ]
    })
      .select('grandTotal status quotationDate createdAt')
      .lean(),
    Order.find({
      orderStatus: { $ne: 'CANCELLED' },
      createdAt: { $gte: rangeConfig.startDate, $lte: rangeConfig.endDate }
    })
      .select('grandTotal orderStatus createdAt')
      .lean(),
    FollowUp.find({
      scheduledAt: { $gte: rangeConfig.startDate, $lte: rangeConfig.endDate }
    })
      .select('status scheduledAt completedAt createdAt')
      .lean(),
    Lead.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }])
  ]);

  const pipelineBreakdown = Object.fromEntries(LEAD_STATUSES.map((s) => [s, 0]));
  for (const row of pipelineAgg) {
    if (row._id) pipelineBreakdown[row._id] = row.count;
  }

  const totalRevenue = orderRevenueAgg[0]?.totalRevenue || 0;
  const quotationsValue = quoteValueAgg[0]?.totalValue || 0;
  const conversionRate =
    totalLeads > 0 ? Number(((convertedLeads / totalLeads) * 100).toFixed(2)) : 0;

  const { performanceSeries, followUpSeries, followUpSummary } =
    computeSeriesAndFollowUpStats({
      rangeConfig,
      quotations: rangeQuotations,
      orders: rangeOrders,
      followUps: rangeFollowUps,
      now
    });

  const followUpsTodayDue = Math.max(
    0,
    await FollowUp.countDocuments({
      status: 'PENDING',
      scheduledAt: { $gte: start, $lte: end }
    })
  );

  return {
    companyId: company._id,
    companyName: company.name,
    codePrefix: company.codePrefix,
    gstNumber: company.gstNumber,
    totalContacts,
    unconvertedContacts,
    totalLeads,
    newEnquiries,
    assignedLeads,
    convertedLeads,
    lostLeads,
    conversionRate,
    totalCustomers,
    quotationsGenerated,
    quotationsValue,
    pendingApprovalQuotesCount,
    ordersConfirmed,
    followUpsDue,
    followUpsTodayDue,
    followUpsOverdue,
    followUpsCompleted,
    followUpCompletionRate: followUpSummary.completionRate,
    totalRevenue,
    pipelineBreakdown,
    performanceSeries,
    followUpSeries,
    followUpSummary,
    funnel: computeFunnel({
      totalContacts,
      totalLeads,
      quotationsGenerated,
      ordersConfirmed
    })
  };
};

export const getSuperAdminDashboard = async (query = {}) => {
  const rangeConfig = buildTimeBuckets(normalizeRange(query.range));
  const { Company, User } = getMasterModels();
  const companies = await Company.find({ isActive: true }).sort({ createdAt: 1 }).lean();
  const totalUsers = await User.countDocuments({ isActive: true });

  // Deduplicate shared data pools (e.g. Plast Proprietor & Plast Partner sharing dataDbName)
  const analyticsByDb = new Map();
  const feedsByDb = new Map();
  const uniqueDbs = [];
  for (const comp of companies) {
    const dbKey = resolveCompanyDbName(comp);
    if (!analyticsByDb.has(dbKey)) {
      uniqueDbs.push({ dbKey, comp });
      analyticsByDb.set(dbKey, null);
      feedsByDb.set(dbKey, null);
    }
  }

  await Promise.all(
    uniqueDbs.map(async ({ dbKey, comp }) => {
      const [analytics, feed] = await Promise.all([
        getCompanyAnalytics(comp, rangeConfig),
        fetchCompanySectionFeeds(getTenantModels(dbKey), comp, { limit: 6 })
      ]);
      analyticsByDb.set(dbKey, analytics);
      feedsByDb.set(dbKey, feed);
    })
  );

  const companyBreakdown = companies.map((comp) => {
    const base = analyticsByDb.get(resolveCompanyDbName(comp));
    return {
      ...base,
      company: {
        _id: comp._id,
        name: comp.name,
        codePrefix: comp.codePrefix,
        gstNumber: comp.gstNumber,
        logoPath: comp.logoPath,
        sharedGroup: comp.sharedGroup || ''
      }
    };
  });

  const uniqueBreakdowns = uniqueDbs.map(({ dbKey }) => analyticsByDb.get(dbKey));
  const companyFeeds = uniqueDbs.map(({ dbKey }) => feedsByDb.get(dbKey));

  const totals = uniqueBreakdowns.reduce(
    (acc, c) => ({
      totalContacts: acc.totalContacts + c.totalContacts,
      unconvertedContacts: acc.unconvertedContacts + c.unconvertedContacts,
      totalLeads: acc.totalLeads + c.totalLeads,
      convertedLeads: acc.convertedLeads + c.convertedLeads,
      lostLeads: acc.lostLeads + c.lostLeads,
      totalCustomers: acc.totalCustomers + c.totalCustomers,
      quotationsGenerated: acc.quotationsGenerated + c.quotationsGenerated,
      quotationsValue: acc.quotationsValue + c.quotationsValue,
      ordersConfirmed: acc.ordersConfirmed + c.ordersConfirmed,
      followUpsDue: acc.followUpsDue + c.followUpsDue,
      followUpsOverdue: acc.followUpsOverdue + c.followUpsOverdue,
      followUpsCompleted: acc.followUpsCompleted + c.followUpsCompleted,
      totalRevenue: acc.totalRevenue + c.totalRevenue
    }),
    {
      totalContacts: 0,
      unconvertedContacts: 0,
      totalLeads: 0,
      convertedLeads: 0,
      lostLeads: 0,
      totalCustomers: 0,
      quotationsGenerated: 0,
      quotationsValue: 0,
      ordersConfirmed: 0,
      followUpsDue: 0,
      followUpsOverdue: 0,
      followUpsCompleted: 0,
      totalRevenue: 0
    }
  );

  totals.conversionRate =
    totals.totalLeads > 0
      ? Number(((totals.convertedLeads / totals.totalLeads) * 100).toFixed(2))
      : 0;

  const combinedPipeline = Object.fromEntries(LEAD_STATUSES.map((s) => [s, 0]));
  for (const comp of uniqueBreakdowns) {
    for (const s of LEAD_STATUSES) {
      combinedPipeline[s] += comp.pipelineBreakdown?.[s] || 0;
    }
  }

  const combinedPerformanceSeries = rangeConfig.buckets.map((b, idx) =>
    uniqueBreakdowns.reduce(
      (sum, comp) => {
        const pt = comp.performanceSeries[idx] || {};
        return {
          key: b.key,
          label: b.label,
          quotationsCount: sum.quotationsCount + (pt.quotationsCount || 0),
          quotedValue: sum.quotedValue + (pt.quotedValue || 0),
          approvedQuotesCount: sum.approvedQuotesCount + (pt.approvedQuotesCount || 0),
          ordersCount: sum.ordersCount + (pt.ordersCount || 0),
          salesRevenue: sum.salesRevenue + (pt.salesRevenue || 0)
        };
      },
      {
        key: b.key,
        label: b.label,
        quotationsCount: 0,
        quotedValue: 0,
        approvedQuotesCount: 0,
        ordersCount: 0,
        salesRevenue: 0
      }
    )
  );

  const combinedFollowUpSeries = rangeConfig.buckets.map((b, idx) =>
    uniqueBreakdowns.reduce(
      (sum, comp) => {
        const pt = comp.followUpSeries[idx] || {};
        return {
          key: b.key,
          label: b.label,
          completed: sum.completed + (pt.completed || 0),
          pending: sum.pending + (pt.pending || 0),
          overdue: sum.overdue + (pt.overdue || 0)
        };
      },
      { key: b.key, label: b.label, completed: 0, pending: 0, overdue: 0 }
    )
  );

  const mergeByDateDesc = (getter, cap = 15) =>
    companyFeeds
      .flatMap((feed) => getter(feed) || [])
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, cap);

  const combinedActionFollowUps = companyFeeds
    .flatMap((feed) => feed.actionFollowUps || [])
    .sort((a, b) => {
      if (a.status === 'PENDING' && b.status !== 'PENDING') return -1;
      if (a.status !== 'PENDING' && b.status === 'PENDING') return 1;
      if (a.status === 'PENDING') {
        return new Date(a.scheduledAt) - new Date(b.scheduledAt);
      }
      return new Date(b.scheduledAt) - new Date(a.scheduledAt);
    })
    .slice(0, 15);

  const combinedFunnel = computeFunnel({
    totalContacts: totals.totalContacts,
    totalLeads: totals.totalLeads,
    quotationsGenerated: totals.quotationsGenerated,
    ordersConfirmed: totals.ordersConfirmed
  });

  return {
    range: rangeConfig.range,
    totalCompanies: companies.length,
    totalUsers,
    totals,
    companies: companyBreakdown,
    pipelineBreakdown: combinedPipeline,
    performanceSeries: combinedPerformanceSeries,
    followUpSeries: combinedFollowUpSeries,
    funnel: combinedFunnel,
    recentContacts: mergeByDateDesc((f) => f.recentContacts, 18),
    recentLeads: mergeByDateDesc((f) => f.recentLeads, 18),
    actionFollowUps: combinedActionFollowUps,
    recentCustomers: mergeByDateDesc((f) => f.recentCustomers, 18),
    recentQuotations: mergeByDateDesc((f) => f.recentQuotations, 18),
    recentOrders: mergeByDateDesc((f) => f.recentOrders, 18)
  };
};

export const getCompanyDashboard = async (tenantModels, activeCompany, query = {}) => {
  const rangeConfig = buildTimeBuckets(normalizeRange(query.range));
  const { Lead, Quotation, Order, FollowUp } = tenantModels;

  const [
    summary,
    feeds,
    lostReasonsAgg,
    employeeLeadAgg,
    employeeQuoteAgg,
    employeeFollowUpAgg,
    employeeOrderAgg
  ] = await Promise.all([
    getCompanyAnalytics(activeCompany, rangeConfig),
    fetchCompanySectionFeeds(tenantModels, activeCompany, { limit: 12 }),
    Lead.aggregate([
      { $match: { status: 'Lost', lostReason: { $nin: ['', null] } } },
      { $group: { _id: '$lostReason', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 4 }
    ]),
    Lead.aggregate([
      { $match: { assignedTo: { $ne: null } } },
      {
        $group: {
          _id: '$assignedTo',
          totalLeads: { $sum: 1 },
          wonLeads: {
            $sum: { $cond: [{ $eq: ['$status', 'Order Confirmed'] }, 1, 0] }
          }
        }
      }
    ]),
    Quotation.aggregate([
      {
        $group: {
          _id: '$createdBy',
          quotationsCount: { $sum: 1 },
          quotedValue: { $sum: '$grandTotal' }
        }
      }
    ]),
    FollowUp.aggregate([
      {
        $group: {
          _id: '$assignedTo',
          completedCount: {
            $sum: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, 1, 0] }
          },
          pendingCount: {
            $sum: { $cond: [{ $eq: ['$status', 'PENDING'] }, 1, 0] }
          }
        }
      }
    ]),
    Order.aggregate([
      { $match: { assignedTo: { $ne: null }, orderStatus: { $ne: 'CANCELLED' } } },
      {
        $group: {
          _id: '$assignedTo',
          ordersCount: { $sum: 1 },
          revenue: { $sum: '$grandTotal' }
        }
      }
    ])
  ]);

  const allEmpIds = [
    ...employeeLeadAgg.map((e) => e._id),
    ...employeeQuoteAgg.map((e) => e._id),
    ...employeeFollowUpAgg.map((e) => e._id),
    ...employeeOrderAgg.map((e) => e._id)
  ].filter(Boolean);

  const userMap = await getUsersMapByIds(allEmpIds);
  const quoteByEmp = new Map(employeeQuoteAgg.map((q) => [String(q._id), q]));
  const followUpByEmp = new Map(employeeFollowUpAgg.map((f) => [String(f._id), f]));
  const orderByEmp = new Map(employeeOrderAgg.map((o) => [String(o._id), o]));
  const leadByEmp = new Map(employeeLeadAgg.map((l) => [String(l._id), l]));

  const empIdSet = new Set([
    ...employeeLeadAgg.map((e) => String(e._id)),
    ...employeeOrderAgg.map((e) => String(e._id)),
    ...employeeQuoteAgg.map((e) => String(e._id))
  ]);

  const employeePerformance = [...empIdSet]
    .map((uid) => {
      const leadRow = leadByEmp.get(uid);
      const quoteRow = quoteByEmp.get(uid);
      const fuRow = followUpByEmp.get(uid);
      const ordRow = orderByEmp.get(uid);
      const user = userMap.get(uid);
      return {
        employeeId: uid,
        employeeName: user?.name || 'Team Member',
        loginId: user?.loginId || '',
        totalLeads: leadRow?.totalLeads || 0,
        wonLeads: leadRow?.wonLeads || 0,
        quotationsCount: quoteRow?.quotationsCount || 0,
        quotedValue: quoteRow?.quotedValue || 0,
        followUpsCompleted: fuRow?.completedCount || 0,
        followUpsPending: fuRow?.pendingCount || 0,
        ordersCount: ordRow?.ordersCount || 0,
        revenue: ordRow?.revenue || 0
      };
    })
    .sort((a, b) => b.revenue - a.revenue || b.wonLeads - a.wonLeads || b.totalLeads - a.totalLeads);

  return {
    ...summary,
    range: rangeConfig.range,
    lostReasons: lostReasonsAgg.map((r) => ({ reason: r._id, count: r.count })),
    employeePerformance,
    ...feeds
  };
};

export const getEmployeeDashboard = async (tenantModels, actor, activeCompany, query = {}) => {
  const companyMeta = activeCompany || { _id: '', name: 'Company', codePrefix: '' };
  const rangeConfig = buildTimeBuckets(normalizeRange(query.range));
  const { Lead, FollowUp, Quotation, Customer, Order, Contact } = tenantModels;
  const now = new Date();
  const { end } = getTodayRange();

  const [
    totalContacts,
    assignedLeadsCount,
    assignedCustomersCount,
    quotationsCreatedCount,
    ordersWonCount,
    revenueAgg,
    quoteValueAgg,
    leadStatusAgg,
    pendingFollowUpsRaw,
    upcomingFollowUps,
    rangeQuotations,
    rangeOrders,
    rangeFollowUps,
    feeds
  ] = await Promise.all([
    Contact
      ? Contact.countDocuments({
          status: { $ne: 'ARCHIVED' },
          $or: [...buildAssigneeScopeOr(actor._id), { createdBy: actor._id }]
        })
      : Promise.resolve(0),
    Lead.countDocuments({ $or: buildAssigneeScopeOr(actor._id) }),
    Customer.countDocuments({ assignedTo: actor._id, isActive: true }),
    Quotation.countDocuments({ createdBy: actor._id }),
    Order.countDocuments({ assignedTo: actor._id, orderStatus: { $ne: 'CANCELLED' } }),
    Order.aggregate([
      { $match: { assignedTo: actor._id, orderStatus: { $ne: 'CANCELLED' } } },
      { $group: { _id: null, totalRevenue: { $sum: '$grandTotal' } } }
    ]),
    Quotation.aggregate([
      { $match: { createdBy: actor._id } },
      { $group: { _id: null, totalValue: { $sum: '$grandTotal' } } }
    ]),
    Lead.aggregate([
      { $match: { $or: buildAssigneeScopeOr(actor._id) } },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]),
    FollowUp.find({
      $or: buildAssigneeScopeOr(actor._id),
      status: 'PENDING',
      scheduledAt: { $lte: end }
    })
      .populate(
        'leadId',
        'leadNumber customerOrCompanyName contactPerson mobileNumber status city state'
      )
      .populate('customerId', 'customerName contactPerson mobileNumber')
      .sort({ scheduledAt: 1 })
      .limit(10)
      .lean(),
    FollowUp.find({
      $or: buildAssigneeScopeOr(actor._id),
      status: 'PENDING',
      scheduledAt: { $gt: end }
    })
      .populate('leadId', 'leadNumber customerOrCompanyName contactPerson mobileNumber status')
      .populate('customerId', 'customerName contactPerson mobileNumber')
      .sort({ scheduledAt: 1 })
      .limit(10)
      .lean(),
    Quotation.find({
      createdBy: actor._id,
      $or: [
        { quotationDate: { $gte: rangeConfig.startDate, $lte: rangeConfig.endDate } },
        { createdAt: { $gte: rangeConfig.startDate, $lte: rangeConfig.endDate } }
      ]
    })
      .select('grandTotal status quotationDate createdAt')
      .lean(),
    Order.find({
      assignedTo: actor._id,
      orderStatus: { $ne: 'CANCELLED' },
      createdAt: { $gte: rangeConfig.startDate, $lte: rangeConfig.endDate }
    })
      .select('grandTotal orderStatus createdAt')
      .lean(),
    FollowUp.find({
      $or: buildAssigneeScopeOr(actor._id),
      scheduledAt: { $gte: rangeConfig.startDate, $lte: rangeConfig.endDate }
    })
      .select('status scheduledAt completedAt createdAt')
      .lean(),
    fetchCompanySectionFeeds(tenantModels, companyMeta, {
      actorId: actor._id,
      limit: 10
    })
  ]);

  const leadStatusOverview = Object.fromEntries(LEAD_STATUSES.map((s) => [s, 0]));
  for (const row of leadStatusAgg) {
    if (row._id) leadStatusOverview[row._id] = row.count;
  }

  const confirmedRevenue = revenueAgg[0]?.totalRevenue || 0;
  const quotationsValue = quoteValueAgg[0]?.totalValue || 0;
  const wonLeads = leadStatusOverview['Order Confirmed'] || 0;
  const conversionRate =
    assignedLeadsCount > 0 ? Number(((wonLeads / assignedLeadsCount) * 100).toFixed(2)) : 0;

  const { performanceSeries, followUpSeries, followUpSummary } =
    computeSeriesAndFollowUpStats({
      rangeConfig,
      quotations: rangeQuotations,
      orders: rangeOrders,
      followUps: rangeFollowUps,
      now
    });

  const pendingFollowUps = pendingFollowUpsRaw.map((fu) => ({
    ...fu,
    isOverdue: new Date(fu.scheduledAt) < now
  }));

  return {
    range: rangeConfig.range,
    totalContacts,
    assignedLeadsCount,
    assignedCustomersCount,
    quotationsCreatedCount,
    quotationsValue,
    ordersWonCount,
    confirmedRevenue,
    conversionRate,
    pendingFollowUpsCount: pendingFollowUps.length,
    upcomingFollowUpsCount: upcomingFollowUps.length,
    followUpsOverdue: followUpSummary.overdue,
    followUpsCompleted: followUpSummary.completed,
    followUpCompletionRate: followUpSummary.completionRate,
    leadStatusOverview,
    pendingFollowUps,
    upcomingFollowUps,
    performanceSeries,
    followUpSeries,
    funnel: computeFunnel({
      totalContacts,
      totalLeads: assignedLeadsCount,
      quotationsGenerated: quotationsCreatedCount,
      ordersConfirmed: ordersWonCount
    }),
    ...feeds
  };
};
