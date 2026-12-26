import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  CalendarClock,
  ChevronDown,
  List,
  MapPin,
  Phone,
  Plus,
  Route,
  UserCheck
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import CompanyScopePrompt from '../../components/common/CompanyScopePrompt.jsx';
import GlassSelect from '../../components/common/GlassSelect.jsx';
import LabelTag from '../../components/common/LabelTag.jsx';
import Loader from '../../components/common/Loader.jsx';
import SearchBar from '../../components/common/SearchBar.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import PermissionGate from '../../components/layout/PermissionGate.jsx';
import { LEAD_STATUSES, LEAD_STATUS_COLORS, ROLES } from '../../config/constants.js';
import { MODULES } from '../../config/permissions.js';
import { ROUTES } from '../../config/routes.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useCompany } from '../../hooks/useCompany.js';
import { usePermission } from '../../hooks/usePermission.js';
import { useToast } from '../../hooks/useToast.js';
import { leadService } from '../../services/leadService.js';
import { userService } from '../../services/userService.js';
import { formatAssigneesSummary } from '../../utils/formatters.js';
import './LeadPipelinePage.css';

export default function LeadPipelinePage() {
  const navigate = useNavigate();
  const { user: actor } = useAuth();
  const { activeCompany, isAllCompaniesMode } = useCompany();
  const { can } = usePermission();
  const toast = useToast();

  const isSalesEmployee = actor?.role === ROLES.SALES_EMPLOYEE;

  const [pipeline, setPipeline] = useState({});
  const [employees, setEmployees] = useState([]);
  const [assignedFilter, setAssignedFilter] = useState('');
  const [search, setSearch] = useState('');
  const [expandedStage, setExpandedStage] = useState(null);
  const [loading, setLoading] = useState(true);

  const toggleStage = (stage) => {
    setExpandedStage((prev) => (prev === stage ? null : stage));
  };

  useEffect(() => {
    if (isAllCompaniesMode || !activeCompany?._id || isSalesEmployee) {
      setEmployees([]);
      return;
    }

    let active = true;
    userService
      .listCompanyEmployees(activeCompany._id)
      .then((list) => {
        if (active) setEmployees(list);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [activeCompany?._id, isAllCompaniesMode, isSalesEmployee]);

  const fetchPipeline = useCallback(async () => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setPipeline({});
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const params = {};
      if (!isSalesEmployee && assignedFilter) {
        params.assignedTo = assignedFilter;
      }
      const data = await leadService.getLeadPipeline(params);
      setPipeline(data || {});
    } catch (err) {
      toast.error(err.message || 'Unable to load 9-stage pipeline.');
    } finally {
      setLoading(false);
    }
  }, [isAllCompaniesMode, activeCompany?._id, isSalesEmployee, assignedFilter, toast]);

  useEffect(() => {
    fetchPipeline();
  }, [fetchPipeline]);

  const filteredPipeline = useMemo(() => {
    const q = search.trim().toLowerCase();
    const out = {};
    for (const stage of LEAD_STATUSES) {
      const items = pipeline[stage] || [];
      out[stage] = !q
        ? items
        : items.filter(
            (l) =>
              l.leadNumber?.toLowerCase().includes(q) ||
              l.customerOrCompanyName?.toLowerCase().includes(q) ||
              l.contactPerson?.toLowerCase().includes(q) ||
              l.city?.toLowerCase().includes(q) ||
              l.mobileNumber?.toLowerCase().includes(q)
          );
    }
    return out;
  }, [pipeline, search]);

  const totalPipelineLeads = useMemo(
    () =>
      LEAD_STATUSES.reduce((sum, stage) => sum + (filteredPipeline[stage]?.length || 0), 0),
    [filteredPipeline]
  );

  const employeeOptions = useMemo(
    () => [
      { value: '', label: 'All Executives' },
      ...employees.map((e) => ({ value: e._id, label: e.name }))
    ],
    [employees]
  );

  return (
    <div className="pipeline-page">
      <PageHeader
        title="9-Stage Lead Pipeline"
        subtitle={
          isAllCompaniesMode
            ? 'Visual enquiry pipeline across 9 sales stages'
            : `View 9-stage enquiries in ${activeCompany?.name || 'your company'} — stage transitions are handled via Follow-ups`
        }
        actions={
          !isAllCompaniesMode && (
            <div className="pipeline-header-actions">
              <Button variant="secondary" icon={List} onClick={() => navigate(ROUTES.LEADS)}>
                List View
              </Button>
              <PermissionGate module={MODULES.LEADS} action="add">
                <Button icon={Plus} onClick={() => navigate(ROUTES.LEADS_NEW)}>
                  Add Lead
                </Button>
              </PermissionGate>
            </div>
          )
        }
      />

      {isAllCompaniesMode ? (
        <CompanyScopePrompt moduleName="Lead Pipeline" />
      ) : (
        <>
          <section className="pipeline-toolbar-card">
            <div className="pipeline-toolbar-search">
              <SearchBar
                value={search}
                onChange={setSearch}
                placeholder="Quick filter cards by company, contact, lead #, or city..."
              />
            </div>

            <div className="pipeline-toolbar-right">
              {!isSalesEmployee && (
                <GlassSelect
                  icon={UserCheck}
                  value={assignedFilter}
                  onChange={setAssignedFilter}
                  options={employeeOptions}
                  align="right"
                  ariaLabel="Filter pipeline by executive"
                />
              )}
              <span className="pipeline-total-pill">{totalPipelineLeads} leads</span>
            </div>
          </section>

          {loading ? (
            <div className="pipeline-loader-card">
              <Loader label="Loading 9-stage pipeline..." />
            </div>
          ) : (
            <div className="pipeline-accordion">
              {LEAD_STATUSES.map((stage) => {
                const stageLeads = filteredPipeline[stage] || [];
                const stageColor = LEAD_STATUS_COLORS[stage] || '#2563EB';
                const isExpanded = expandedStage === stage;

                return (
                  <section
                    key={stage}
                    className={`pipeline-stage-panel ${isExpanded ? 'is-expanded' : ''}`}
                    style={{ '--stage-accent': stageColor }}
                  >
                    <button
                      type="button"
                      className="pipeline-stage-trigger"
                      onClick={() => toggleStage(stage)}
                      aria-expanded={isExpanded}
                    >
                      <div className="pipeline-col-title-wrap">
                        <span
                          className="pipeline-col-dot"
                          style={{ backgroundColor: stageColor }}
                        />
                        <h3>{stage}</h3>
                      </div>

                      <div className="pipeline-stage-right">
                        <span
                          className={`pipeline-col-count ${
                            stageLeads.length > 0 ? 'has-leads' : ''
                          }`}
                        >
                          {stageLeads.length}
                        </span>
                        <ChevronDown size={17} className="pipeline-stage-chevron" />
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="pipeline-stage-body">
                        {stageLeads.length === 0 ? (
                          <div className="pipeline-col-empty">No leads in {stage}</div>
                        ) : (
                          <div className="pipeline-stage-leads-grid">
                            {stageLeads.map((lead) => (
                              <article key={lead._id} className="pipeline-card">
                                <div className="pipeline-card-top">
                                  <span className="pipeline-card-code">{lead.leadNumber}</span>
                                  {lead.assignmentMode === 'AUTO' && (
                                    <span className="pipeline-card-auto" title="Geo Auto-Assigned">
                                      <Route size={10} />
                                      AUTO
                                    </span>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  className="pipeline-card-title"
                                  onClick={() => navigate(`/leads/${lead._id}`)}
                                >
                                  {lead.customerOrCompanyName}
                                </button>
                                <p className="pipeline-card-contact">{lead.contactPerson}</p>

                                <div className="pipeline-card-meta">
                                  <span>
                                    <Phone size={12} />
                                    {lead.mobileNumber}
                                  </span>
                                  <span>
                                    <MapPin size={12} />
                                    {lead.city}, {lead.state}
                                  </span>
                                </div>

                                {Array.isArray(lead.labelIds) && lead.labelIds.length > 0 && (
                                  <div className="pipeline-card-labels">
                                    {lead.labelIds.slice(0, 2).map((lbl) => (
                                      <LabelTag
                                        key={lbl._id}
                                        name={lbl.name}
                                        color={lbl.color}
                                        size="sm"
                                      />
                                    ))}
                                  </div>
                                )}

                                <div className="pipeline-card-footer">
                                  <span
                                    className="pipeline-card-exec"
                                    title={formatAssigneesSummary(lead, { full: true })}
                                  >
                                    {formatAssigneesSummary(lead)}
                                  </span>
                                  <div className="pipeline-card-actions">
                                    <button
                                      type="button"
                                      className="pipeline-open-lead-btn is-followup"
                                      onClick={() => navigate(`/follow-ups?leadId=${lead._id}`)}
                                      title="Open in Follow-ups to update stage"
                                    >
                                      <CalendarClock size={12} />
                                      <span>Follow-up</span>
                                    </button>
                                    <button
                                      type="button"
                                      className="pipeline-open-lead-btn"
                                      onClick={() => navigate(`/leads/${lead._id}`)}
                                      title="View Lead details"
                                    >
                                      <span>View</span>
                                      <ArrowUpRight size={12} />
                                    </button>
                                  </div>
                                </div>
                              </article>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

