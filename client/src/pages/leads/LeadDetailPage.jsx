import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookUser,
  Calendar,
  CheckCircle2,
  FileText,
  Mail,
  MapPin,
  MessageSquarePlus,
  Pencil,
  Phone,
  Route,
  Send,
  User,
  UserCheck,
  UserPlus2
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import CompanyScopePrompt from '../../components/common/CompanyScopePrompt.jsx';
import GlassSelect from '../../components/common/GlassSelect.jsx';
import LabelTag from '../../components/common/LabelTag.jsx';
import Loader from '../../components/common/Loader.jsx';
import LeadStatusBadge from '../../components/leads/LeadStatusBadge.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import PermissionGate from '../../components/layout/PermissionGate.jsx';
import { LEAD_STATUSES, LEAD_STATUS_COLORS } from '../../config/constants.js';
import { MODULES } from '../../config/permissions.js';
import { ROUTES } from '../../config/routes.js';
import { usePageScope } from '../../hooks/usePageScope.js';
import { usePermission } from '../../hooks/usePermission.js';
import { useToast } from '../../hooks/useToast.js';
import { leadService } from '../../services/leadService.js';
import { userService } from '../../services/userService.js';
import { formatDate, formatDateTime } from '../../utils/formatters.js';
import './LeadDetailPage.css';

export default function LeadDetailPage() {
  const { params, navigate, notifySaved, activeCompany, isAllCompaniesMode } = usePageScope();
  const { id } = params;
  const { can } = usePermission();
  const toast = useToast();

  const canEdit = can(MODULES.LEADS, 'edit');
  const canAssign = can(MODULES.LEADS, 'assign');
  const canConvert = canEdit && can(MODULES.CUSTOMERS, 'add');

  const [lead, setLead] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedStage, setSelectedStage] = useState('');
  const [stageRemark, setStageRemark] = useState('');
  const [lostReason, setLostReason] = useState('');
  const [updatingStage, setUpdatingStage] = useState(false);

  const [selectedAssignee, setSelectedAssignee] = useState('');
  const [assignRemark, setAssignRemark] = useState('');
  const [assigning, setAssigning] = useState(false);

  const [newRemark, setNewRemark] = useState('');
  const [addingRemark, setAddingRemark] = useState(false);

  const [converting, setConverting] = useState(false);

  const fetchLeadDetails = useCallback(async () => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [data, empList] = await Promise.all([
        leadService.getLead(id),
        canAssign
          ? userService.listCompanyEmployees(activeCompany._id).catch(() => [])
          : Promise.resolve([])
      ]);
      setLead(data);
      setEmployees(empList);
      setSelectedStage(data.status || 'New Enquiry');
      setLostReason(data.lostReason || '');
      setSelectedAssignee(data.assignedTo ? String(data.assignedTo) : '');
    } catch (err) {
      toast.error(err.message || 'Unable to load lead details.');
      navigate(ROUTES.LEADS, { replace: true });
    } finally {
      setLoading(false);
    }
  }, [isAllCompaniesMode, activeCompany?._id, id, canAssign, navigate, toast]);

  useEffect(() => {
    fetchLeadDetails();
  }, [fetchLeadDetails]);

  const handleStageUpdate = async (e) => {
    e.preventDefault();
    if (!selectedStage || !canEdit) return;
    if (selectedStage !== lead?.status && !stageRemark.trim()) {
      toast.error('Please enter a note about what was discussed before changing stage.');
      return;
    }
    setUpdatingStage(true);
    try {
      const updated = await leadService.updateLeadStatus(id, {
        status: selectedStage,
        remark: stageRemark.trim(),
        lostReason: selectedStage === 'Lost' ? lostReason.trim() : ''
      });
      setLead(updated);
      setStageRemark('');
      notifySaved(updated);
      toast.success(`Stage moved to "${selectedStage}".`);
    } catch (err) {
      toast.error(err.message || 'Unable to update stage.');
    } finally {
      setUpdatingStage(false);
    }
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!selectedAssignee || !canAssign) {
      toast.error('Please select an executive to assign.');
      return;
    }
    setAssigning(true);
    try {
      const updated = await leadService.assignLead(id, {
        assignedTo: selectedAssignee,
        remark: assignRemark.trim()
      });
      setLead(updated);
      setSelectedStage(updated.status);
      setAssignRemark('');
      notifySaved(updated);
      toast.success('Lead assigned successfully.');
    } catch (err) {
      toast.error(err.message || 'Unable to assign lead.');
    } finally {
      setAssigning(false);
    }
  };

  const handleAddRemark = async (e) => {
    e.preventDefault();
    if (!newRemark.trim() || !canEdit) return;
    setAddingRemark(true);
    try {
      const createdActivity = await leadService.addLeadRemark(id, newRemark.trim());
      setLead((prev) => ({
        ...prev,
        activities: [createdActivity, ...(prev?.activities || [])]
      }));
      setNewRemark('');
      notifySaved();
      toast.success('Remark added to timeline.');
    } catch (err) {
      toast.error(err.message || 'Unable to add remark.');
    } finally {
      setAddingRemark(false);
    }
  };

  const handleConvert = async () => {
    if (!canConvert) return;
    setConverting(true);
    try {
      const customer = await leadService.convertLeadToCustomer(id);
      toast.success(`Converted to customer "${customer.customerName}".`);
      notifySaved(customer);
      navigate(`/customers/${customer._id}`);
    } catch (err) {
      toast.error(err.message || 'Unable to convert lead.');
    } finally {
      setConverting(false);
    }
  };

  const stageOptions = useMemo(
    () =>
      LEAD_STATUSES.map((st) => ({
        value: st,
        label: st,
        dotColor: LEAD_STATUS_COLORS[st]
      })),
    []
  );

  const employeeOptions = useMemo(
    () => [
      { value: '', label: 'Select Executive...' },
      ...employees.map((e) => ({ value: e._id, label: e.name }))
    ],
    [employees]
  );

  if (isAllCompaniesMode) {
    return (
      <div className="lead-detail-page">
        <PageHeader title="Lead Details" subtitle="Select a company to view lead details" />
        <CompanyScopePrompt moduleName="Lead Details" />
      </div>
    );
  }

  if (loading || !lead) {
    return <Loader label="Loading enquiry details & activity timeline..." />;
  }

  const linkedCustomerId = lead.customerId?._id || lead.customerId;
  const activeStageIndex = LEAD_STATUSES.indexOf(lead.status);

  return (
    <div className="lead-detail-page">
      <PageHeader
        title={`${lead.leadNumber} — ${lead.customerOrCompanyName}`}
        subtitle={`Enquiry lifecycle inside ${activeCompany?.name || 'your company'}`}
        actions={
          <div className="lead-detail-header-actions">
            <PermissionGate module={MODULES.QUOTATIONS} action="add">
              <Button
                variant="secondary"
                icon={FileText}
                onClick={() => navigate(`/quotations/new?leadId=${id}`)}
              >
                Create Quotation
              </Button>
            </PermissionGate>
            {linkedCustomerId ? (
              <Button
                variant="secondary"
                icon={CheckCircle2}
                onClick={() => navigate(`/customers/${linkedCustomerId}`)}
              >
                View Customer 360°
              </Button>
            ) : (
              canConvert && (
                <Button
                  icon={UserPlus2}
                  loading={converting}
                  onClick={handleConvert}
                >
                  Convert to Customer
                </Button>
              )
            )}
            <PermissionGate module={MODULES.LEADS} action="edit">
              <Button
                variant="secondary"
                icon={Pencil}
                onClick={() => navigate(`/leads/${id}/edit`)}
              >
                Edit Lead
              </Button>
            </PermissionGate>
            <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(ROUTES.LEADS)}>
              Back to Leads
            </Button>
          </div>
        }
      />

      {/* Hero Lead Card + 9-Stage Bar */}
      <section className="lead-hero-card">
        <div className="lead-hero-top">
          <div className="lead-hero-badges">
            <span className="lead-detail-code">{lead.leadNumber}</span>
            <LeadStatusBadge status={lead.status} />
            {lead.assignmentMode === 'AUTO' && (
              <span className="lead-detail-auto-chip">
                <Route size={11} />
                Geo Auto-Assigned
              </span>
            )}
            {lead.contactId && (
              <button
                type="button"
                className="lead-detail-contact-chip"
                onClick={() => navigate(`/contacts/${lead.contactId._id || lead.contactId}`)}
              >
                <BookUser size={11} />
                From Contact
                {lead.contactId.companyName ? `: ${lead.contactId.companyName}` : ''}
              </button>
            )}
            <span className="lead-detail-source-chip">Source: {lead.source || 'Direct'}</span>
          </div>

          <div className="lead-hero-owner">
            <UserCheck size={15} />
            <span>
              Entered By: <strong>{lead.enteredByUser?.name || lead.createdByUser?.name || 'System'}</strong> ·
              Executive: <strong>{lead.assignedToUser?.name || 'Unassigned'}</strong>
            </span>
          </div>
        </div>

        <div className="lead-hero-contact-grid">
          <span>
            <User size={14} />
            <strong>{lead.contactPerson}</strong>
          </span>
          <span>
            <Phone size={14} />
            <span>{lead.mobileNumber}</span>
          </span>
          {lead.email && (
            <span>
              <Mail size={14} />
              <span>{lead.email}</span>
            </span>
          )}
          <span>
            <MapPin size={14} />
            <span>
              {[lead.address, lead.city, lead.state].filter(Boolean).join(', ')}
            </span>
          </span>
          <span>
            <Calendar size={14} />
            <span>
              Created: <strong>{formatDate(lead.creationDate || lead.createdAt)}</strong>
              {lead.nextFollowUpDate && (
                <> · Next Follow-up: <strong>{formatDateTime(lead.nextFollowUpDate)}</strong></>
              )}
            </span>
          </span>
        </div>

        {lead.remarks && (
          <div className="lead-lost-reason-banner" style={{ background: 'rgba(239, 246, 255, 0.72)', borderColor: 'rgba(37, 99, 235, 0.2)', color: '#1e3a8a' }}>
            <strong>Lead Description:</strong> {lead.remarks}
          </div>
        )}

        {Array.isArray(lead.labelIds) && lead.labelIds.length > 0 && (
          <div className="lead-hero-labels">
            {lead.labelIds.map((lbl) => (
              <LabelTag key={lbl._id} name={lbl.name} color={lbl.color} />
            ))}
          </div>
        )}

        {lead.lostReason && lead.status === 'Lost' && (
          <div className="lead-lost-reason-banner">
            <strong>Lost Reason:</strong> {lead.lostReason}
          </div>
        )}

        {/* Visual 9-Stage Progress Track */}
        <div className="lead-stage-track" aria-label="9-stage pipeline progress">
          {LEAD_STATUSES.map((stageName, idx) => {
            const isCurrent = stageName === lead.status;
            const isPassed =
              lead.status !== 'Lost' && stageName !== 'Lost' && activeStageIndex > idx;
            return (
              <button
                key={stageName}
                type="button"
                disabled={!canEdit}
                onClick={() => canEdit && setSelectedStage(stageName)}
                className={`lead-stage-step ${isCurrent ? 'is-current' : ''} ${
                  isPassed ? 'is-passed' : ''
                } ${stageName === selectedStage ? 'is-staged' : ''}`}
              >
                <span className="lead-stage-step-num">{idx + 1}</span>
                <span>{stageName}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Two Column Action + Activity Grid */}
      <div className="lead-detail-grid">
        <div className="lead-detail-controls-col">
          {/* Stage Transition Panel */}
          {canEdit && (
            <form className="lead-action-card" onSubmit={handleStageUpdate}>
              <h3>Move Pipeline Stage</h3>
              <p>Transition this lead through the 9-stage sales pipeline with discussion notes.</p>

              <GlassSelect
                value={selectedStage}
                onChange={setSelectedStage}
                options={stageOptions}
                fullWidth
                ariaLabel="Select pipeline stage"
              />

              {selectedStage === 'Lost' && (
                <input
                  type="text"
                  className="lead-action-input"
                  value={lostReason}
                  onChange={(e) => setLostReason(e.target.value)}
                  placeholder="Lost reason (e.g. Price / Competitor / No stock)"
                />
              )}

              <input
                type="text"
                className="lead-action-input"
                value={stageRemark}
                onChange={(e) => setStageRemark(e.target.value)}
                placeholder="What was discussed? (Required when changing stage)..."
              />

              <Button
                type="submit"
                loading={updatingStage}
                disabled={selectedStage === lead.status && !stageRemark.trim()}
              >
                Update Stage
              </Button>
            </form>
          )}

          {/* Manual Reassign Panel */}
          {canAssign && (
            <form className="lead-action-card" onSubmit={handleAssignSubmit}>
              <h3>Reassign Executive</h3>
              <p>Override manual or geo-routed executive ownership inside this company.</p>

              <GlassSelect
                icon={UserCheck}
                value={selectedAssignee}
                onChange={setSelectedAssignee}
                options={employeeOptions}
                fullWidth
                ariaLabel="Assign executive"
              />

              <input
                type="text"
                className="lead-action-input"
                value={assignRemark}
                onChange={(e) => setAssignRemark(e.target.value)}
                placeholder="Handoff remark (optional)..."
              />

              <Button type="submit" variant="secondary" loading={assigning}>
                Assign Lead
              </Button>
            </form>
          )}
        </div>

        {/* Right: Remarks & Activity Timeline */}
        <section className="lead-timeline-card">
          <div className="lead-timeline-head">
            <h3>Remarks & Activity Timeline</h3>
            <span>{lead.activities?.length || 0} events</span>
          </div>

          {canEdit && (
            <form className="lead-remark-composer" onSubmit={handleAddRemark}>
              <MessageSquarePlus size={16} className="lead-remark-icon" />
              <input
                type="text"
                value={newRemark}
                onChange={(e) => setNewRemark(e.target.value)}
                placeholder="Log a call summary, buyer feedback, or price discussion..."
              />
              <Button
                type="submit"
                size="sm"
                icon={Send}
                loading={addingRemark}
                disabled={!newRemark.trim()}
              >
                Add Note
              </Button>
            </form>
          )}

          <div className="lead-timeline-list">
            {(lead.activities || []).map((act) => (
              <article key={act._id} className="lead-timeline-item">
                <span className="lead-timeline-dot" />
                <div className="lead-timeline-content">
                  <div className="lead-timeline-meta">
                    <span className="lead-timeline-type">{act.activityType}</span>
                    <strong>{act.performedByName || 'System'}</strong>
                    <span className="lead-timeline-time">{formatDateTime(act.createdAt)}</span>
                  </div>

                  {(act.previousValue || act.newValue) && (
                    <div className="lead-timeline-diff">
                      {act.previousValue && <span>{act.previousValue}</span>}
                      {act.previousValue && act.newValue && <ArrowRight size={12} />}
                      {act.newValue && <strong>{act.newValue}</strong>}
                    </div>
                  )}

                  {act.remark && <p className="lead-timeline-remark">{act.remark}</p>}
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

