import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BellRing,
  Building2,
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
import StatusBadge from '../../components/common/StatusBadge.jsx';
import DashboardCommandBar from '../../components/dashboard/DashboardCommandBar.jsx';
import {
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
import { ROLES } from '../../config/constants.js';
import { LEAD_STATUSES } from '../../config/leadStatuses.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useCompany } from '../../hooks/useCompany.js';
import { useToast } from '../../hooks/useToast.js';
import { dashboardService } from '../../services/dashboardService.js';
import { quotationService } from '../../services/quotationService.js';
import { formatINR, formatNumber, getInitials } from '../../utils/formatters.js';
import '../../components/dashboard/DashboardCommand.css';
import './CompanyDashboard.css';

export default function CompanyDashboard() {
  const { user } = useAuth();
  const { activeCompany, switchCompany } = useCompany();
  const toast = useToast();

  const [range, setRange] = useState('30d');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [pipelineTab, setPipelineTab] = useState('funnel');
  const [approvingQuoteId, setApprovingQuoteId] = useState('');
  const [modalRoute, setModalRoute] = useState(null); // { route, companyId }

  const loadDashboard = useCallback(
    async ({ silent = false } = {}) => {
      if (!activeCompany?._id) return;
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const result = await dashboardService.getCompanyDashboard(activeCompany._id, { range });
        setData(result);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load company dashboard');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeCompany?._id, range]
  );

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const openModuleRoute = useCallback(
    (route, rowCompanyId = '') => {
      setModalRoute({
        route,
        companyId: rowCompanyId || activeCompany?._id || ''
      });
    },
    [activeCompany?._id]
  );

  const handleApproveQuotation = async (quotation) => {
    setApprovingQuoteId(quotation._id);
    try {
      await quotationService.approveQuotation(quotation._id, activeCompany?._id);
      toast.success(`Quotation ${quotation.quotationNumber} approved`, 'Approved');
      loadDashboard({ silent: true });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to approve quotation');
    } finally {
      setApprovingQuoteId('');
    }
  };

  if (loading && !data) return <Loader label="Loading company command center..." />;

  if (error && !data) {
    return (
      <Card>
        <EmptyState
          icon={Building2}
          title="Could not load company dashboard"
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

  const pipeline = data?.pipelineBreakdown || {};
  const maxStageCount = Math.max(1, ...LEAD_STATUSES.map((s) => pipeline[s] || 0));
  const employees = data?.employeePerformance || [];
  const lostReasons = data?.lostReasons || [];

  return (
    <div className="section-stack">
      <PageHeader
        title={data?.companyName || activeCompany?.name || 'Company Command Center'}
        subtitle={`GSTIN: ${data?.gstNumber || activeCompany?.gstNumber || 'N/A'} • Individual module sections with full forms & Recharts analytics`}
        actions={
          user?.role === ROLES.SUPER_ADMIN ? (
            <button
              type="button"
              className="dash-refresh-btn"
              onClick={() => switchCompany('ALL')}
            >
              <ArrowLeft size={15} />
              <span>All Companies</span>
            </button>
          ) : null
        }
      />

      <DashboardCommandBar
        label={`${data?.codePrefix || 'Company'} Performance`}
        range={range}
        onRangeChange={setRange}
        onRefresh={() => loadDashboard({ silent: true })}
        refreshing={refreshing}
      />

      {/* Row 1: Executive KPI Bento */}
      <section className="dash-kpi-grid">
        <StatCard
          label="Confirmed Revenue"
          value={formatINR(data?.totalRevenue)}
          hint={`${formatNumber(data?.ordersConfirmed)} confirmed orders`}
          icon={IndianRupee}
          tone="green"
        />
        <StatCard
          label="Quotations Provided"
          value={formatINR(data?.quotationsValue)}
          hint={`${formatNumber(data?.quotationsGenerated)} quotes • ${formatNumber(
            data?.pendingApprovalQuotesCount
          )} pending approval`}
          icon={FileText}
          tone="purple"
        />
        <StatCard
          label="Follow-Ups Due"
          value={formatNumber(data?.followUpsDue)}
          hint={`${formatNumber(data?.followUpsOverdue)} overdue • ${formatNumber(
            data?.followUpsTodayDue
          )} due today`}
          icon={BellRing}
          tone={data?.followUpsOverdue > 0 ? 'rose' : 'amber'}
        />
        <StatCard
          label="Conversion Rate"
          value={`${data?.conversionRate || 0}%`}
          hint={`${formatNumber(data?.convertedLeads)} won of ${formatNumber(
            data?.totalLeads
          )} leads`}
          icon={TrendingUp}
          tone="blue"
        />
        <StatCard
          label="Contacts & Customers"
          value={`${formatNumber(data?.totalContacts)} / ${formatNumber(data?.totalCustomers)}`}
          hint={`${formatNumber(data?.unconvertedContacts)} contacts ready for Lead`}
          icon={Users}
          tone="cyan"
        />
      </section>

      {/* Row 2: Individual CRM Module Sections (Top for Quick Operations) */}
      <div className="dash-sections-header">
        <div>
          <h2>CRM Workspace Sections</h2>
          <p>Click any action inside a section to open its full module form or detail view in a popup</p>
        </div>
      </div>

      <section className="dash-bento-12">
        <div className="dash-col-6">
          <FollowUpsSection
            items={data?.actionFollowUps || []}
            dueCount={data?.followUpsDue || 0}
            overdueCount={data?.followUpsOverdue || 0}
            onOpenRoute={openModuleRoute}
          />
        </div>

        <div className="dash-col-6">
          <LeadsSection
            items={data?.recentLeads || []}
            totalCount={data?.totalLeads || 0}
            conversionRate={data?.conversionRate || 0}
            onOpenRoute={openModuleRoute}
          />
        </div>

        <div className="dash-col-6">
          <ContactsSection
            items={data?.recentContacts || []}
            totalCount={data?.totalContacts || 0}
            unconvertedCount={data?.unconvertedContacts || 0}
            onOpenRoute={openModuleRoute}
          />
        </div>

        <div className="dash-col-6">
          <CustomersSection
            items={data?.recentCustomers || []}
            totalCount={data?.totalCustomers || 0}
            onOpenRoute={openModuleRoute}
          />
        </div>

        <div className="dash-col-6">
          <QuotationsSection
            items={data?.recentQuotations || []}
            totalCount={data?.quotationsGenerated || 0}
            totalValue={data?.quotationsValue || 0}
            onOpenRoute={openModuleRoute}
            onApproveQuotation={handleApproveQuotation}
            approvingId={approvingQuoteId}
          />
        </div>

        <div className="dash-col-6">
          <OrdersSection
            items={data?.recentOrders || []}
            totalCount={data?.ordersConfirmed || 0}
            totalRevenue={data?.totalRevenue || 0}
            onOpenRoute={openModuleRoute}
          />
        </div>
      </section>

      {/* Row 3: Conversion Funnel + Team Leaderboard */}
      <section className="dash-bento-12">
        <div className="dash-col-5">
          <Card
            title={pipelineTab === 'funnel' ? 'Sales Conversion Funnel' : 'Lead Pipeline Stages'}
            subtitle={
              pipelineTab === 'funnel'
                ? 'End-to-end conversion & Win/Loss breakdown'
                : 'Distribution across all 9 sales stages'
            }
            action={
              <div className="cd-section-tabs">
                <button
                  type="button"
                  className={`cd-section-tab ${pipelineTab === 'funnel' ? 'is-active' : ''}`}
                  onClick={() => setPipelineTab('funnel')}
                >
                  Funnel
                </button>
                <button
                  type="button"
                  className={`cd-section-tab ${pipelineTab === 'stages' ? 'is-active' : ''}`}
                  onClick={() => setPipelineTab('stages')}
                >
                  9 Stages
                </button>
              </div>
            }
          >
            {pipelineTab === 'funnel' ? (
              <>
                <div className="dash-winloss-row">
                  <div className="dash-wl-box is-won">
                    <span>Deals Won</span>
                    <strong>{formatNumber(data?.convertedLeads)} Orders</strong>
                  </div>
                  <div className="dash-wl-box is-lost">
                    <span>Deals Lost</span>
                    <strong>{formatNumber(data?.lostLeads)} Leads</strong>
                  </div>
                </div>
                <ConversionFunnelChart funnel={data?.funnel || []} />
                {lostReasons.length > 0 && (
                  <div className="cd-lost-chips">
                    {lostReasons.map((lr) => (
                      <span key={lr.reason} className="cd-lost-chip">
                        {lr.reason}: {lr.count}
                      </span>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="pipeline-bars-list">
                {LEAD_STATUSES.map((status) => {
                  const count = pipeline[status] || 0;
                  const widthPercent = Math.round((count / maxStageCount) * 100);
                  return (
                    <div key={status} className="pipeline-bar-row">
                      <div className="pipeline-bar-label">
                        <StatusBadge status={status} />
                      </div>
                      <div className="pipeline-bar-track">
                        <div className="pipeline-bar-fill" style={{ width: `${widthPercent}%` }} />
                      </div>
                      <span className="pipeline-bar-count">{formatNumber(count)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        <div className="dash-col-7">
          <Card
            title="Team Performance Leaderboard"
            subtitle="Leads, quotes provided, follow-ups done, won orders & revenue"
            noPadding
          >
            {employees.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No employee activity recorded yet"
                description="Assign leads and follow-ups to employees to track performance."
              />
            ) : (
              <div className="crm-table-wrap">
                <table className="crm-table">
                  <thead>
                    <tr>
                      <th>Representative</th>
                      <th className="text-right">Leads</th>
                      <th className="text-right">Quotes</th>
                      <th className="text-right">Done F/U</th>
                      <th className="text-right">Orders</th>
                      <th className="text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {employees.map((emp) => (
                      <tr key={emp.employeeId}>
                        <td>
                          <div className="dash-emp-cell">
                            <span className="dash-rank-avatar">
                              {getInitials(emp.employeeName)}
                            </span>
                            <div>
                              <strong style={{ display: 'block', fontSize: '0.84rem' }}>
                                {emp.employeeName}
                              </strong>
                              <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                                {emp.loginId || 'Team'}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="text-right mono-cell">{formatNumber(emp.totalLeads)}</td>
                        <td className="text-right mono-cell">{formatNumber(emp.quotationsCount)}</td>
                        <td className="text-right mono-cell">
                          {formatNumber(emp.followUpsCompleted)}
                        </td>
                        <td className="text-right mono-cell">{formatNumber(emp.ordersCount)}</td>
                        <td className="text-right mono-cell">
                          <strong>{formatINR(emp.revenue)}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </section>

      {/* Row 4: Recharts Analytics & Graphs at Bottom */}
      <div className="dash-sections-header">
        <div>
          <h2>Analytics & Performance Graphs</h2>
          <p>Quotations provided vs confirmed sales & follow-up discipline trend</p>
        </div>
      </div>

      <section className="dash-bento-12">
        <div className="dash-col-8">
          <Card
            title="Quotations Provided vs Confirmed Sales"
            subtitle={`Trend for ${data?.companyName || 'this company'} (${range.toUpperCase()})`}
          >
            <RevenueAndQuotesChart
              series={data?.performanceSeries || []}
              totalQuotedValue={data?.quotationsValue}
              totalSalesRevenue={data?.totalRevenue}
              totalQuotesCount={data?.quotationsGenerated}
              totalOrdersCount={data?.ordersConfirmed}
            />
          </Card>
        </div>

        <div className="dash-col-4">
          <Card
            title="Follow-Up Discipline"
            subtitle="Completion gauge & daily activity bars"
          >
            <FollowUpExecutionChart
              series={data?.followUpSeries || []}
              summary={data?.followUpSummary || {}}
            />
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
