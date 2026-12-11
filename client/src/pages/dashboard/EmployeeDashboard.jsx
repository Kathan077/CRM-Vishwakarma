import { useCallback, useEffect, useState } from 'react';
import {
  BellRing,
  FileText,
  IndianRupee,
  RefreshCw,
  TrendingUp,
  UserCheck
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
import { LEAD_STATUSES } from '../../config/leadStatuses.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useCompany } from '../../hooks/useCompany.js';
import { useToast } from '../../hooks/useToast.js';
import { dashboardService } from '../../services/dashboardService.js';
import { quotationService } from '../../services/quotationService.js';
import { formatINR, formatNumber } from '../../utils/formatters.js';
import '../../components/dashboard/DashboardCommand.css';
import './EmployeeDashboard.css';

export default function EmployeeDashboard() {
  const { user } = useAuth();
  const { activeCompany } = useCompany();
  const toast = useToast();

  const [range, setRange] = useState('30d');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [approvingQuoteId, setApprovingQuoteId] = useState('');
  const [modalRoute, setModalRoute] = useState(null); // { route, companyId }

  const loadDashboard = useCallback(
    async ({ silent = false } = {}) => {
      if (!activeCompany?._id) return;
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const result = await dashboardService.getEmployeeDashboard(activeCompany._id, {
          range
        });
        setData(result);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load your dashboard');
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

  if (loading && !data) return <Loader label="Loading your personal sales workspace..." />;

  if (error && !data) {
    return (
      <Card>
        <EmptyState
          icon={UserCheck}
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

  const statusMap = data?.leadStatusOverview || {};
  const maxStatusCount = Math.max(1, ...LEAD_STATUSES.map((s) => statusMap[s] || 0));

  return (
    <div className="section-stack">
      <PageHeader
        title={`Welcome, ${user?.name || 'Sales Representative'}`}
        subtitle={`${activeCompany?.name || ''} • Individual CRM sections, Recharts analytics & full module popups`}
      />

      <DashboardCommandBar
        label="My Sales Window"
        range={range}
        onRangeChange={setRange}
        onRefresh={() => loadDashboard({ silent: true })}
        refreshing={refreshing}
      />

      {/* Personal KPI Bento */}
      <section className="dash-kpi-grid">
        <StatCard
          label="My Confirmed Sales"
          value={formatINR(data?.confirmedRevenue)}
          hint={`${formatNumber(data?.ordersWonCount)} orders closed`}
          icon={IndianRupee}
          tone="green"
        />
        <StatCard
          label="My Quotations"
          value={formatINR(data?.quotationsValue)}
          hint={`${formatNumber(data?.quotationsCreatedCount)} quotes prepared`}
          icon={FileText}
          tone="purple"
        />
        <StatCard
          label="Due Follow-Ups"
          value={formatNumber(data?.pendingFollowUpsCount)}
          hint={`${formatNumber(data?.followUpsOverdue)} overdue • ${formatNumber(
            data?.upcomingFollowUpsCount
          )} upcoming`}
          icon={BellRing}
          tone={data?.followUpsOverdue > 0 ? 'rose' : 'amber'}
        />
        <StatCard
          label="Assigned Leads"
          value={formatNumber(data?.assignedLeadsCount)}
          hint={`Conversion: ${data?.conversionRate || 0}%`}
          icon={TrendingUp}
          tone="blue"
        />
        <StatCard
          label="Customers & Contacts"
          value={`${formatNumber(data?.assignedCustomersCount)} / ${formatNumber(
            data?.totalContacts
          )}`}
          hint="Your active CRM portfolio"
          icon={UserCheck}
          tone="cyan"
        />
      </section>

      {/* Dedicated Individual Module Sections (Top for Quick Operations) */}
      <div className="dash-sections-header">
        <div>
          <h2>My CRM Module Sections</h2>
          <p>Click any action inside a section to open its full module form or detail view in a popup</p>
        </div>
      </div>

      <section className="dash-bento-12">
        <div className="dash-col-6">
          <FollowUpsSection
            items={data?.actionFollowUps || []}
            dueCount={data?.pendingFollowUpsCount || 0}
            overdueCount={data?.followUpsOverdue || 0}
            onOpenRoute={openModuleRoute}
          />
        </div>

        <div className="dash-col-6">
          <LeadsSection
            items={data?.recentLeads || []}
            totalCount={data?.assignedLeadsCount || 0}
            conversionRate={data?.conversionRate || 0}
            onOpenRoute={openModuleRoute}
          />
        </div>

        <div className="dash-col-6">
          <ContactsSection
            items={data?.recentContacts || []}
            totalCount={data?.totalContacts || 0}
            unconvertedCount={
              (data?.recentContacts || []).filter(
                (c) => c.status !== 'CONVERTED_TO_LEAD' && !c.convertedLeadId
              ).length
            }
            onOpenRoute={openModuleRoute}
          />
        </div>

        <div className="dash-col-6">
          <CustomersSection
            items={data?.recentCustomers || []}
            totalCount={data?.assignedCustomersCount || 0}
            onOpenRoute={openModuleRoute}
          />
        </div>

        <div className="dash-col-6">
          <QuotationsSection
            items={data?.recentQuotations || []}
            totalCount={data?.quotationsCreatedCount || 0}
            totalValue={data?.quotationsValue || 0}
            onOpenRoute={openModuleRoute}
            onApproveQuotation={handleApproveQuotation}
            approvingId={approvingQuoteId}
          />
        </div>

        <div className="dash-col-6">
          <OrdersSection
            items={data?.recentOrders || []}
            totalCount={data?.ordersWonCount || 0}
            totalRevenue={data?.confirmedRevenue || 0}
            onOpenRoute={openModuleRoute}
          />
        </div>
      </section>

      {/* My Lead Pipeline & Funnel */}
      <section className="dash-bento-12">
        <div className="dash-col-5">
          <Card
            title="My Sales Funnel"
            subtitle="Contacts -> Leads -> Quotations -> Orders"
          >
            <ConversionFunnelChart funnel={data?.funnel || []} />
          </Card>
        </div>

        <div className="dash-col-7">
          <Card
            title="My Lead Pipeline Breakdown"
            subtitle="Distribution across all 9 sales stages"
          >
            <div className="emp-status-grid">
              {LEAD_STATUSES.map((status) => {
                const count = statusMap[status] || 0;
                const pct = Math.round((count / maxStatusCount) * 100);
                return (
                  <div key={status} className="emp-status-card">
                    <div className="emp-status-card-top">
                      <StatusBadge status={status} />
                      <strong>{formatNumber(count)}</strong>
                    </div>
                    <div className="pipeline-bar-track">
                      <div className="pipeline-bar-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </section>

      {/* Personal Recharts Analytics & Graphs at Bottom */}
      <div className="dash-sections-header">
        <div>
          <h2>My Performance & Follow-Up Graphs</h2>
          <p>Personal quoting vs sales & follow-up discipline trend</p>
        </div>
      </div>

      <section className="dash-bento-12">
        <div className="dash-col-8">
          <Card
            title="My Quotations vs Confirmed Sales"
            subtitle={`Your ${range.toUpperCase()} quoting & closing trend`}
          >
            <RevenueAndQuotesChart
              series={data?.performanceSeries || []}
              totalQuotedValue={data?.quotationsValue}
              totalSalesRevenue={data?.confirmedRevenue}
              totalQuotesCount={data?.quotationsCreatedCount}
              totalOrdersCount={data?.ordersWonCount}
            />
          </Card>
        </div>

        <div className="dash-col-4">
          <Card
            title="My Follow-Up Discipline"
            subtitle="Completion gauge & daily call schedule"
          >
            <FollowUpExecutionChart
              series={data?.followUpSeries || []}
              summary={{
                completed: data?.followUpsCompleted || 0,
                pending: Math.max(
                  0,
                  (data?.pendingFollowUpsCount || 0) - (data?.followUpsOverdue || 0)
                ),
                overdue: data?.followUpsOverdue || 0,
                completionRate: data?.followUpCompletionRate || 0
              }}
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
