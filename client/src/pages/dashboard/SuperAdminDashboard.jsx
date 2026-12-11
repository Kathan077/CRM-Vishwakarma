import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BellRing,
  Building2,
  ClipboardCheck,
  FileText,
  IndianRupee,
  RefreshCw,
  TrendingUp,
  Users
} from 'lucide-react';
import Card from '../../components/common/Card.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import Loader from '../../components/common/Loader.jsx';
import StatCard from '../../components/common/StatCard.jsx';
import DashboardCommandBar from '../../components/dashboard/DashboardCommandBar.jsx';
import {
  CompanyComparisonChart,
  ConversionFunnelChart,
  FollowUpExecutionChart,
  RevenueAndQuotesChart
} from '../../components/dashboard/DashboardCharts.jsx';
import DashboardModuleModal from '../../components/dashboard/DashboardModuleModal.jsx';
import {
  ContactsSection,
  CustomersSection,
  FollowUpsSection,
  LeadsSection,
  OrdersSection,
  QuotationsSection
} from '../../components/dashboard/DashboardSections.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import { useCompany } from '../../hooks/useCompany.js';
import { useToast } from '../../hooks/useToast.js';
import { dashboardService } from '../../services/dashboardService.js';
import { quotationService } from '../../services/quotationService.js';
import { formatINR, formatNumber } from '../../utils/formatters.js';
import '../../components/dashboard/DashboardCommand.css';
import './SuperAdminDashboard.css';

export default function SuperAdminDashboard() {
  const { switchCompany } = useCompany();
  const toast = useToast();

  const [range, setRange] = useState('30d');
  const [focusCompanyId, setFocusCompanyId] = useState('ALL');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [approvingQuoteId, setApprovingQuoteId] = useState('');
  const [modalRoute, setModalRoute] = useState(null); // { route, companyId }

  const loadDashboard = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const result = await dashboardService.getSuperAdminDashboard({ range });
        setData(result);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load Super Admin dashboard');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [range]
  );

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const filterByFocusCompany = useCallback(
    (rows = []) => {
      if (focusCompanyId === 'ALL') return rows;
      return rows.filter((r) => String(r.companyId) === String(focusCompanyId));
    },
    [focusCompanyId]
  );

  const scopedContacts = useMemo(
    () => filterByFocusCompany(data?.recentContacts || []),
    [data?.recentContacts, filterByFocusCompany]
  );
  const scopedLeads = useMemo(
    () => filterByFocusCompany(data?.recentLeads || []),
    [data?.recentLeads, filterByFocusCompany]
  );
  const scopedFollowUps = useMemo(
    () => filterByFocusCompany(data?.actionFollowUps || []),
    [data?.actionFollowUps, filterByFocusCompany]
  );
  const scopedCustomers = useMemo(
    () => filterByFocusCompany(data?.recentCustomers || []),
    [data?.recentCustomers, filterByFocusCompany]
  );
  const scopedQuotations = useMemo(
    () => filterByFocusCompany(data?.recentQuotations || []),
    [data?.recentQuotations, filterByFocusCompany]
  );
  const scopedOrders = useMemo(
    () => filterByFocusCompany(data?.recentOrders || []),
    [data?.recentOrders, filterByFocusCompany]
  );

  const openModuleRoute = useCallback(
    (route, rowCompanyId = '') => {
      setModalRoute({
        route,
        companyId: rowCompanyId || (focusCompanyId !== 'ALL' ? focusCompanyId : '')
      });
    },
    [focusCompanyId]
  );

  const handleApproveQuotation = async (quotation) => {
    setApprovingQuoteId(quotation._id);
    try {
      await quotationService.approveQuotation(quotation._id, quotation.companyId);
      toast.success(`Quotation ${quotation.quotationNumber} approved`, 'Approved');
      loadDashboard({ silent: true });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to approve quotation');
    } finally {
      setApprovingQuoteId('');
    }
  };

  if (loading && !data) return <Loader label="Loading consolidated business command center..." />;

  if (error && !data) {
    return (
      <Card>
        <EmptyState
          icon={Building2}
          title="Could not load dashboard"
          description={error}
          action={
            <button type="button" className="dash-refresh-btn" onClick={() => loadDashboard()}>
              <RefreshCw size={15} />
              <span>Retry</span>
            </button>
          }
        />
      </Card>
    );
  }

  const companies = data?.companies || [];
  const selectedCompany =
    focusCompanyId !== 'ALL'
      ? companies.find((c) => String(c.companyId) === String(focusCompanyId)) || null
      : null;

  const totals = data?.totals || {};
  const activeStats = selectedCompany || totals;

  const activePerformanceSeries =
    selectedCompany?.performanceSeries || data?.performanceSeries || [];
  const activeFollowUpSeries =
    selectedCompany?.followUpSeries || data?.followUpSeries || [];
  const activeFunnel = selectedCompany?.funnel || data?.funnel || [];

  const activeFollowUpSummary = selectedCompany?.followUpSummary || {
    completed: totals.followUpsCompleted || 0,
    pending: Math.max(0, (totals.followUpsDue || 0) - (totals.followUpsOverdue || 0)),
    overdue: totals.followUpsOverdue || 0,
    completionRate:
      (totals.followUpsCompleted || 0) + (totals.followUpsDue || 0) > 0
        ? Math.round(
            ((totals.followUpsCompleted || 0) /
              ((totals.followUpsCompleted || 0) + (totals.followUpsDue || 0))) *
              100
          )
        : 0
  };

  return (
    <div className="section-stack">
      <PageHeader
        title="Executive Group Command Center"
        subtitle={`Monitoring ${data?.totalCompanies || 0} active companies & ${
          data?.totalUsers || 0
        } user accounts • Filter by company and operate full module popups directly`}
      />

      <DashboardCommandBar
        label="Company Scope"
        leftContent={
          <div className="sa-filter-strip" role="tablist" aria-label="Filter dashboard by company">
            <button
              type="button"
              className={`sa-filter-chip ${focusCompanyId === 'ALL' ? 'is-active' : ''}`}
              onClick={() => setFocusCompanyId('ALL')}
            >
              <Building2 size={14} />
              <span>All Companies</span>
              <span className="sa-chip-badge">{companies.length}</span>
            </button>
            {companies.map((c) => {
              const active = String(focusCompanyId) === String(c.companyId);
              return (
                <button
                  key={c.companyId}
                  type="button"
                  className={`sa-filter-chip ${active ? 'is-active' : ''}`}
                  onClick={() => setFocusCompanyId(active ? 'ALL' : c.companyId)}
                >
                  <span>{c.companyName}</span>
                  <span className="sa-chip-badge">{c.codePrefix}</span>
                </button>
              );
            })}
          </div>
        }
        range={range}
        onRangeChange={setRange}
        onRefresh={() => loadDashboard({ silent: true })}
        refreshing={refreshing}
      />

      {/* KPI Bento */}
      <section className="dash-kpi-grid">
        <StatCard
          label={selectedCompany ? `${selectedCompany.codePrefix} Revenue` : 'Total Group Revenue'}
          value={formatINR(activeStats.totalRevenue)}
          hint={`${formatNumber(activeStats.ordersConfirmed)} confirmed orders`}
          icon={IndianRupee}
          tone="green"
        />
        <StatCard
          label="Quotations Provided"
          value={formatINR(activeStats.quotationsValue)}
          hint={`${formatNumber(activeStats.quotationsGenerated)} GST quotations`}
          icon={FileText}
          tone="purple"
        />
        <StatCard
          label="Follow-Ups Due"
          value={formatNumber(activeStats.followUpsDue)}
          hint={`${formatNumber(activeStats.followUpsOverdue)} overdue • ${formatNumber(
            activeStats.followUpsCompleted
          )} done`}
          icon={BellRing}
          tone={activeStats.followUpsOverdue > 0 ? 'rose' : 'amber'}
        />
        <StatCard
          label="Conversion Rate"
          value={`${activeStats.conversionRate || 0}%`}
          hint={`${formatNumber(activeStats.convertedLeads)} won of ${formatNumber(
            activeStats.totalLeads
          )} leads`}
          icon={TrendingUp}
          tone="blue"
        />
        <StatCard
          label="Contacts & Customers"
          value={`${formatNumber(activeStats.totalContacts)} / ${formatNumber(
            activeStats.totalCustomers
          )}`}
          hint={`${formatNumber(activeStats.unconvertedContacts)} unconverted contacts`}
          icon={Users}
          tone="cyan"
        />
        <StatCard
          label="Orders Fulfilled"
          value={formatNumber(activeStats.ordersConfirmed)}
          hint={selectedCompany ? selectedCompany.companyName : 'Across all companies'}
          icon={ClipboardCheck}
          tone="navy"
        />
      </section>

      {/* Dedicated Individual Module Sections (Top for Quick Operations) */}
      <div className="dash-sections-header">
        <div>
          <h2>
            {selectedCompany
              ? `${selectedCompany.companyName} — Individual CRM Sections`
              : 'All Companies — Individual CRM Sections'}
          </h2>
          <p>
            Open any module&apos;s complete form, 360° profile, PDF quotation or order detail inside a popup
          </p>
        </div>
      </div>

      <section className="dash-bento-12">
        <div className="dash-col-6">
          <FollowUpsSection
            items={scopedFollowUps}
            dueCount={activeStats.followUpsDue || 0}
            overdueCount={activeStats.followUpsOverdue || 0}
            showCompanyBadge={focusCompanyId === 'ALL'}
            onOpenRoute={openModuleRoute}
          />
        </div>

        <div className="dash-col-6">
          <LeadsSection
            items={scopedLeads}
            totalCount={activeStats.totalLeads || 0}
            conversionRate={activeStats.conversionRate || 0}
            showCompanyBadge={focusCompanyId === 'ALL'}
            onOpenRoute={openModuleRoute}
          />
        </div>

        <div className="dash-col-6">
          <ContactsSection
            items={scopedContacts}
            totalCount={activeStats.totalContacts || 0}
            unconvertedCount={activeStats.unconvertedContacts || 0}
            showCompanyBadge={focusCompanyId === 'ALL'}
            onOpenRoute={openModuleRoute}
          />
        </div>

        <div className="dash-col-6">
          <CustomersSection
            items={scopedCustomers}
            totalCount={activeStats.totalCustomers || 0}
            showCompanyBadge={focusCompanyId === 'ALL'}
            onOpenRoute={openModuleRoute}
          />
        </div>

        <div className="dash-col-6">
          <QuotationsSection
            items={scopedQuotations}
            totalCount={activeStats.quotationsGenerated || 0}
            totalValue={activeStats.quotationsValue || 0}
            showCompanyBadge={focusCompanyId === 'ALL'}
            onOpenRoute={openModuleRoute}
            onApproveQuotation={handleApproveQuotation}
            approvingId={approvingQuoteId}
          />
        </div>

        <div className="dash-col-6">
          <OrdersSection
            items={scopedOrders}
            totalCount={activeStats.ordersConfirmed || 0}
            totalRevenue={activeStats.totalRevenue || 0}
            showCompanyBadge={focusCompanyId === 'ALL'}
            onOpenRoute={openModuleRoute}
          />
        </div>
      </section>

      {/* Per-Company Executive Cards */}
      <section className="sa-company-cards">
        {companies.map((comp) => {
          const isHighlighted = String(focusCompanyId) === String(comp.companyId);
          return (
            <article
              key={comp.companyId}
              className={`sa-company-card ${isHighlighted ? 'is-highlighted' : ''}`}
            >
              <div className="sa-company-card-head">
                <div>
                  <span className="sa-company-prefix">{comp.codePrefix}</span>
                  <h3 className="sa-company-name">{comp.companyName}</h3>
                  <p className="sa-company-gst">GSTIN: {comp.gstNumber}</p>
                </div>
                <button
                  type="button"
                  className="sa-open-dash-btn"
                  onClick={() => switchCompany(comp.companyId)}
                >
                  <span>Full Workspace</span>
                  <ArrowUpRight size={15} />
                </button>
              </div>

              <div className="sa-company-metrics">
                <div className="sa-metric-item">
                  <span>Leads</span>
                  <strong>{formatNumber(comp.totalLeads)}</strong>
                </div>
                <div className="sa-metric-item">
                  <span>Quotes Value</span>
                  <strong>{formatINR(comp.quotationsValue)}</strong>
                </div>
                <div className="sa-metric-item">
                  <span>Orders</span>
                  <strong>{formatNumber(comp.ordersConfirmed)}</strong>
                </div>
                <div className="sa-metric-item">
                  <span>Follow-Ups Due</span>
                  <strong>{formatNumber(comp.followUpsDue)}</strong>
                </div>
                <div className="sa-metric-item">
                  <span>Conversion</span>
                  <strong>{comp.conversionRate}%</strong>
                </div>
                <div className="sa-metric-item">
                  <span>Revenue</span>
                  <strong>{formatINR(comp.totalRevenue)}</strong>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Detailed Comparison Matrix */}
      <Card
        title="Company-Wise Detailed Comparison"
        subtitle="Strict per-company database isolation with real-time consolidated metrics"
        noPadding
      >
        <div className="crm-table-wrap">
          <table className="crm-table">
            <thead>
              <tr>
                <th>Company</th>
                <th>GSTIN</th>
                <th className="text-right">Contacts</th>
                <th className="text-right">Leads</th>
                <th className="text-right">Customers</th>
                <th className="text-right">Quotations</th>
                <th className="text-right">Orders</th>
                <th className="text-right">Due Follow-ups</th>
                <th className="text-right">Revenue</th>
              </tr>
            </thead>
            <tbody>
              {companies.map((c) => (
                <tr key={c.companyId}>
                  <td>
                    <button
                      type="button"
                      className="sa-table-link"
                      onClick={() => switchCompany(c.companyId)}
                    >
                      {c.companyName}
                    </button>
                  </td>
                  <td className="mono-cell">{c.gstNumber}</td>
                  <td className="text-right mono-cell">{formatNumber(c.totalContacts)}</td>
                  <td className="text-right mono-cell">{formatNumber(c.totalLeads)}</td>
                  <td className="text-right mono-cell">{formatNumber(c.totalCustomers)}</td>
                  <td className="text-right mono-cell">{formatNumber(c.quotationsGenerated)}</td>
                  <td className="text-right mono-cell">{formatNumber(c.ordersConfirmed)}</td>
                  <td className="text-right mono-cell">{formatNumber(c.followUpsDue)}</td>
                  <td className="text-right mono-cell">{formatINR(c.totalRevenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Analytics & Graphs Section at Bottom */}
      <div className="dash-sections-header">
        <div>
          <h2>Analytics & Performance Graphs</h2>
          <p>
            Company-wise & group Quotations vs Confirmed Sales, Follow-Up Execution, and Funnel
          </p>
        </div>
      </div>

      <section className="dash-bento-12">
        <div className="dash-col-8">
          <Card
            title={
              selectedCompany
                ? `${selectedCompany.companyName} — Quotations vs Sales`
                : 'Group Quotations Provided vs Confirmed Sales'
            }
            subtitle={`Interactive ${range.toUpperCase()} trend across quotes & confirmed revenue`}
          >
            <RevenueAndQuotesChart
              series={activePerformanceSeries}
              totalQuotedValue={activeStats.quotationsValue}
              totalSalesRevenue={activeStats.totalRevenue}
              totalQuotesCount={activeStats.quotationsGenerated}
              totalOrdersCount={activeStats.ordersConfirmed}
            />
          </Card>
        </div>

        <div className="dash-col-4">
          <Card
            title={
              selectedCompany
                ? `${selectedCompany.codePrefix} Follow-Up Discipline`
                : 'Group Follow-Up Execution'
            }
            subtitle="Completed vs pending & overdue reminders"
          >
            <FollowUpExecutionChart
              series={activeFollowUpSeries}
              summary={activeFollowUpSummary}
            />
          </Card>
        </div>
      </section>

      <section className="dash-bento-12">
        <div className="dash-col-7">
          <Card
            title="Company-Wise Quotations vs Sales Comparison"
            subtitle="Click any bar or company pill to isolate charts & sections"
          >
            <CompanyComparisonChart
              companies={companies}
              selectedCompanyId={focusCompanyId}
              onSelectCompany={setFocusCompanyId}
            />
          </Card>
        </div>

        <div className="dash-col-5">
          <Card
            title={
              selectedCompany
                ? `${selectedCompany.codePrefix} Conversion Funnel`
                : 'Group Sales Funnel'
            }
            subtitle="Contacts to Leads to Quotations to Confirmed Orders"
          >
            <ConversionFunnelChart funnel={activeFunnel} />
          </Card>
        </div>
      </section>

      {/* Full Module Form / Detail Popup */}
      {modalRoute && (
        <DashboardModuleModal
          initialRoute={modalRoute.route}
          companyId={modalRoute.companyId}
          onClose={() => setModalRoute(null)}
          onSaved={() => loadDashboard({ silent: true })}
        />
      )}
    </div>
  );
}
