import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BookUser,
  Box,
  Building2,
  Calendar,
  Check,
  ClipboardList,
  Download,
  FileDown,
  FileText,
  Filter,
  GitBranch,
  IndianRupee,
  MessageCircle,
  Printer,
  RotateCcw,
  Tag,
  Target,
  Users
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import CompanyScopePrompt from '../../components/common/CompanyScopePrompt.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import GlassSelect from '../../components/common/GlassSelect.jsx';
import Loader from '../../components/common/Loader.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import {
  EmployeeComparisonChart,
  GstSplitChart,
  ProductDemandChart,
  SalesTrendChart,
  SourceRoiChart
} from '../../components/reports/ReportCharts.jsx';
import ReportWhatsAppModal from '../../components/reports/ReportWhatsAppModal.jsx';
import {
  LEAD_STATUS_COLORS,
  ORDER_STATUS_META,
  QUOTATION_STATUS_META,
  ROLES,
  ROLE_LABELS
} from '../../config/constants.js';
import { MODULES } from '../../config/permissions.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useCompany } from '../../hooks/useCompany.js';
import { useDebounce } from '../../hooks/useDebounce.js';
import { usePermission } from '../../hooks/usePermission.js';
import { useToast } from '../../hooks/useToast.js';
import { reportService } from '../../services/reportService.js';
import { formatDate, formatINR, formatNumber } from '../../utils/formatters.js';
import ConsolidatedReportsView from './ConsolidatedReportsPage.jsx';
import './CompanyReportsPage.css';

function toIsoDate(dt) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

function getDatePreset(presetKey) {
  const now = new Date();
  if (presetKey === 'today') {
    const today = toIsoDate(now);
    return { fromDate: today, toDate: today };
  }
  if (presetKey === '7d') {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    return { fromDate: toIsoDate(start), toDate: toIsoDate(now) };
  }
  if (presetKey === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { fromDate: toIsoDate(start), toDate: toIsoDate(now) };
  }
  if (presetKey === '30d') {
    const start = new Date(now);
    start.setDate(start.getDate() - 29);
    return { fromDate: toIsoDate(start), toDate: toIsoDate(now) };
  }
  if (presetKey === '90d') {
    const start = new Date(now);
    start.setDate(start.getDate() - 89);
    return { fromDate: toIsoDate(start), toDate: toIsoDate(now) };
  }
  return { fromDate: '', toDate: '' };
}

const REPORT_TITLES = {
  company: 'Executive Sales & GST Report',
  pipeline: 'Pipeline, Lead Source & Regional Report',
  products: 'Product & Machinery Demand Report',
  customers: 'Customer Business & Ledger Report',
  contacts: 'Contacts & Exhibition Multi-Source Report',
  employees: 'Team Scorecard & Follow-up Discipline',
  consolidated: 'All Companies Consolidated Report'
};

export default function CompanyReportsPage() {
  const navigate = useNavigate();
  const { user: actor } = useAuth();
  const { activeCompany, isAllCompaniesMode, switchCompany } = useCompany();
  const { can } = usePermission();
  const toast = useToast();

  const isSuperAdmin = actor?.role === ROLES.SUPER_ADMIN;
  const canExport = can(MODULES.REPORTS, 'export');

  const [activeTab, setActiveTab] = useState(() =>
    isAllCompaniesMode && isSuperAdmin ? 'consolidated' : 'company'
  );
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [activePreset, setActivePreset] = useState('all');
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedContactSources, setSelectedContactSources] = useState([]);
  const [contactMatchMode, setContactMatchMode] = useState('any');
  const [contactStateFilter, setContactStateFilter] = useState('');
  const [contactIndustryFilter, setContactIndustryFilter] = useState('');
  const [contactStatusFilter, setContactStatusFilter] = useState('');
  const [contactEnteredByFilter, setContactEnteredByFilter] = useState('');
  const [contactSearchInput, setContactSearchInput] = useState('');
  const debouncedContactSearch = useDebounce(contactSearchInput, 320);

  const [companyReport, setCompanyReport] = useState(null);
  const [pipelineReport, setPipelineReport] = useState(null);
  const [productReport, setProductReport] = useState(null);
  const [customerReport, setCustomerReport] = useState(null);
  const [contactReport, setContactReport] = useState(null);
  const [employeeReport, setEmployeeReport] = useState(null);
  const [consolidatedReport, setConsolidatedReport] = useState(null);

  const [loading, setLoading] = useState(true);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [statementBusyId, setStatementBusyId] = useState('');
  const [waModalState, setWaModalState] = useState({
    open: false,
    reportType: 'company',
    reportTitle: '',
    customerId: '',
    defaultMobile: ''
  });

  useEffect(() => {
    if (isAllCompaniesMode && isSuperAdmin) {
      setActiveTab('consolidated');
    } else if (activeTab === 'consolidated' && !isSuperAdmin) {
      setActiveTab('company');
    }
  }, [isAllCompaniesMode, isSuperAdmin, activeTab]);

  const dateParams = useMemo(() => {
    const p = {};
    if (fromDate) p.fromDate = fromDate;
    if (toDate) p.toDate = toDate;
    return p;
  }, [fromDate, toDate]);

  const contactReportParams = useMemo(() => {
    const p = { ...dateParams };
    if (selectedContactSources.length > 0) {
      p.sourceDetails = selectedContactSources.join(',');
      p.matchMode = contactMatchMode;
    }
    if (contactStateFilter) p.state = contactStateFilter;
    if (contactIndustryFilter) p.industryType = contactIndustryFilter;
    if (contactStatusFilter) p.status = contactStatusFilter;
    if (contactEnteredByFilter) p.enteredBy = contactEnteredByFilter;
    if (debouncedContactSearch.trim()) p.search = debouncedContactSearch.trim();
    return p;
  }, [
    dateParams,
    selectedContactSources,
    contactMatchMode,
    contactStateFilter,
    contactIndustryFilter,
    contactStatusFilter,
    contactEnteredByFilter,
    debouncedContactSearch
  ]);

  const activeExportExtraParams = useMemo(
    () => (activeTab === 'contacts' ? contactReportParams : {}),
    [activeTab, contactReportParams]
  );

  const fetchActiveReport = useCallback(async () => {
    if (activeTab === 'consolidated') {
      if (!isSuperAdmin) return;
      setLoading(true);
      try {
        const data = await reportService.getConsolidatedReport(dateParams);
        setConsolidatedReport(data);
      } catch (err) {
        toast.error(err.message || 'Unable to load consolidated report.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (isAllCompaniesMode || !activeCompany?._id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      if (activeTab === 'pipeline') {
        const data = await reportService.getPipelineSourceReport(dateParams);
        setPipelineReport(data);
      } else if (activeTab === 'products') {
        const data = await reportService.getProductReport(dateParams);
        setProductReport(data);
      } else if (activeTab === 'customers') {
        const data = await reportService.getCustomerReport(dateParams);
        setCustomerReport(data);
      } else if (activeTab === 'contacts') {
        const data = await reportService.getContactReport(contactReportParams);
        setContactReport(data);
      } else if (activeTab === 'employees') {
        const data = await reportService.getEmployeePerformanceReport(dateParams);
        setEmployeeReport(data);
      } else {
        const data = await reportService.getCompanySalesReport(dateParams);
        setCompanyReport(data);
      }
    } catch (err) {
      toast.error(err.message || 'Unable to load report.');
    } finally {
      setLoading(false);
    }
  }, [activeTab, isSuperAdmin, isAllCompaniesMode, activeCompany?._id, dateParams, contactReportParams, toast]);

  useEffect(() => {
    fetchActiveReport();
  }, [fetchActiveReport]);

  const applyPreset = (key) => {
    const range = getDatePreset(key);
    setActivePreset(key);
    setFromDate(range.fromDate);
    setToDate(range.toDate);
  };

  const handleExportCsv = async () => {
    setExportingCsv(true);
    try {
      let filename = '';
      if (activeTab === 'consolidated') {
        filename = await reportService.exportConsolidatedCsv(dateParams);
      } else if (activeTab === 'employees') {
        filename = await reportService.exportEmployeePerformanceCsv(dateParams);
      } else if (activeTab === 'pipeline') {
        filename = await reportService.exportPipelineSourceCsv(dateParams);
      } else if (activeTab === 'products') {
        filename = await reportService.exportProductCsv(dateParams);
      } else if (activeTab === 'customers') {
        filename = await reportService.exportCustomerCsv(dateParams);
      } else if (activeTab === 'contacts') {
        filename = await reportService.exportContactCsv(contactReportParams);
      } else {
        filename = await reportService.exportCompanySalesCsv(dateParams);
      }
      toast.success(`Exported ${filename}`);
    } catch (err) {
      toast.error(err.message || 'Unable to export CSV report.');
    } finally {
      setExportingCsv(false);
    }
  };

  const handleDownloadPdf = async () => {
    setExportingPdf(true);
    try {
      const filename = await reportService.exportReportPdf({
        ...(activeTab === 'contacts' ? contactReportParams : dateParams),
        reportType: activeTab
      });
      toast.success(`Downloaded ${filename}`);
    } catch (err) {
      toast.error(err.message || 'Unable to generate PDF report.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleDownloadCustomerStatement = async (customer) => {
    setStatementBusyId(String(customer.customerId));
    try {
      const filename = await reportService.exportReportPdf({
        ...dateParams,
        reportType: 'customer-statement',
        customerId: customer.customerId
      });
      toast.success(`Downloaded statement ${filename}`);
    } catch (err) {
      toast.error(err.message || 'Unable to download customer statement PDF.');
    } finally {
      setStatementBusyId('');
    }
  };

  const showScopePrompt = isAllCompaniesMode && activeTab !== 'consolidated';

  const summary = companyReport?.summary || {
    leadsCount: 0,
    convertedLeadsCount: 0,
    conversionRate: 0,
    quotationsCount: 0,
    quotationsValue: 0,
    quoteWinRate: 0,
    ordersCount: 0,
    ordersValue: 0,
    avgOrderValue: 0,
    totalTaxable: 0,
    totalGst: 0,
    totalCgst: 0,
    totalSgst: 0,
    totalIgst: 0,
    totalQuotedReceived: 0,
    totalQuotedBalance: 0,
    pendingFollowUpsCount: 0,
    overdueFollowUpsCount: 0
  };
  const orders = companyReport?.orders || [];
  const pendingQuotes = companyReport?.pendingQuotes || [];
  const quotationBreakdown = companyReport?.quotationBreakdown || [];
  const employeeRows = employeeReport?.rows || [];

  const maxEmpRevenue = useMemo(
    () => Math.max(1, ...employeeRows.map((r) => Number(r.revenue || 0))),
    [employeeRows]
  );

  const filteredCustomers = useMemo(() => {
    const list = customerReport?.customers || [];
    const q = customerSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((c) =>
      `${c.customerName} ${c.contactPerson} ${c.mobileNumber} ${c.city} ${c.gstNumber}`
        .toLowerCase()
        .includes(q)
    );
  }, [customerReport?.customers, customerSearch]);

  return (
    <div className="reports-page">
      <PageHeader
        title="Executive Sales & Client Reports"
        subtitle={
          activeTab === 'consolidated'
            ? 'Group-wide cross-company revenue, GST & conversion comparison'
            : `${REPORT_TITLES[activeTab] || 'Reports'} · ${activeCompany?.name || 'Your Company'}`
        }
        actions={
          canExport &&
          !showScopePrompt && (
            <div className="reports-header-actions">
              <Button
                size="sm"
                icon={FileDown}
                loading={exportingPdf}
                onClick={handleDownloadPdf}
              >
                Download PDF
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon={MessageCircle}
                onClick={() =>
                  setWaModalState({
                    open: true,
                    reportType: activeTab,
                    reportTitle: REPORT_TITLES[activeTab] || 'Executive Report',
                    customerId: '',
                    defaultMobile: ''
                  })
                }
              >
                WhatsApp PDF
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon={Download}
                loading={exportingCsv}
                onClick={handleExportCsv}
              >
                CSV
              </Button>
              <Button
                size="sm"
                variant="ghost"
                icon={Printer}
                onClick={() => window.print()}
              >
                Print
              </Button>
            </div>
          )
        }
      />

      {/* Top Navigation Tabs + Date Range Presets */}
      <section className="reports-controls-card" aria-label="Report filters and views">
        <div className="reports-tabs-row" role="tablist">
          {!isAllCompaniesMode && (
            <>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'company'}
                className={`reports-tab-btn ${activeTab === 'company' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('company')}
              >
                <BarChart3 size={15} />
                <span>Sales &amp; GST</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'pipeline'}
                className={`reports-tab-btn ${activeTab === 'pipeline' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('pipeline')}
              >
                <GitBranch size={15} />
                <span>Pipeline &amp; Sources</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'products'}
                className={`reports-tab-btn ${activeTab === 'products' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('products')}
              >
                <Box size={15} />
                <span>Products</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'customers'}
                className={`reports-tab-btn ${activeTab === 'customers' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('customers')}
              >
                <FileText size={15} />
                <span>Customers &amp; Statements</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'contacts'}
                className={`reports-tab-btn ${activeTab === 'contacts' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('contacts')}
              >
                <BookUser size={15} />
                <span>Contacts &amp; Exhibitions</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'employees'}
                className={`reports-tab-btn ${activeTab === 'employees' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('employees')}
              >
                <Users size={15} />
                <span>Team Scorecard</span>
              </button>
            </>
          )}

          {isSuperAdmin && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'consolidated'}
              className={`reports-tab-btn ${activeTab === 'consolidated' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('consolidated')}
            >
              <Building2 size={15} />
              <span>Group Consolidated</span>
            </button>
          )}
        </div>

        <div className="reports-date-bar">
          <div className="reports-presets">
            {[
              { key: 'all', label: 'All Time' },
              { key: 'today', label: 'Today' },
              { key: '7d', label: '7D' },
              { key: 'month', label: 'This Month' },
              { key: '30d', label: '30D' },
              { key: '90d', label: 'Quarter' }
            ].map((preset) => (
              <button
                key={preset.key}
                type="button"
                className={`reports-preset-pill ${
                  activePreset === preset.key ? 'is-active' : ''
                }`}
                onClick={() => applyPreset(preset.key)}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="reports-date-inputs">
            <label className="reports-date-field">
              <Calendar size={13} />
              <input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setActivePreset('custom');
                  setFromDate(e.target.value);
                }}
                aria-label="From date"
              />
            </label>
            <span className="reports-date-sep">to</span>
            <label className="reports-date-field">
              <Calendar size={13} />
              <input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setActivePreset('custom');
                  setToDate(e.target.value);
                }}
                aria-label="To date"
              />
            </label>

            {(fromDate || toDate) && (
              <button
                type="button"
                className="reports-reset-btn"
                onClick={() => applyPreset('all')}
              >
                <RotateCcw size={13} />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {showScopePrompt ? (
        <CompanyScopePrompt
          moduleName="Executive Reports"
          description="Select a company to view Sales, Pipeline, Products, Customer Statements & Team reports, or open Group Consolidated above."
        />
      ) : activeTab === 'consolidated' ? (
        <ConsolidatedReportsView
          companies={consolidatedReport?.companies || []}
          loading={loading}
          onSelectCompany={(companyId) => {
            switchCompany(companyId);
            setActiveTab('company');
          }}
        />
      ) : loading ? (
        <div className="reports-state-card">
          <Loader label="Building live analytical report..." />
        </div>
      ) : activeTab === 'pipeline' ? (
        <div className="reports-company-stack">
          <div className="reports-kpi-grid">
            <article className="reports-kpi-card is-blue">
              <div className="reports-kpi-icon">
                <Target size={18} />
              </div>
              <div>
                <span>Total Enquiries</span>
                <strong>{formatNumber(pipelineReport?.totalLeads || 0)}</strong>
                <small>Across all pipeline stages</small>
              </div>
            </article>

            <article className="reports-kpi-card is-emerald">
              <div className="reports-kpi-icon">
                <ClipboardList size={18} />
              </div>
              <div>
                <span>Sources Tracked</span>
                <strong>{formatNumber(pipelineReport?.sources?.length || 0)}</strong>
                <small>Marketing channels</small>
              </div>
            </article>

            <article className="reports-kpi-card is-violet">
              <div className="reports-kpi-icon">
                <GitBranch size={18} />
              </div>
              <div>
                <span>Active Regions</span>
                <strong>{formatNumber(pipelineReport?.regions?.length || 0)}</strong>
                <small>State &amp; city clusters</small>
              </div>
            </article>

            <article className="reports-kpi-card is-amber">
              <div className="reports-kpi-icon">
                <IndianRupee size={18} />
              </div>
              <div>
                <span>Source Revenue</span>
                <strong>
                  {formatINR(
                    (pipelineReport?.sources || []).reduce((a, s) => a + Number(s.revenue || 0), 0)
                  )}
                </strong>
                <small>Orders converted from leads</small>
              </div>
            </article>
          </div>

          <div className="reports-grid-2">
            <SourceRoiChart sources={pipelineReport?.sources || []} />

            <section className="reports-table-card">
              <header className="reports-card-head">
                <div>
                  <h3>9-Stage Sales Pipeline Funnel</h3>
                  <p>Live distribution of enquiries across sales stages.</p>
                </div>
              </header>
              <div className="reports-funnel-list">
                {(pipelineReport?.stages || []).map((st) => (
                  <div key={st.stage} className="reports-funnel-row">
                    <span className="reports-funnel-label">{st.stage}</span>
                    <div className="reports-funnel-track">
                      <div
                        className="reports-funnel-bar"
                        style={{
                          width: `${Math.max(st.count > 0 ? 6 : 0, st.sharePct)}%`,
                          background: LEAD_STATUS_COLORS[st.stage] || '#2563eb'
                        }}
                      />
                    </div>
                    <span className="reports-funnel-val">
                      {st.count} ({st.sharePct}%)
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="reports-grid-2">
            <section className="reports-table-card">
              <header className="reports-card-head">
                <div>
                  <h3>Lead Source ROI Breakdown</h3>
                  <p>Which channels bring the best enquiries &amp; revenue.</p>
                </div>
              </header>
              {!(pipelineReport?.sources || []).length ? (
                <div className="reports-empty-wrap">
                  <EmptyState icon={GitBranch} title="No source records" description="Add leads with sources to track marketing ROI." />
                </div>
              ) : (
                <div className="reports-table-scroll">
                  <table className="reports-table">
                    <thead>
                      <tr>
                        <th>Source</th>
                        <th>Leads</th>
                        <th>Won</th>
                        <th>Conv %</th>
                        <th>Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pipelineReport.sources.map((src) => (
                        <tr key={src.source}>
                          <td><strong>{src.source}</strong></td>
                          <td>{formatNumber(src.leadsCount)}</td>
                          <td>{formatNumber(src.convertedCount)}</td>
                          <td>{src.conversionRate}%</td>
                          <td><strong>{formatINR(src.revenue)}</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="reports-table-card">
              <header className="reports-card-head">
                <div>
                  <h3>State &amp; City Enquiry Demand</h3>
                  <p>Regional breakdown of leads and closures.</p>
                </div>
              </header>
              {!(pipelineReport?.regions || []).length ? (
                <div className="reports-empty-wrap">
                  <EmptyState icon={Target} title="No regional data" description="Leads by state and city will appear here." />
                </div>
              ) : (
                <div className="reports-table-scroll">
                  <table className="reports-table">
                    <thead>
                      <tr>
                        <th>State</th>
                        <th>City</th>
                        <th>Leads</th>
                        <th>Won</th>
                        <th>Conv %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pipelineReport.regions.map((r, i) => (
                        <tr key={`${r.state}-${r.city}-${i}`}>
                          <td><strong>{r.state}</strong></td>
                          <td>{r.city}</td>
                          <td>{formatNumber(r.leadsCount)}</td>
                          <td>{formatNumber(r.convertedCount)}</td>
                          <td>{r.conversionRate}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </div>
      ) : activeTab === 'products' ? (
        <div className="reports-company-stack">
          <div className="reports-kpi-grid">
            <article className="reports-kpi-card is-blue">
              <div className="reports-kpi-icon">
                <Box size={18} />
              </div>
              <div>
                <span>Active Catalog Items</span>
                <strong>{formatNumber(productReport?.summary?.activeCatalogCount || 0)}</strong>
                <small>Available machinery &amp; spares</small>
              </div>
            </article>

            <article className="reports-kpi-card is-violet">
              <div className="reports-kpi-icon">
                <FileText size={18} />
              </div>
              <div>
                <span>Quoted Value</span>
                <strong>{formatINR(productReport?.summary?.totalQuotedValue)}</strong>
                <small>{formatNumber(productReport?.summary?.productsQuotedCount || 0)} unique items quoted</small>
              </div>
            </article>

            <article className="reports-kpi-card is-emerald">
              <div className="reports-kpi-icon">
                <ClipboardList size={18} />
              </div>
              <div>
                <span>Products Sold</span>
                <strong>{formatNumber(productReport?.summary?.productsSoldCount || 0)}</strong>
                <small>Items with confirmed orders</small>
              </div>
            </article>

            <article className="reports-kpi-card is-amber">
              <div className="reports-kpi-icon">
                <IndianRupee size={18} />
              </div>
              <div>
                <span>Sold Revenue</span>
                <strong>{formatINR(productReport?.summary?.totalSoldValue)}</strong>
                <small>Order line-item billing</small>
              </div>
            </article>
          </div>

          <ProductDemandChart products={productReport?.products || []} />

          <section className="reports-table-card">
            <header className="reports-card-head">
              <div>
                <h3>Product &amp; Machinery Demand Matrix</h3>
                <p>Compare how often items are quoted versus converted into orders.</p>
              </div>
              <span className="reports-count-badge">
                {productReport?.products?.length || 0} items
              </span>
            </header>
            {!(productReport?.products || []).length ? (
              <div className="reports-empty-wrap">
                <EmptyState icon={Box} title="No product transactions yet" description="Create quotations or orders to see product demand rankings." />
              </div>
            ) : (
              <div className="reports-table-scroll">
                <table className="reports-table">
                  <thead>
                    <tr>
                      <th>Product Name</th>
                      <th>HSN</th>
                      <th>Quoted Qty</th>
                      <th>Quoted Value</th>
                      <th>Sold Qty</th>
                      <th>GST</th>
                      <th>Sold Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {productReport.products.map((p) => (
                      <tr key={p.productName}>
                        <td><strong>{p.productName}</strong></td>
                        <td><span className="reports-gst">{p.hsnCode || '-'}</span></td>
                        <td>{formatNumber(p.quotedQty)} {p.unit}</td>
                        <td>{formatINR(p.quotedValue)}</td>
                        <td><strong>{formatNumber(p.soldQty)} {p.unit}</strong></td>
                        <td>{formatINR(p.gstCollected)}</td>
                        <td><strong>{formatINR(p.soldValue)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : activeTab === 'customers' ? (
        <div className="reports-company-stack">
          <div className="reports-kpi-grid">
            <article className="reports-kpi-card is-blue">
              <div className="reports-kpi-icon">
                <Users size={18} />
              </div>
              <div>
                <span>Total Customers</span>
                <strong>{formatNumber(customerReport?.summary?.totalCustomers || 0)}</strong>
                <small>{formatNumber(customerReport?.summary?.activeBuyingCustomers || 0)} active buyers</small>
              </div>
            </article>

            <article className="reports-kpi-card is-violet">
              <div className="reports-kpi-icon">
                <FileText size={18} />
              </div>
              <div>
                <span>Total Quoted</span>
                <strong>{formatINR(customerReport?.summary?.totalQuoted)}</strong>
                <small>Client proforma total</small>
              </div>
            </article>

            <article className="reports-kpi-card is-emerald">
              <div className="reports-kpi-icon">
                <IndianRupee size={18} />
              </div>
              <div>
                <span>Customer Order Revenue</span>
                <strong>{formatINR(customerReport?.summary?.totalRevenue)}</strong>
                <small>Confirmed billing across accounts</small>
              </div>
            </article>

            <article className="reports-kpi-card is-amber">
              <div className="reports-kpi-icon">
                <ClipboardList size={18} />
              </div>
              <div>
                <span>Statements Ready</span>
                <strong>{formatNumber(filteredCustomers.length)}</strong>
                <small>1-click PDF &amp; WhatsApp ready</small>
              </div>
            </article>
          </div>

          <section className="reports-table-card">
            <header className="reports-card-head">
              <div>
                <h3>Customer Business Ledger &amp; Client Statements</h3>
                <p>Export a branded Account Statement PDF or send it straight to the customer on WhatsApp.</p>
              </div>
              <input
                type="search"
                className="reports-search-input"
                placeholder="Search customer, phone, GSTIN..."
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
              />
            </header>

            {filteredCustomers.length === 0 ? (
              <div className="reports-empty-wrap">
                <EmptyState icon={Users} title="No customers found" description="Add customers or adjust your search filter." />
              </div>
            ) : (
              <div className="reports-table-scroll">
                <table className="reports-table">
                  <thead>
                    <tr>
                      <th>Customer &amp; Contact</th>
                      <th>City / GSTIN</th>
                      <th>Quotations</th>
                      <th>Orders</th>
                      <th>Order Revenue</th>
                      <th>Quoted Balance</th>
                      <th>Client Statement</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCustomers.map((c) => (
                      <tr key={c.customerId}>
                        <td>
                          <div className="reports-stat-cell">
                            <button
                              type="button"
                              className="reports-ord-link"
                              onClick={() => navigate(`/customers/${c.customerId}`)}
                            >
                              {c.customerName}
                            </button>
                            <span>{c.contactPerson} · {c.mobileNumber}</span>
                          </div>
                        </td>
                        <td>
                          <div className="reports-stat-cell">
                            <span>{[c.city, c.state].filter(Boolean).join(', ') || '-'}</span>
                            {c.gstNumber && <span className="reports-gst">{c.gstNumber}</span>}
                          </div>
                        </td>
                        <td>
                          <div className="reports-stat-cell">
                            <strong>{formatINR(c.quotedValue)}</strong>
                            <span>{c.quotationsCount} quotes</span>
                          </div>
                        </td>
                        <td><strong>{formatNumber(c.ordersCount)}</strong></td>
                        <td><strong>{formatINR(c.ordersValue)}</strong></td>
                        <td>{formatINR(c.balanceAmount)}</td>
                        <td>
                          {canExport && (
                            <div className="reports-row-actions">
                              <Button
                                size="sm"
                                variant="secondary"
                                icon={FileDown}
                                loading={statementBusyId === String(c.customerId)}
                                onClick={() => handleDownloadCustomerStatement(c)}
                              >
                                PDF
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                icon={MessageCircle}
                                onClick={() =>
                                  setWaModalState({
                                    open: true,
                                    reportType: 'customer-statement',
                                    reportTitle: `Account Statement — ${c.customerName}`,
                                    customerId: String(c.customerId),
                                    defaultMobile: c.mobileNumber || ''
                                  })
                                }
                              >
                                Send
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : activeTab === 'contacts' ? (
        <div className="reports-company-stack">
          {/* Multi-Source & Exhibition Filter Card */}
          <section className="reports-table-card reports-contacts-filter-card">
            <header className="reports-card-head">
              <div>
                <h3>
                  <Filter size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  Multi-Source / Exhibition &amp; Region Filters
                </h3>
                <p>
                  Select one or multiple contact source tags (e.g. Mumbai Exhibition + Tamil Nadu)
                  to filter &amp; export matching prospects.
                </p>
              </div>
              <div className="reports-contact-match-tools">
                <div className="reports-match-switch" role="group" aria-label="Tag matching mode">
                  {[
                    { key: 'any', label: 'Any Tag (OR)' },
                    { key: 'all', label: 'All Tags (AND)' }
                  ].map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      className={`reports-match-btn ${contactMatchMode === m.key ? 'is-active' : ''}`}
                      onClick={() => setContactMatchMode(m.key)}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                {(selectedContactSources.length > 0 ||
                  contactStateFilter ||
                  contactIndustryFilter ||
                  contactStatusFilter ||
                  contactEnteredByFilter ||
                  contactSearchInput) && (
                  <button
                    type="button"
                    className="reports-reset-btn"
                    onClick={() => {
                      setSelectedContactSources([]);
                      setContactStateFilter('');
                      setContactIndustryFilter('');
                      setContactStatusFilter('');
                      setContactEnteredByFilter('');
                      setContactSearchInput('');
                    }}
                  >
                    <RotateCcw size={13} />
                    <span>Reset Filters</span>
                  </button>
                )}
              </div>
            </header>

            <div className="reports-source-chips-wrap">
              {(contactReport?.filterOptions?.sources || []).length === 0 ? (
                <span className="reports-muted-hint">
                  No contact source tags recorded yet. Add Contacts with Source tags to filter here.
                </span>
              ) : (
                (contactReport?.filterOptions?.sources || []).map((tag) => {
                  const isSelected = selectedContactSources.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      className={`reports-source-chip ${isSelected ? 'is-selected' : ''}`}
                      onClick={() =>
                        setSelectedContactSources((prev) =>
                          prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
                        )
                      }
                    >
                      {isSelected ? <Check size={12} /> : <Tag size={12} />}
                      <span>{tag}</span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="reports-contact-dropdowns">
              <GlassSelect
                value={contactStateFilter}
                onChange={setContactStateFilter}
                options={[
                  { value: '', label: 'All States' },
                  ...(contactReport?.filterOptions?.states || []).map((st) => ({
                    value: st,
                    label: st
                  }))
                ]}
                placeholder="All States"
                ariaLabel="Filter by contact state"
              />
              <GlassSelect
                value={contactIndustryFilter}
                onChange={setContactIndustryFilter}
                options={[
                  { value: '', label: 'All Industries' },
                  ...(contactReport?.filterOptions?.industryTypes || []).map((ind) => ({
                    value: ind,
                    label: ind
                  }))
                ]}
                placeholder="All Industries"
                ariaLabel="Filter by industry type"
              />
              <GlassSelect
                value={contactStatusFilter}
                onChange={setContactStatusFilter}
                options={[
                  { value: '', label: 'All Statuses' },
                  { value: 'NEW', label: 'New Prospect' },
                  { value: 'CONVERTED_TO_LEAD', label: 'Converted to Lead' }
                ]}
                placeholder="All Statuses"
                ariaLabel="Filter by contact status"
              />
              <GlassSelect
                value={contactEnteredByFilter}
                onChange={setContactEnteredByFilter}
                options={[
                  { value: '', label: 'All Team Members' },
                  ...(contactReport?.filterOptions?.employees || []).map((emp) => ({
                    value: emp._id,
                    label: emp.name
                  }))
                ]}
                placeholder="Entered By"
                ariaLabel="Filter by entered employee"
              />
              <input
                type="search"
                className="reports-search-input"
                placeholder="Search company, mobile, GST, city..."
                value={contactSearchInput}
                onChange={(e) => setContactSearchInput(e.target.value)}
              />
            </div>
          </section>

          <div className="reports-kpi-grid">
            <article className="reports-kpi-card is-blue">
              <div className="reports-kpi-icon">
                <BookUser size={18} />
              </div>
              <div>
                <span>Matching Contacts</span>
                <strong>{formatNumber(contactReport?.summary?.totalContacts || 0)}</strong>
                <small>
                  {selectedContactSources.length > 0
                    ? `${selectedContactSources.length} source tag(s) selected`
                    : 'All contact sources'}
                </small>
              </div>
            </article>

            <article className="reports-kpi-card is-amber">
              <div className="reports-kpi-icon">
                <Tag size={18} />
              </div>
              <div>
                <span>New Prospects</span>
                <strong>{formatNumber(contactReport?.summary?.newContactsCount || 0)}</strong>
                <small>Ready to promote into Leads</small>
              </div>
            </article>

            <article className="reports-kpi-card is-emerald">
              <div className="reports-kpi-icon">
                <Target size={18} />
              </div>
              <div>
                <span>Converted to Lead</span>
                <strong>{formatNumber(contactReport?.summary?.convertedContactsCount || 0)}</strong>
                <small>{contactReport?.summary?.conversionRate || 0}% conversion rate</small>
              </div>
            </article>

            <article className="reports-kpi-card is-violet">
              <div className="reports-kpi-icon">
                <Building2 size={18} />
              </div>
              <div>
                <span>States / Sources</span>
                <strong>
                  {formatNumber(contactReport?.summary?.uniqueStatesCount || 0)} /{' '}
                  {formatNumber(contactReport?.summary?.uniqueSourcesCount || 0)}
                </strong>
                <small>Active geographic &amp; tag reach</small>
              </div>
            </article>
          </div>

          <div className="reports-grid-2">
            <section className="reports-table-card">
              <header className="reports-card-head">
                <div>
                  <h3>Source / Exhibition Breakdown</h3>
                  <p>Contacts count &amp; Lead conversion across tags.</p>
                </div>
              </header>
              {!(contactReport?.sourceBreakdown || []).length ? (
                <div className="reports-empty-wrap">
                  <EmptyState
                    icon={Tag}
                    title="No source breakdown"
                    description="Adjust filters or add Contacts with source tags."
                  />
                </div>
              ) : (
                <div className="reports-funnel-list">
                  {contactReport.sourceBreakdown.slice(0, 12).map((src) => {
                    const maxVal = Math.max(
                      1,
                      contactReport.sourceBreakdown[0]?.totalContacts || 1
                    );
                    const pct = Math.round((src.totalContacts / maxVal) * 100);
                    return (
                      <div key={src.source} className="reports-funnel-row">
                        <span className="reports-funnel-label">{src.source}</span>
                        <div className="reports-funnel-track">
                          <div
                            className="reports-funnel-bar"
                            style={{ width: `${Math.max(8, pct)}%`, background: '#2563eb' }}
                          />
                        </div>
                        <span className="reports-funnel-val">
                          {src.totalContacts} ({src.convertedContacts} won)
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="reports-table-card">
              <header className="reports-card-head">
                <div>
                  <h3>State &amp; Industry Mix</h3>
                  <p>Top states &amp; customer segments in filtered result.</p>
                </div>
              </header>
              {!(contactReport?.stateBreakdown || []).length ? (
                <div className="reports-empty-wrap">
                  <EmptyState
                    icon={Building2}
                    title="No state breakdown"
                    description="Contacts matching your current filters have no state breakdown."
                  />
                </div>
              ) : (
                <div className="reports-funnel-list">
                  {contactReport.stateBreakdown.slice(0, 12).map((st) => {
                    const maxSt = Math.max(
                      1,
                      contactReport.stateBreakdown[0]?.totalContacts || 1
                    );
                    const pct = Math.round((st.totalContacts / maxSt) * 100);
                    return (
                      <div key={st.state} className="reports-funnel-row">
                        <span className="reports-funnel-label">{st.state}</span>
                        <div className="reports-funnel-track">
                          <div
                            className="reports-funnel-bar"
                            style={{ width: `${Math.max(8, pct)}%`, background: '#059669' }}
                          />
                        </div>
                        <span className="reports-funnel-val">
                          {st.totalContacts} ({st.conversionRate}%)
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          <section className="reports-table-card">
            <header className="reports-card-head">
              <div>
                <h3>Filtered Contacts Directory</h3>
                <p>Export this exact filtered list using CSV, Download PDF, or WhatsApp PDF above.</p>
              </div>
              <span className="reports-count-badge">
                {(contactReport?.contacts || []).length} contacts
              </span>
            </header>

            {!(contactReport?.contacts || []).length ? (
              <div className="reports-empty-wrap">
                <EmptyState
                  icon={BookUser}
                  title="No matching contacts found"
                  description="Try clearing or switching between Any Tag (OR) and All Tags (AND)."
                />
              </div>
            ) : (
              <div className="reports-table-scroll">
                <table className="reports-table">
                  <thead>
                    <tr>
                      <th>No.</th>
                      <th>Company &amp; Contact</th>
                      <th>Mobile &amp; Email</th>
                      <th>Source / Exhibition Tags</th>
                      <th>Location &amp; Industry</th>
                      <th>Status</th>
                      <th>Entered By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {contactReport.contacts.map((c) => (
                      <tr key={c._id}>
                        <td>
                          <strong>#{c.contactNumber}</strong>
                          <br />
                          <span className="reports-muted-sub">{c.creationDateLabel}</span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="reports-ord-link"
                            onClick={() => navigate(`/contacts/${c._id}`)}
                          >
                            {c.companyName}
                          </button>
                          <div className="reports-muted-sub">
                            {c.contactPerson}
                            {c.designation ? ` · ${c.designation}` : ''}
                          </div>
                        </td>
                        <td>
                          <div>{c.mobileNumber}</div>
                          {c.email && <div className="reports-muted-sub">{c.email}</div>}
                        </td>
                        <td>
                          <div className="reports-table-tags">
                            {(c.sourceDetails || []).map((t) => (
                              <span key={t} className="reports-tag-pill">
                                {t}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td>
                          <div>{[c.city, c.state].filter(Boolean).join(', ') || '-'}</div>
                          {c.industryType && (
                            <div className="reports-muted-sub">{c.industryType}</div>
                          )}
                        </td>
                        <td>
                          <span
                            className={`reports-status-pill ${
                              c.status === 'CONVERTED_TO_LEAD' ? 'is-completed' : 'is-pending'
                            }`}
                          >
                            {c.status === 'CONVERTED_TO_LEAD' ? 'Lead' : 'New'}
                          </span>
                        </td>
                        <td>{c.enteredByName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : activeTab === 'employees' ? (
        <div className="reports-company-stack">
          <EmployeeComparisonChart rows={employeeRows} />

          <section className="reports-table-card">
            <header className="reports-card-head">
              <div>
                <h3>Executive Performance Scorecard</h3>
                <p>
                  Leads, conversion rate, quotations, confirmed orders, revenue, and follow-up discipline inside{' '}
                  {activeCompany?.name || 'your company'}.
                </p>
              </div>
              <span className="reports-count-badge">
                {employeeRows.length} {employeeRows.length === 1 ? 'executive' : 'executives'}
              </span>
            </header>

            {employeeRows.length === 0 ? (
              <div className="reports-empty-wrap">
                <EmptyState
                  icon={Users}
                  title="No employee activity found"
                  description="Try widening your date filter or assign leads, quotations, or orders first."
                />
              </div>
            ) : (
              <div className="reports-table-scroll">
                <table className="reports-table">
                  <thead>
                    <tr>
                      <th>Executive</th>
                      <th>Leads (Won)</th>
                      <th>Quotations</th>
                      <th>Follow-up Discipline</th>
                      <th>Orders</th>
                      <th>Revenue Share</th>
                    </tr>
                  </thead>
                  <tbody>
                    {employeeRows
                      .slice()
                      .sort((a, b) => Number(b.revenue || 0) - Number(a.revenue || 0))
                      .map((emp) => {
                        const pct = Math.round((Number(emp.revenue || 0) / maxEmpRevenue) * 100);
                        return (
                          <tr key={emp.employeeId}>
                            <td>
                              <div className="reports-emp-cell">
                                <strong>{emp.name}</strong>
                                <span>
                                  {ROLE_LABELS[emp.role] || emp.role || 'Team'}
                                  {emp.loginId ? ` · @${emp.loginId}` : ''}
                                </span>
                              </div>
                            </td>
                            <td>
                              <div className="reports-stat-cell">
                                <strong>{formatNumber(emp.leadsAssigned)}</strong>
                                <span>
                                  {formatNumber(emp.leadsConverted)} won ({emp.conversionRate || 0}%)
                                </span>
                              </div>
                            </td>
                            <td>
                              <div className="reports-stat-cell">
                                <strong>{formatINR(emp.quotationsValue)}</strong>
                                <span>{formatNumber(emp.quotationsCount)} quotes</span>
                              </div>
                            </td>
                            <td>
                              <div className="reports-stat-cell">
                                <strong>{formatNumber(emp.followUpsCompleted)} done</strong>
                                <span>
                                  {formatNumber(emp.followUpsPending || 0)} pending
                                  {Number(emp.followUpsOverdue || 0) > 0 && (
                                    <> · <span className="reports-badge-warn">{emp.followUpsOverdue} overdue</span></>
                                  )}
                                </span>
                              </div>
                            </td>
                            <td>
                              <strong>{formatNumber(emp.ordersCount)}</strong>
                            </td>
                            <td>
                              <div className="reports-share-cell">
                                <strong>{formatINR(emp.revenue)}</strong>
                                <div className="reports-share-track">
                                  <div
                                    className="reports-share-fill"
                                    style={{ width: `${Math.max(emp.revenue > 0 ? 6 : 0, pct)}%` }}
                                  />
                                </div>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="reports-company-stack">
          <div className="reports-kpi-grid">
            <article className="reports-kpi-card is-blue">
              <div className="reports-kpi-icon">
                <Target size={18} />
              </div>
              <div>
                <span>Total Leads</span>
                <strong>{formatNumber(summary.leadsCount)}</strong>
                <small>
                  {formatNumber(summary.convertedLeadsCount)} won ({summary.conversionRate}%)
                </small>
              </div>
            </article>

            <article className="reports-kpi-card is-violet">
              <div className="reports-kpi-icon">
                <FileText size={18} />
              </div>
              <div>
                <span>Quotations ({formatNumber(summary.quotationsCount)})</span>
                <strong>{formatINR(summary.quotationsValue)}</strong>
                <small>Quote-to-order win rate: {summary.quoteWinRate || 0}%</small>
              </div>
            </article>

            <article className="reports-kpi-card is-emerald">
              <div className="reports-kpi-icon">
                <ClipboardList size={18} />
              </div>
              <div>
                <span>Confirmed Orders</span>
                <strong>{formatNumber(summary.ordersCount)}</strong>
                <small>Avg order: {formatINR(summary.avgOrderValue)}</small>
              </div>
            </article>

            <article className="reports-kpi-card is-amber">
              <div className="reports-kpi-icon">
                <IndianRupee size={18} />
              </div>
              <div>
                <span>Order Revenue</span>
                <strong>{formatINR(summary.ordersValue)}</strong>
                <small>Taxable {formatINR(summary.totalTaxable)} + GST {formatINR(summary.totalGst)}</small>
              </div>
            </article>
          </div>

          <div className="reports-secondary-strip">
            <div className="reports-mini-card">
              <span>Total GST Collected</span>
              <strong>{formatINR(summary.totalGst)}</strong>
              <small>
                CGST {formatINR(summary.totalCgst)} · SGST {formatINR(summary.totalSgst)} · IGST {formatINR(summary.totalIgst)}
              </small>
            </div>
            <div className="reports-mini-card">
              <span>Quoted Advances vs Balance</span>
              <strong>{formatINR(summary.totalQuotedReceived)} received</strong>
              <small>Balance pending on active quotes: {formatINR(summary.totalQuotedBalance)}</small>
            </div>
            <div className="reports-mini-card">
              <span>Live Follow-up Queue</span>
              <strong>{formatNumber(summary.pendingFollowUpsCount)} pending</strong>
              <small>
                {Number(summary.overdueFollowUpsCount || 0) > 0
                  ? `${summary.overdueFollowUpsCount} overdue follow-ups need attention`
                  : 'All follow-ups on schedule'}
              </small>
            </div>
          </div>

          <div className="reports-grid-2">
            <SalesTrendChart data={companyReport?.trend || []} />
            <GstSplitChart summary={summary} />
          </div>

          {quotationBreakdown.length > 0 && (
            <section className="reports-table-card">
              <header className="reports-card-head">
                <div>
                  <h3>Quotation Pipeline Status Breakdown</h3>
                  <p>Count &amp; total value across Draft, Approval, Sent, Accepted and Rejected stages.</p>
                </div>
              </header>
              <div className="reports-status-pills-grid">
                {quotationBreakdown.map((item) => {
                  const meta = QUOTATION_STATUS_META[item.status] || {
                    label: item.status,
                    dotColor: '#64748b'
                  };
                  return (
                    <div key={item.status} className="reports-qstatus-chip">
                      <span
                        className="reports-qstatus-dot"
                        style={{ backgroundColor: meta.dotColor }}
                      />
                      <strong>{meta.label}:</strong>
                      <span>{formatNumber(item.count)}</span>
                      <span style={{ color: '#0f3554', fontWeight: 700 }}>
                        ({formatINR(item.totalValue)})
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {pendingQuotes.length > 0 && (
            <section className="reports-table-card">
              <header className="reports-card-head">
                <div>
                  <h3>Open Quotations Awaiting Conversion</h3>
                  <p>Sent/approved quotations not yet converted to Orders.</p>
                </div>
                <span className="reports-count-badge">{pendingQuotes.length} open</span>
              </header>
              <div className="reports-table-scroll">
                <table className="reports-table">
                  <thead>
                    <tr>
                      <th>Quotation No.</th>
                      <th>Consignee ({pendingQuotes.length})</th>
                      <th>Status</th>
                      <th>Valid Until</th>
                      <th>Grand Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingQuotes.map((pq) => {
                      const qMeta = QUOTATION_STATUS_META[pq.status] || QUOTATION_STATUS_META.DRAFT;
                      return (
                        <tr key={pq._id}>
                          <td>
                            <button
                              type="button"
                              className="reports-ord-link"
                              onClick={() => navigate(`/quotations/${pq._id}`)}
                            >
                              {pq.customRefNo || pq.quotationNumber}
                            </button>
                          </td>
                          <td>
                            <div className="reports-stat-cell">
                              <strong>{pq.customerSnapshot?.customerName || 'Buyer'}</strong>
                              <span>{pq.customerSnapshot?.mobileNumber}</span>
                            </div>
                          </td>
                          <td>
                            <span className="reports-status-pill">{qMeta.label}</span>
                          </td>
                          <td>{pq.validUntil ? formatDate(pq.validUntil) : '-'}</td>
                          <td><strong>{formatINR(pq.grandTotal)}</strong></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="reports-table-card">
            <header className="reports-card-head">
              <div>
                <h3>Sales Order Ledger</h3>
                <p>Orders matching your selected date window.</p>
              </div>
              <span className="reports-count-badge">
                {orders.length} {orders.length === 1 ? 'order' : 'orders'}
              </span>
            </header>

            {orders.length === 0 ? (
              <div className="reports-empty-wrap">
                <EmptyState
                  icon={ClipboardList}
                  title="No orders in selected date range"
                  description="Clear the date filter or confirm quotations into orders to populate this ledger."
                />
              </div>
            ) : (
              <div className="reports-table-scroll">
                <table className="reports-table">
                  <thead>
                    <tr>
                      <th>Order No.</th>
                      <th>Customer</th>
                      <th>Status</th>
                      <th>Taxable</th>
                      <th>GST</th>
                      <th>Grand Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((ord) => {
                      const statusMeta =
                        ORDER_STATUS_META[ord.orderStatus] || ORDER_STATUS_META.CONFIRMED;
                      return (
                        <tr key={ord._id}>
                          <td>
                            <div className="reports-ord-cell">
                              <button
                                type="button"
                                className="reports-ord-link"
                                onClick={() => navigate(`/orders/${ord._id}`)}
                              >
                                {ord.orderNumber}
                              </button>
                              <span>{formatDate(ord.createdAt)}</span>
                            </div>
                          </td>
                          <td>
                            <div className="reports-stat-cell">
                              <strong>{ord.customerId?.customerName || 'Customer'}</strong>
                              {ord.customerId?.gstNumber && (
                                <span className="reports-gst">{ord.customerId.gstNumber}</span>
                              )}
                            </div>
                          </td>
                          <td>
                            <span className={`reports-status-pill ${statusMeta.cls}`}>
                              {statusMeta.label}
                            </span>
                          </td>
                          <td>{formatINR(ord.subtotal)}</td>
                          <td>{formatINR(ord.totalGst)}</td>
                          <td>
                            <strong>{formatINR(ord.grandTotal)}</strong>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      <ReportWhatsAppModal
        open={waModalState.open}
        reportType={waModalState.reportType}
        reportTitle={waModalState.reportTitle}
        dateParams={dateParams}
        extraParams={waModalState.reportType === 'contacts' ? activeExportExtraParams : {}}
        customerId={waModalState.customerId}
        defaultMobile={waModalState.defaultMobile}
        companyName={
          waModalState.reportType === 'consolidated'
            ? 'Vishwakarma Group'
            : activeCompany?.name || 'Vishwakarma CRM'
        }
        onClose={() =>
          setWaModalState((prev) => ({ ...prev, open: false }))
        }
      />
    </div>
  );
}
