import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  List,
  MapPin,
  Phone,
  Plus,
  Route,
  UserCheck,
  X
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
import './LeadPipelinePage.css';

export default function LeadPipelinePage() {
  const navigate = useNavigate();
  const { user: actor } = useAuth();
  const { activeCompany, isAllCompaniesMode } = useCompany();
  const { can } = usePermission();
  const toast = useToast();

  const isSalesEmployee = actor?.role === ROLES.SALES_EMPLOYEE;
  const canEdit = can(MODULES.LEADS, 'edit');

  const [pipeline, setPipeline] = useState({});
  const [employees, setEmployees] = useState([]);
  const [assignedFilter, setAssignedFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [movingLeadId, setMovingLeadId] = useState(null);
  const [draggedLead, setDraggedLead] = useState(null);
  const [pendingMove, setPendingMove] = useState(null);
  const [moveRemark, setMoveRemark] = useState('');
  const [moveLostReason, setMoveLostReason] = useState('');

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

  const requestMoveStage = (lead, nextStage) => {
    if (!canEdit || !nextStage || lead.status === nextStage) return;
    setMoveRemark('');
    setMoveLostReason('');
    setPendingMove({ lead, nextStage });
  };

  const handleConfirmMoveStage = async (e) => {
    e.preventDefault();
    if (!pendingMove) return;
    const { lead, nextStage } = pendingMove;
    if (!moveRemark.trim()) {
      toast.error('Please enter what was discussed before changing stage.');
      return;
    }

    setMovingLeadId(lead._id);
    try {
      await leadService.updateLeadStatus(lead._id, {
        status: nextStage,
        remark: moveRemark.trim(),
        lostReason: nextStage === 'Lost' ? moveLostReason.trim() : ''
      });
      setPipeline((prev) => {
        const next = { ...prev };
        next[lead.status] = (next[lead.status] || []).filter((item) => item._id !== lead._id);
        const movedLead = { ...lead, status: nextStage };
        next[nextStage] = [movedLead, ...(next[nextStage] || [])];
        return next;
      });
      toast.success(`${lead.leadNumber} moved to "${nextStage}".`);
      setPendingMove(null);
      setMoveRemark('');
      setMoveLostReason('');
    } catch (err) {
      toast.error(err.message || 'Failed to move stage.');
    } finally {
      setMovingLeadId(null);
    }
  };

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
            : `Drag or switch stages smoothly inside ${activeCompany?.name || 'your company'}`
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
              <Loader label="Loading 9-stage Kanban board..." />
            </div>
          ) : (
            <div className="pipeline-board-scroll">
              <div className="pipeline-board">
                {LEAD_STATUSES.map((stage) => {
                  const stageLeads = filteredPipeline[stage] || [];
                  const stageColor = LEAD_STATUS_COLORS[stage] || '#2563EB';

                  return (
                    <section
                      key={stage}
                      className={`pipeline-column ${
                        draggedLead && draggedLead.status !== stage ? 'is-drop-ready' : ''
                      }`}
                      onDragOver={(e) => {
                        if (canEdit) e.preventDefault();
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (canEdit && draggedLead && draggedLead.status !== stage) {
                          requestMoveStage(draggedLead, stage);
                        }
                        setDraggedLead(null);
                      }}
                    >
                      <header className="pipeline-col-header">
                        <div className="pipeline-col-title-wrap">
                          <span
                            className="pipeline-col-dot"
                            style={{ backgroundColor: stageColor }}
                          />
                          <h3>{stage}</h3>
                        </div>
                        <span className="pipeline-col-count">{stageLeads.length}</span>
                      </header>

                      <div className="pipeline-col-cards">
                        {stageLeads.length === 0 ? (
                          <div className="pipeline-col-empty">No leads in {stage}</div>
                        ) : (
                          stageLeads.map((lead) => (
                            <article
                              key={lead._id}
                              draggable={canEdit}
                              onDragStart={() => setDraggedLead(lead)}
                              onDragEnd={() => setDraggedLead(null)}
                              className={`pipeline-card ${
                                movingLeadId === lead._id ? 'is-moving' : ''
                              }`}
                            >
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
                                <span className="pipeline-card-exec">
                                  {lead.assignedToUser?.name || 'Unassigned'}
                                </span>
                                <button
                                  type="button"
                                  className="pipeline-open-lead-btn"
                                  onClick={() => navigate(`/leads/${lead._id}`)}
                                >
                                  <span>Open Lead</span>
                                  <ArrowUpRight size={13} />
                                </button>
                              </div>
                            </article>
                          ))
                        )}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {pendingMove &&
        createPortal(
          <div
            className="pipeline-modal-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={() => !movingLeadId && setPendingMove(null)}
          >
            <form
              className="pipeline-modal-card"
              onSubmit={handleConfirmMoveStage}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="pipeline-modal-head">
                <div>
                  <h3>Confirm Stage Change</h3>
                  <p>
                    {pendingMove.lead.leadNumber} · {pendingMove.lead.customerOrCompanyName} →{' '}
                    <strong>{pendingMove.nextStage}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  className="pipeline-modal-close"
                  onClick={() => !movingLeadId && setPendingMove(null)}
                  aria-label="Close modal"
                >
                  <X size={16} />
                </button>
              </div>

              {pendingMove.nextStage === 'Lost' && (
                <div className="pipeline-modal-field">
                  <label htmlFor="pipeline-lost-reason">Lost Reason</label>
                  <input
                    id="pipeline-lost-reason"
                    type="text"
                    value={moveLostReason}
                    onChange={(e) => setMoveLostReason(e.target.value)}
                    placeholder="e.g. Price / Competitor / Requirement closed"
                  />
                </div>
              )}

              <div className="pipeline-modal-field">
                <label htmlFor="pipeline-move-remark">What was discussed / Stage Note *</label>
                <textarea
                  id="pipeline-move-remark"
                  rows={3}
                  value={moveRemark}
                  onChange={(e) => setMoveRemark(e.target.value)}
                  placeholder="Enter follow-up discussion details before updating stage..."
                  required
                />
              </div>

              <div className="pipeline-modal-actions">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  icon={ArrowUpRight}
                  onClick={() => navigate(`/leads/${pendingMove.lead._id}`)}
                >
                  Open Full Lead Page
                </Button>
                <div style={{ display: 'flex', gap: 8 }}>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={Boolean(movingLeadId)}
                    onClick={() => setPendingMove(null)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" loading={Boolean(movingLeadId)}>
                    Confirm Move
                  </Button>
                </div>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
}

