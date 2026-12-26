import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  GitBranch,
  Kanban,
  ListChecks,
  MapPin,
  Phone,
  Plus,
  RotateCcw,
  Save,
  Target,
  UserCheck,
  Users,
  X
} from 'lucide-react';
import FollowUpCalendarView from '../../components/followups/FollowUpCalendarView.jsx';
import FollowUpCard, { STATUS_BADGE_MAP } from '../../components/followups/FollowUpCard.jsx';
import WhatsAppQuickMessageModal from '../../components/whatsapp/WhatsAppQuickMessageModal.jsx';
import { WA_TEMPLATE_CATEGORIES } from '../../utils/whatsappTemplates.js';
import Button from '../../components/common/Button.jsx';
import CompanyScopePrompt from '../../components/common/CompanyScopePrompt.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import GlassSelect from '../../components/common/GlassSelect.jsx';
import Loader from '../../components/common/Loader.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import FormField from '../../components/forms/FormField.jsx';
import FormInput from '../../components/forms/FormInput.jsx';
import FormSelect from '../../components/forms/FormSelect.jsx';
import FormTextarea from '../../components/forms/FormTextarea.jsx';
import VerticalForm, { VerticalFormSection } from '../../components/forms/VerticalForm.jsx';
import LeadStatusBadge from '../../components/leads/LeadStatusBadge.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import PermissionGate from '../../components/layout/PermissionGate.jsx';
import {
  FOLLOWUP_STATUSES,
  LEAD_STATUSES,
  LEAD_STATUS_COLORS,
  ROLES
} from '../../config/constants.js';
import { MODULES } from '../../config/permissions.js';
import { ROUTES } from '../../config/routes.js';
import { useAuth } from '../../hooks/useAuth.js';
import { usePageScope } from '../../hooks/usePageScope.js';
import { usePermission } from '../../hooks/usePermission.js';
import { useToast } from '../../hooks/useToast.js';
import { customerService } from '../../services/customerService.js';
import { followUpService } from '../../services/followUpService.js';
import { leadService } from '../../services/leadService.js';
import { userService } from '../../services/userService.js';
import './FollowUpsPage.css';

const BUCKET_TABS = [
  { key: '', label: 'All Scheduled' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'today', label: 'Today' },
  { key: 'upcoming', label: 'Upcoming' }
];

function getIstTodayKey() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

function toLocalDateTimeInput(dateInput) {
  const dt = dateInput ? new Date(dateInput) : new Date(Date.now() + 60 * 60 * 1000);
  if (Number.isNaN(dt.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(
    dt.getHours()
  )}:${pad(dt.getMinutes())}`;
}

function buildDateTimeOnDateKey(dateKey) {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    return toLocalDateTimeInput();
  }
  return `${dateKey}T10:30`;
}

const createEmptyForm = (dateTimeOverride = '') => ({
  targetType: 'lead',
  leadId: '',
  customerId: '',
  scheduledAt: dateTimeOverride || toLocalDateTimeInput(),
  assignedTo: '',
  reminderNote: '',
  leadStatus: '',
  lostReason: '',
  status: 'PENDING',
  outcomeRemarks: ''
});

export default function FollowUpsPage() {
  const { searchParams, setSearchParams, navigate, notifySaved, activeCompany, isAllCompaniesMode } =
    usePageScope();
  const activeView = searchParams.get('view') === 'calendar' ? 'calendar' : 'list';
  const initialLeadId = searchParams.get('leadId') || '';
  const initialEditId = searchParams.get('editId') || '';
  const initialCompleteId = searchParams.get('completeId') || '';

  const { user: actor } = useAuth();
  const { can } = usePermission();
  const toast = useToast();

  const isSalesEmployee = actor?.role === ROLES.SALES_EMPLOYEE;
  const canAdd = can(MODULES.FOLLOW_UPS, 'add');
  const canEdit = can(MODULES.FOLLOW_UPS, 'edit');
  const canDelete = can(MODULES.FOLLOW_UPS, 'delete');
  const canEditLeads = can(MODULES.LEADS, 'edit');

  const [followUps, setFollowUps] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [calendarMonth, setCalendarMonth] = useState(() => getIstTodayKey().slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(() => getIstTodayKey());
  const [calendarData, setCalendarData] = useState(null);
  const [calendarLoading, setCalendarLoading] = useState(false);

  const [leads, setLeads] = useState([]);
  const [preloadedLead, setPreloadedLead] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [handledLeadParam, setHandledLeadParam] = useState('');
  const [handledEditId, setHandledEditId] = useState('');

  const [bucket, setBucket] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [assignedFilter, setAssignedFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [pipelineCounts, setPipelineCounts] = useState({});
  const [page, setPage] = useState(1);

  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(createEmptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [calendarFormOpen, setCalendarFormOpen] = useState(false);

  const [completeTarget, setCompleteTarget] = useState(null);
  const [completeRemark, setCompleteRemark] = useState('');
  const [completeLeadStatus, setCompleteLeadStatus] = useState('');
  const [completeLostReason, setCompleteLostReason] = useState('');
  const [completing, setCompleting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [whatsAppFollowUp, setWhatsAppFollowUp] = useState(null);

  const switchView = (nextView) => {
    const nextParams = new URLSearchParams(searchParams);
    if (nextView === 'calendar') {
      nextParams.set('view', 'calendar');
    } else {
      nextParams.delete('view');
    }
    setSearchParams(nextParams, { replace: true });
    setCalendarFormOpen(false);
  };

  const canEditLeadStageForLead = useCallback(
    (leadObj) => {
      if (!canEditLeads || !leadObj) return false;
      if (!isSalesEmployee) return true;
      return String(leadObj.assignedTo || '') === String(actor?._id || '');
    },
    [canEditLeads, isSalesEmployee, actor?._id]
  );

  // Load company-scoped leads, customers, and team options
  const loadCompanyRefs = useCallback(async () => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setLeads([]);
      setCustomers([]);
      setEmployees([]);
      return;
    }

    try {
      const [leadData, custData, empList] = await Promise.all([
        leadService.listLeads({ page: 1, limit: 250 }).catch(() => ({ items: [] })),
        customerService.listCustomers({ page: 1, limit: 250 }).catch(() => ({ items: [] })),
        isSalesEmployee
          ? Promise.resolve([])
          : userService.listCompanyEmployees(activeCompany._id).catch(() => [])
      ]);
      setLeads(leadData.items || []);
      setCustomers(custData.items || []);
      setEmployees(empList || []);
    } catch {
      // Non-blocking reference fetch
    }
  }, [activeCompany?._id, isAllCompaniesMode, isSalesEmployee]);

  useEffect(() => {
    loadCompanyRefs();
  }, [loadCompanyRefs]);

  useEffect(() => {
    if (!initialLeadId || !activeCompany?._id || isAllCompaniesMode) {
      setPreloadedLead(null);
      return;
    }
    const matched = leads.find((l) => String(l._id) === String(initialLeadId));
    if (matched) {
      setPreloadedLead(matched);
      if (handledLeadParam !== initialLeadId) {
        setHandledLeadParam(initialLeadId);
        setEntityFilter(`lead:${matched._id}`);
        setForm((prev) => ({
          ...prev,
          targetType: 'lead',
          leadId: matched._id,
          leadStatus: matched.status || prev.leadStatus,
          assignedTo:
            !isSalesEmployee && matched.assignedTo ? String(matched.assignedTo) : prev.assignedTo
        }));
      }
      return;
    }

    if (handledLeadParam === initialLeadId) return;
    let active = true;
    leadService
      .getLead(initialLeadId)
      .then((fetched) => {
        if (!active || !fetched) return;
        setPreloadedLead(fetched);
        setHandledLeadParam(initialLeadId);
        setEntityFilter(`lead:${fetched._id}`);
        setForm((prev) => ({
          ...prev,
          targetType: 'lead',
          leadId: fetched._id,
          leadStatus: fetched.status || prev.leadStatus,
          assignedTo:
            !isSalesEmployee && fetched.assignedTo ? String(fetched.assignedTo) : prev.assignedTo
        }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [initialLeadId, leads, handledLeadParam, activeCompany?._id, isAllCompaniesMode, isSalesEmployee]);

  // Reset all state cleanly when active company switches
  useEffect(() => {
    const todayKey = getIstTodayKey();
    setPage(1);
    setBucket('');
    setStatusFilter('');
    setAssignedFilter('');
    setEntityFilter('');
    setStageFilter('');
    setPipelineCounts({});
    setEditingItem(null);
    setCalendarFormOpen(false);
    setCompleteTarget(null);
    setDeleteTarget(null);
    setCalendarData(null);
    setCalendarMonth(todayKey.slice(0, 7));
    setSelectedDate(todayKey);
    setForm(createEmptyForm());
    setErrors({});
  }, [activeCompany?._id]);

  useEffect(() => {
    setPage(1);
  }, [bucket, statusFilter, assignedFilter, entityFilter, stageFilter]);

  const fetchPipelineCounts = useCallback(async () => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setPipelineCounts({});
      return;
    }
    try {
      const params = {};
      if (!isSalesEmployee && assignedFilter) params.assignedTo = assignedFilter;
      const data = await leadService.getLeadPipeline(params);
      const nextCounts = {};
      for (const st of LEAD_STATUSES) {
        nextCounts[st] = Array.isArray(data?.[st]) ? data[st].length : 0;
      }
      setPipelineCounts(nextCounts);
    } catch {
      // Non-blocking stage summary
    }
  }, [isAllCompaniesMode, activeCompany?._id, isSalesEmployee, assignedFilter]);

  const fetchFollowUps = useCallback(async () => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setFollowUps([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const params = { page, limit: 15 };
      if (bucket) params.bucket = bucket;
      else if (statusFilter) params.status = statusFilter;
      if (!isSalesEmployee && assignedFilter) params.assignedTo = assignedFilter;
      if (stageFilter) params.leadStage = stageFilter;
      if (entityFilter.startsWith('lead:')) {
        params.leadId = entityFilter.slice(5);
      } else if (entityFilter.startsWith('customer:')) {
        params.customerId = entityFilter.slice(9);
      }

      const data = await followUpService.listFollowUps(params);
      setFollowUps(data.items);
      setMeta(data.meta || { total: 0, page: 1, limit: 15, totalPages: 1 });
    } catch (err) {
      toast.error(err.message || 'Unable to load follow-ups.');
    } finally {
      setLoading(false);
    }
  }, [
    isAllCompaniesMode,
    activeCompany?._id,
    page,
    bucket,
    statusFilter,
    isSalesEmployee,
    assignedFilter,
    stageFilter,
    entityFilter,
    toast
  ]);

  const fetchCalendarData = useCallback(async () => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setCalendarData(null);
      setCalendarLoading(false);
      return;
    }

    setCalendarLoading(true);
    try {
      const params = { month: calendarMonth };
      if (!isSalesEmployee && assignedFilter) params.assignedTo = assignedFilter;
      if (entityFilter.startsWith('lead:')) {
        params.leadId = entityFilter.slice(5);
      } else if (entityFilter.startsWith('customer:')) {
        params.customerId = entityFilter.slice(9);
      }
      const data = await followUpService.getCalendarSummary(params);
      setCalendarData(data);
    } catch (err) {
      toast.error(err.message || 'Unable to load follow-up calendar.');
    } finally {
      setCalendarLoading(false);
    }
  }, [
    isAllCompaniesMode,
    activeCompany?._id,
    calendarMonth,
    isSalesEmployee,
    assignedFilter,
    entityFilter,
    toast
  ]);

  useEffect(() => {
    fetchFollowUps();
  }, [fetchFollowUps]);

  useEffect(() => {
    fetchPipelineCounts();
  }, [fetchPipelineCounts]);

  useEffect(() => {
    fetchCalendarData();
  }, [fetchCalendarData]);

  const refreshAll = useCallback(() => {
    fetchFollowUps();
    fetchCalendarData();
    fetchPipelineCounts();
    loadCompanyRefs();
    if (initialLeadId) {
      leadService
        .getLead(initialLeadId)
        .then((fetched) => fetched && setPreloadedLead(fetched))
        .catch(() => {});
    }
  }, [fetchFollowUps, fetchCalendarData, loadCompanyRefs, initialLeadId]);

  const startCreate = (dateKeyOverride = '') => {
    setEditingItem(null);
    setForm(
      createEmptyForm(dateKeyOverride ? buildDateTimeOnDateKey(dateKeyOverride) : '')
    );
    setErrors({});
  };

  const startEdit = (item) => {
    setEditingItem(item);
    const hasLead = Boolean(item.leadId);
    const leadObj = item.leadId && typeof item.leadId === 'object' ? item.leadId : null;

    setForm({
      targetType: hasLead ? 'lead' : 'customer',
      leadId: leadObj?._id || item.leadId || '',
      customerId: item.customerId?._id || item.customerId || '',
      scheduledAt: toLocalDateTimeInput(item.scheduledAt),
      assignedTo: item.assignedTo ? String(item.assignedTo) : '',
      reminderNote: item.reminderNote || '',
      leadStatus: leadObj?.status || '',
      lostReason: '',
      status: item.status || 'PENDING',
      outcomeRemarks: item.outcomeRemarks || ''
    });
    setErrors({});
    if (activeView === 'calendar') {
      setCalendarFormOpen(true);
    }
  };

  const handleScheduleOnDate = (dateKey) => {
    startCreate(dateKey);
    setCalendarFormOpen(true);
  };

  const handleSelectLeadInForm = (event) => {
    const nextLeadId = event.target.value;
    const matchedLead = leads.find((l) => String(l._id) === String(nextLeadId));

    setForm((prev) => ({
      ...prev,
      leadId: nextLeadId,
      leadStatus: matchedLead?.status || '',
      lostReason: '',
      assignedTo:
        !editingItem && !isSalesEmployee && !prev.assignedTo && matchedLead?.assignedTo
          ? String(matchedLead.assignedTo)
          : prev.assignedTo
    }));
    setEntityFilter(nextLeadId ? `lead:${nextLeadId}` : '');
    if (errors.leadId) setErrors((prev) => ({ ...prev, leadId: '' }));
  };

  const handleSelectCustomerInForm = (event) => {
    const nextCustId = event.target.value;
    setForm((prev) => ({ ...prev, customerId: nextCustId }));
    setEntityFilter(nextCustId ? `customer:${nextCustId}` : '');
    if (errors.customerId) setErrors((prev) => ({ ...prev, customerId: '' }));
  };

  const handleField = (field) => (event) => {
    const value = event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  const selectedLeadObj = useMemo(() => {
    if (form.targetType !== 'lead') return null;
    if (editingItem?.leadId && typeof editingItem.leadId === 'object') {
      return editingItem.leadId;
    }
    return (
      leads.find((l) => String(l._id) === String(form.leadId)) ||
      (preloadedLead && String(preloadedLead._id) === String(form.leadId) ? preloadedLead : null)
    );
  }, [form.targetType, form.leadId, leads, editingItem, preloadedLead]);

  const selectedCustomerObj = useMemo(() => {
    if (form.targetType !== 'customer') return null;
    if (editingItem?.customerId && typeof editingItem.customerId === 'object') {
      return editingItem.customerId;
    }
    return customers.find((c) => String(c._id) === String(form.customerId)) || null;
  }, [form.targetType, form.customerId, customers, editingItem]);

  const validate = () => {
    const next = {};
    if (!editingItem) {
      if (form.targetType === 'lead' && !form.leadId) {
        next.leadId = 'Please select a lead.';
      }
      if (form.targetType === 'customer' && !form.customerId) {
        next.customerId = 'Please select a customer.';
      }
    }
    if (!form.scheduledAt) {
      next.scheduledAt = 'Date & time is required.';
    }
    if (!form.reminderNote.trim() || form.reminderNote.trim().length < 2) {
      next.reminderNote = 'Reminder note is required (min 2 chars).';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      const isoDate = new Date(form.scheduledAt).toISOString();
      const canSyncStage =
        form.targetType === 'lead' &&
        form.leadStatus &&
        selectedLeadObj &&
        canEditLeadStageForLead(selectedLeadObj) &&
        form.leadStatus !== selectedLeadObj.status;

      if (editingItem) {
        const payload = {
          scheduledAt: isoDate,
          reminderNote: form.reminderNote.trim(),
          status: form.status,
          outcomeRemarks: form.outcomeRemarks.trim()
        };
        if (!isSalesEmployee && form.assignedTo) {
          payload.assignedTo = form.assignedTo;
        }
        if (canSyncStage) {
          payload.leadStatus = form.leadStatus;
          if (form.leadStatus === 'Lost' && form.lostReason.trim()) {
            payload.lostReason = form.lostReason.trim();
          }
        }
        await followUpService.updateFollowUp(editingItem._id, payload);
        toast.success(
          canSyncStage
            ? `Follow-up updated & Lead moved to "${form.leadStatus}".`
            : 'Follow-up updated.'
        );
        startCreate();
      } else {
        const payload = {
          leadId: form.targetType === 'lead' ? form.leadId : null,
          customerId: form.targetType === 'customer' ? form.customerId : null,
          scheduledAt: isoDate,
          reminderNote: form.reminderNote.trim()
        };
        if (!isSalesEmployee && form.assignedTo) {
          payload.assignedTo = form.assignedTo;
        }
        if (canSyncStage) {
          payload.leadStatus = form.leadStatus;
          if (form.leadStatus === 'Lost' && form.lostReason.trim()) {
            payload.lostReason = form.lostReason.trim();
          }
        }
        await followUpService.createFollowUp(payload);
        toast.success(
          canSyncStage
            ? `Follow-up scheduled & Lead moved to "${form.leadStatus}".`
            : 'Follow-up scheduled.'
        );
        startCreate();
      }
      setCalendarFormOpen(false);
      notifySaved();
      refreshAll();
    } catch (err) {
      toast.error(err.message || 'Unable to save follow-up.');
    } finally {
      setSaving(false);
    }
  };

  const [handledCompleteId, setHandledCompleteId] = useState('');

  const handleOpenCompleteModal = (item) => {
    const leadObj = item.leadId && typeof item.leadId === 'object' ? item.leadId : null;
    setCompleteTarget(item);
    setCompleteRemark('');
    setCompleteLeadStatus(leadObj?.status || '');
    setCompleteLostReason('');
  };

  useEffect(() => {
    if (!initialCompleteId || handledCompleteId === initialCompleteId || followUps.length === 0) {
      return;
    }
    const found = followUps.find((f) => String(f._id) === String(initialCompleteId));
    if (found && found.status === 'PENDING') {
      setHandledCompleteId(initialCompleteId);
      handleOpenCompleteModal(found);
    }
  }, [initialCompleteId, handledCompleteId, followUps]);

  useEffect(() => {
    if (!initialEditId || handledEditId === initialEditId || followUps.length === 0) {
      return;
    }
    const found = followUps.find((f) => String(f._id) === String(initialEditId));
    if (found) {
      setHandledEditId(initialEditId);
      startEdit(found);
    }
  }, [initialEditId, handledEditId, followUps]);

  const handleConfirmComplete = async (e) => {
    e.preventDefault();
    if (!completeTarget || !completeRemark.trim()) {
      toast.error('Please enter an outcome remark before completing.');
      return;
    }

    const leadObj =
      completeTarget.leadId && typeof completeTarget.leadId === 'object'
        ? completeTarget.leadId
        : null;
    const stageChanged =
      leadObj &&
      completeLeadStatus &&
      completeLeadStatus !== leadObj.status &&
      canEditLeadStageForLead(leadObj);

    setCompleting(true);
    try {
      const body = { outcomeRemarks: completeRemark.trim() };
      if (stageChanged) {
        body.leadStatus = completeLeadStatus;
        if (completeLeadStatus === 'Lost' && completeLostReason.trim()) {
          body.lostReason = completeLostReason.trim();
        }
      }
      await followUpService.completeFollowUp(completeTarget._id, body);
      toast.success(
        stageChanged
          ? `Follow-up completed & Lead moved to "${completeLeadStatus}".`
          : 'Follow-up marked completed and logged to timeline.'
      );
      setCompleteTarget(null);
      setCompleteRemark('');
      setCompleteLeadStatus('');
      setCompleteLostReason('');
      notifySaved();
      refreshAll();
    } catch (err) {
      toast.error(err.message || 'Unable to complete follow-up.');
    } finally {
      setCompleting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await followUpService.deleteFollowUp(deleteTarget._id);
      toast.success('Follow-up deleted.');
      if (editingItem?._id === deleteTarget._id) startCreate();
      setDeleteTarget(null);
      notifySaved();
      refreshAll();
    } catch (err) {
      toast.error(err.message || 'Unable to delete follow-up.');
    } finally {
      setDeleting(false);
    }
  };

  const leadOptions = useMemo(
    () =>
      leads.map((l) => ({
        value: l._id,
        label: `${l.leadNumber} · ${l.customerOrCompanyName} (${l.contactPerson})`,
        badge: l.status
      })),
    [leads]
  );

  const entityFilterOptions = useMemo(
    () => [
      { value: '', label: 'All Leads & Customers' },
      ...leads.map((l) => ({
        value: `lead:${l._id}`,
        label: `${l.leadNumber} · ${l.customerOrCompanyName}`
      })),
      ...customers.map((c) => ({
        value: `customer:${c._id}`,
        label: `Customer · ${c.customerName}`
      }))
    ],
    [leads, customers]
  );

  const activeEntityLabel = useMemo(() => {
    if (!entityFilter) return '';
    const match = entityFilterOptions.find((o) => o.value === entityFilter);
    return match?.label || '';
  }, [entityFilter, entityFilterOptions]);

  const groupedFollowUps = useMemo(() => {
    const groupsMap = new Map();
    for (const item of followUps) {
      const leadObj = item.leadId && typeof item.leadId === 'object' ? item.leadId : null;
      const custObj =
        item.customerId && typeof item.customerId === 'object' ? item.customerId : null;

      const key = leadObj
        ? `lead:${leadObj._id}`
        : custObj
        ? `customer:${custObj._id}`
        : `other:${item._id}`;

      if (!groupsMap.has(key)) {
        groupsMap.set(key, {
          key,
          type: leadObj ? 'lead' : custObj ? 'customer' : 'other',
          leadObj,
          custObj,
          title: leadObj
            ? `${leadObj.leadNumber} · ${leadObj.customerOrCompanyName}`
            : custObj
            ? custObj.customerName
            : 'Follow-up Reminder',
          subtitle: leadObj
            ? [leadObj.contactPerson, leadObj.mobileNumber, leadObj.city].filter(Boolean).join(' · ')
            : custObj
            ? [custObj.contactPerson, custObj.mobileNumber, custObj.city].filter(Boolean).join(' · ')
            : '',
          items: []
        });
      }
      groupsMap.get(key).items.push(item);
    }
    return [...groupsMap.values()];
  }, [followUps]);

  const customerOptions = useMemo(
    () =>
      customers.map((c) => ({
        value: c._id,
        label: `${c.customerName} (${c.contactPerson})`
      })),
    [customers]
  );

  const employeeOptions = useMemo(
    () => [
      { value: '', label: 'Assign to Me (Default)' },
      ...employees.map((e) => ({ value: e._id, label: e.name }))
    ],
    [employees]
  );

  const filterEmployeeOptions = useMemo(
    () => [
      { value: '', label: 'All Executives' },
      ...employees.map((e) => ({ value: e._id, label: e.name }))
    ],
    [employees]
  );

  const statusFilterOptions = [
    { value: '', label: 'All Statuses' },
    ...FOLLOWUP_STATUSES.map((st) => ({
      value: st,
      label: STATUS_BADGE_MAP[st]?.label || st,
      dotColor: STATUS_BADGE_MAP[st]?.dotColor
    }))
  ];

  const pipelineStageOptions = useMemo(
    () =>
      LEAD_STATUSES.map((st) => ({
        value: st,
        label: st,
        dotColor: LEAD_STATUS_COLORS[st]
      })),
    []
  );

  const todayTotalCount = useMemo(
    () =>
      (calendarData?.todayEmployeeCounts || []).reduce((sum, emp) => sum + emp.total, 0),
    [calendarData?.todayEmployeeCounts]
  );

  const showEditor = editingItem ? canEdit : canAdd;
  const hasFilters = Boolean(bucket || statusFilter || assignedFilter || entityFilter || stageFilter);

  const renderFormSection = (inModal = false) => (
    <VerticalForm onSubmit={handleSubmit}>
      <VerticalFormSection
        step={editingItem ? 'Edit' : 'New'}
        title={editingItem ? 'Update / Reschedule' : 'Schedule Follow-up'}
        description={`Company-scoped to ${activeCompany?.name || 'active company'}.`}
      >
        {!editingItem && (
          <div className="followup-target-tabs" role="group" aria-label="Target type">
            <button
              type="button"
              className={`followup-target-tab ${form.targetType === 'lead' ? 'is-active' : ''}`}
              onClick={() => {
                setForm((prev) => ({
                  ...prev,
                  targetType: 'lead',
                  customerId: '',
                  leadStatus: ''
                }));
                setErrors({});
              }}
            >
              <Target size={14} />
              <span>For Lead</span>
            </button>
            <button
              type="button"
              className={`followup-target-tab ${
                form.targetType === 'customer' ? 'is-active' : ''
              }`}
              onClick={() => {
                setForm((prev) => ({
                  ...prev,
                  targetType: 'customer',
                  leadId: '',
                  leadStatus: ''
                }));
                setErrors({});
              }}
            >
              <Users size={14} />
              <span>For Customer</span>
            </button>
          </div>
        )}

        {!editingItem && form.targetType === 'lead' && (
          <FormSelect
            name="leadId"
            label="Select Lead"
            icon={Target}
            value={form.leadId}
            onChange={handleSelectLeadInForm}
            options={leadOptions}
            placeholder="Choose company lead..."
            required
            error={errors.leadId}
          />
        )}

        {!editingItem && form.targetType === 'customer' && (
          <FormSelect
            name="customerId"
            label="Select Customer"
            icon={Users}
            value={form.customerId}
            onChange={handleSelectCustomerInForm}
            options={customerOptions}
            placeholder="Choose customer profile..."
            required
            error={errors.customerId}
          />
        )}

        {selectedLeadObj && (
          <div className="followup-context-card">
            <div className="followup-context-head">
              <strong>
                {selectedLeadObj.leadNumber} · {selectedLeadObj.customerOrCompanyName}
              </strong>
              <LeadStatusBadge status={selectedLeadObj.status} />
            </div>
            <div className="followup-context-meta">
              <span>
                <Phone size={12} /> {selectedLeadObj.contactPerson} ·{' '}
                {selectedLeadObj.mobileNumber}
              </span>
              {(selectedLeadObj.city || selectedLeadObj.state) && (
                <span>
                  <MapPin size={12} />{' '}
                  {[selectedLeadObj.city, selectedLeadObj.state].filter(Boolean).join(', ')}
                </span>
              )}
            </div>
          </div>
        )}

        {selectedCustomerObj && (
          <div className="followup-context-card is-customer">
            <div className="followup-context-head">
              <strong>{selectedCustomerObj.customerName}</strong>
              <span className="followup-context-tag">Customer</span>
            </div>
            <div className="followup-context-meta">
              <span>
                <Phone size={12} /> {selectedCustomerObj.contactPerson} ·{' '}
                {selectedCustomerObj.mobileNumber}
              </span>
              {(selectedCustomerObj.city || selectedCustomerObj.state) && (
                <span>
                  <MapPin size={12} />{' '}
                  {[selectedCustomerObj.city, selectedCustomerObj.state]
                    .filter(Boolean)
                    .join(', ')}
                </span>
              )}
            </div>
          </div>
        )}

        {selectedLeadObj && canEditLeadStageForLead(selectedLeadObj) && (
          <div className="followup-stage-selector-block">
            <div className="followup-stage-selector-head">
              <span>Lead Pipeline Stage (9-Stage Progress)</span>
              <strong>Current: {selectedLeadObj.status}</strong>
            </div>
            <div className="followup-stage-grid" role="group" aria-label="Select Lead Pipeline Stage">
              {LEAD_STATUSES.map((st, idx) => {
                const currentIdx = LEAD_STATUSES.indexOf(selectedLeadObj.status);
                const selectedVal = form.leadStatus || selectedLeadObj.status;
                const isSelected = selectedVal === st;
                const isPassed =
                  selectedLeadObj.status !== 'Lost' && st !== 'Lost' && currentIdx > idx;
                return (
                  <button
                    key={st}
                    type="button"
                    className={`followup-stage-pill ${isSelected ? 'is-selected' : ''} ${
                      isPassed ? 'is-passed' : ''
                    }`}
                    onClick={() => setForm((prev) => ({ ...prev, leadStatus: st }))}
                  >
                    <span className="followup-stage-pill-num">{idx + 1}</span>
                    <span>{st}</span>
                  </button>
                );
              })}
            </div>
            <FormSelect
              name="leadStatus"
              label="Selected Pipeline Stage"
              icon={GitBranch}
              value={form.leadStatus || selectedLeadObj.status}
              onChange={handleField('leadStatus')}
              options={pipelineStageOptions}
            />
          </div>
        )}

        {selectedLeadObj && form.leadStatus === 'Lost' && form.leadStatus !== selectedLeadObj.status && (
          <FormInput
            name="lostReason"
            label="Lost Reason"
            value={form.lostReason}
            onChange={handleField('lostReason')}
            placeholder="Reason for marking Lead Lost"
          />
        )}

        <FormField
          label="Scheduled Date & Time"
          htmlFor={inModal ? 'followup-scheduled-at-modal' : 'followup-scheduled-at'}
          required
          error={errors.scheduledAt}
        >
          <input
            id={inModal ? 'followup-scheduled-at-modal' : 'followup-scheduled-at'}
            type="datetime-local"
            value={form.scheduledAt}
            onChange={handleField('scheduledAt')}
            className={`followup-datetime-input ${errors.scheduledAt ? 'is-error' : ''}`}
          />
        </FormField>

        {!isSalesEmployee && (
          <FormSelect
            name="assignedTo"
            label="Assigned Executive"
            icon={UserCheck}
            value={form.assignedTo}
            onChange={handleField('assignedTo')}
            options={employeeOptions}
          />
        )}

        <FormTextarea
          name="reminderNote"
          label="Reminder Note"
          value={form.reminderNote}
          onChange={handleField('reminderNote')}
          placeholder="e.g. Call to confirm revised quotation rates & delivery date"
          rows={3}
          required
          error={errors.reminderNote}
        />

        {editingItem && (
          <>
            <FormSelect
              name="status"
              label="Follow-up Status"
              value={form.status}
              onChange={handleField('status')}
              options={FOLLOWUP_STATUSES}
              required
            />
            <FormTextarea
              name="outcomeRemarks"
              label="Outcome Remarks"
              value={form.outcomeRemarks}
              onChange={handleField('outcomeRemarks')}
              placeholder="Discussion notes or closure summary"
              rows={2}
            />
          </>
        )}

        <div className="followup-form-actions">
          {(editingItem || inModal) && (
            <Button
              variant="secondary"
              icon={X}
              onClick={() => {
                startCreate();
                setCalendarFormOpen(false);
              }}
            >
              Cancel
            </Button>
          )}
          <Button type="submit" icon={editingItem ? Save : Plus} loading={saving}>
            {editingItem ? 'Save Follow-up' : 'Schedule Reminder'}
          </Button>
        </div>
      </VerticalFormSection>
    </VerticalForm>
  );

  const completeLeadObj =
    completeTarget?.leadId && typeof completeTarget.leadId === 'object'
      ? completeTarget.leadId
      : null;

  return (
    <div className="followups-page">
      <PageHeader
        title="Follow-up Management"
        subtitle={
          isAllCompaniesMode
            ? 'Calls, meetings & scheduled buyer reminders'
            : `Track reminders, update Lead Pipeline stages & view employee schedule in ${
                activeCompany?.name || 'your company'
              }`
        }
        actions={
          !isAllCompaniesMode && (
            <div className="followups-header-actions">
              {canAdd && (
                <Button
                  icon={Plus}
                  onClick={() => {
                    startCreate();
                    setCalendarFormOpen(true);
                  }}
                >
                  Schedule Follow-up
                </Button>
              )}
              <PermissionGate module={MODULES.LEADS} action="view">
                <Button
                  variant="secondary"
                  icon={Kanban}
                  onClick={() => navigate(ROUTES.LEADS)}
                >
                  Lead Management
                </Button>
              </PermissionGate>
            </div>
          )
        }
      />

      {isAllCompaniesMode ? (
        <CompanyScopePrompt
          moduleName="Follow-up Management"
          description="Follow-ups, Lead pipeline sync, and employee schedules belong to each company’s isolated database. Select a company below."
        />
      ) : (
        <>
          {/* Top Sub-Navbar: Switch cleanly between Queue and Employee Calendar */}
          <nav className="followups-subnav" aria-label="Follow-up view switcher">
            <div className="followups-subnav-tabs">
              <button
                type="button"
                className={`followups-subnav-tab ${
                  activeView === 'list' ? 'is-active' : ''
                }`}
                onClick={() => switchView('list')}
              >
                <ListChecks size={16} />
                <span>Follow-up Queue</span>
                <span className="followups-subnav-badge">{meta.total}</span>
              </button>

              <button
                type="button"
                className={`followups-subnav-tab ${
                  activeView === 'calendar' ? 'is-active' : ''
                }`}
                onClick={() => switchView('calendar')}
              >
                <CalendarDays size={16} />
                <span>Employee Calendar</span>
                <span className="followups-subnav-badge is-today">
                  Today: {todayTotalCount}
                </span>
              </button>
            </div>

            {activeView === 'calendar' && canAdd && (
              <Button
                size="sm"
                icon={Plus}
                onClick={() => handleScheduleOnDate(selectedDate)}
              >
                Schedule on {selectedDate}
              </Button>
            )}
          </nav>

          {activeView === 'calendar' ? (
            <FollowUpCalendarView
              month={calendarMonth}
              onMonthChange={setCalendarMonth}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              calendarData={calendarData}
              loading={calendarLoading}
              employees={employees}
              assignedFilter={assignedFilter}
              onChangeAssignedFilter={setAssignedFilter}
              isSalesEmployee={isSalesEmployee}
              canAdd={canAdd}
              canEdit={canEdit}
              canDelete={canDelete}
              editingId={editingItem?._id || ''}
              onScheduleOnDate={handleScheduleOnDate}
              onComplete={handleOpenCompleteModal}
              onEdit={startEdit}
              onDelete={setDeleteTarget}
              onNavigateLead={(leadId) => navigate(`/leads/${leadId}`)}
              onNavigateCustomer={(custId) => navigate(`/customers/${custId}`)}
            />
          ) : (
            <div className="followups-workspace">
              <section className="followups-list-col">
                <div className="followups-stage-bar" role="group" aria-label="Filter by Lead Pipeline Stage">
                  {LEAD_STATUSES.map((stage) => {
                    const count = pipelineCounts[stage] ?? 0;
                    const active = stageFilter === stage;
                    const color = LEAD_STATUS_COLORS[stage] || '#2563EB';
                    return (
                      <button
                        key={stage}
                        type="button"
                        className={`followups-stage-pill ${active ? 'is-active' : ''}`}
                        style={{ '--stage-color': color }}
                        onClick={() => setStageFilter((prev) => (prev === stage ? '' : stage))}
                      >
                        <span
                          className="followups-stage-dot"
                          style={{ backgroundColor: color }}
                        />
                        <span className="followups-stage-name">{stage}</span>
                        <span className="followups-stage-count">{count}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="followups-toolbar-card">
                  <div className="followups-bucket-tabs" role="tablist">
                    {BUCKET_TABS.map((tab) => (
                      <button
                        key={tab.key || 'all'}
                        type="button"
                        role="tab"
                        aria-selected={bucket === tab.key}
                        className={`followup-bucket-btn ${
                          bucket === tab.key ? 'is-active' : ''
                        } ${tab.key === 'overdue' ? 'is-overdue-tab' : ''}`}
                        onClick={() => {
                          setBucket(tab.key);
                          if (tab.key) setStatusFilter('');
                        }}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="followups-toolbar-filters">
                    <GlassSelect
                      icon={Target}
                      value={entityFilter}
                      onChange={setEntityFilter}
                      options={entityFilterOptions}
                      ariaLabel="Filter by lead or customer"
                    />

                    {!bucket && (
                      <GlassSelect
                        icon={Activity}
                        value={statusFilter}
                        onChange={setStatusFilter}
                        options={statusFilterOptions}
                        ariaLabel="Filter by status"
                      />
                    )}

                    {!isSalesEmployee && (
                      <GlassSelect
                        icon={UserCheck}
                        value={assignedFilter}
                        onChange={setAssignedFilter}
                        options={filterEmployeeOptions}
                        align="right"
                        ariaLabel="Filter by executive"
                      />
                    )}

                    {hasFilters && (
                      <button
                        type="button"
                        className="followups-reset-pill"
                        onClick={() => {
                          setBucket('');
                          setStatusFilter('');
                          setAssignedFilter('');
                          setEntityFilter('');
                          setStageFilter('');
                        }}
                      >
                        <RotateCcw size={13} />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>
                </div>

                {activeEntityLabel && (
                  <div className="followups-scope-banner">
                    <div>
                      <strong>Showing follow-ups only for: {activeEntityLabel}</strong>
                      <span>
                        {meta.total} {meta.total === 1 ? 'record' : 'records'} found
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={X}
                      onClick={() => setEntityFilter('')}
                    >
                      Show All Leads & Customers
                    </Button>
                  </div>
                )}

                {loading ? (
                  <div className="followups-state-card">
                    <Loader label="Loading scheduled follow-ups..." />
                  </div>
                ) : followUps.length === 0 ? (
                  <div className="followups-state-card">
                    <EmptyState
                      icon={CalendarClock}
                      title={
                        hasFilters ? 'No matching follow-ups' : 'No follow-ups scheduled yet'
                      }
                      description={
                        hasFilters
                          ? 'Try switching bucket tabs or clearing filters.'
                          : 'Schedule a reminder for a Lead or Customer on the left to keep track of every call.'
                      }
                    />
                  </div>
                ) : (
                  <div className="followups-feed-card">
                    <div className="followups-grouped-list">
                      {groupedFollowUps.map((group) => (
                        <div key={group.key} className="followup-group-block">
                          {!entityFilter && (
                            <div className="followup-group-head">
                              <div className="followup-group-meta">
                                <div className="followup-group-title-row">
                                  <span className="followup-group-title">{group.title}</span>
                                  {group.leadObj?.status && (
                                    <LeadStatusBadge status={group.leadObj.status} />
                                  )}
                                </div>
                                {group.subtitle && (
                                  <span className="followup-group-sub">{group.subtitle}</span>
                                )}
                              </div>
                              <div className="followup-group-actions">
                                <span className="followup-group-count">
                                  {group.items.length}{' '}
                                  {group.items.length === 1 ? 'follow-up' : 'follow-ups'}
                                </span>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => setEntityFilter(group.key)}
                                >
                                  Only This
                                </Button>
                              </div>
                            </div>
                          )}

                          <div className="followups-feed-list">
                            {group.items.map((item) => (
                                <FollowUpCard
                                  key={item._id}
                                  item={item}
                                  isEditing={editingItem?._id === item._id}
                                  canEdit={canEdit}
                                  canDelete={canDelete}
                                  onNavigateLead={(leadId) => navigate(`/leads/${leadId}`)}
                                  onNavigateCustomer={(custId) =>
                                    navigate(`/customers/${custId}`)
                                  }
                                  onComplete={handleOpenCompleteModal}
                                  onEdit={startEdit}
                                  onDelete={setDeleteTarget}
                                  onWhatsApp={(followUpItem, phone) =>
                                    setWhatsAppFollowUp({ record: followUpItem, phone })
                                  }
                                />
                              ))}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="followups-pagination-wrap">
                      <Pagination
                        page={meta.page}
                        totalPages={meta.totalPages}
                        total={meta.total}
                        limit={meta.limit}
                        onPageChange={setPage}
                      />
                    </div>
                  </div>
                )}
              </section>
            </div>
          )}
        </>
      )}

      {/* Schedule / Edit Follow-up Modal */}
      {calendarFormOpen &&
        showEditor &&
        createPortal(
          <div
            className="followup-modal-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={() => {
              if (!saving) {
                setCalendarFormOpen(false);
                startCreate();
              }
            }}
          >
            <div
              className="followup-modal-card is-wide"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="followup-modal-close followup-modal-floating-close"
                onClick={() => {
                  if (!saving) {
                    setCalendarFormOpen(false);
                    startCreate();
                  }
                }}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
              {renderFormSection(true)}
            </div>
          </div>,
          document.body
        )}

      {/* Outcome Completion + Pipeline Stage Modal */}
      {completeTarget &&
        createPortal(
          <div
            className="followup-modal-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={() => !completing && setCompleteTarget(null)}
          >
            <form
              className="followup-modal-card"
              onSubmit={handleConfirmComplete}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="followup-modal-head">
                <h3>Complete Follow-up</h3>
                <button
                  type="button"
                  className="followup-modal-close"
                  onClick={() => !completing && setCompleteTarget(null)}
                  aria-label="Close modal"
                >
                  <X size={16} />
                </button>
              </div>

            <p className="followup-modal-sub">{completeTarget.reminderNote}</p>

            <FormTextarea
              name="outcomeRemarks"
              label="Call / Meeting Outcome Remarks"
              value={completeRemark}
              onChange={(e) => setCompleteRemark(e.target.value)}
              placeholder="What did the customer say? Next action agreed?"
              rows={3}
              required
            />

            {completeLeadObj && canEditLeadStageForLead(completeLeadObj) && (
              <>
                <div className="followup-stage-selector-block">
                  <div className="followup-stage-selector-head">
                    <span>Move Lead Pipeline Stage</span>
                    <strong>Current: {completeLeadObj.status}</strong>
                  </div>
                  <div className="followup-stage-grid" role="group" aria-label="Move Lead Pipeline Stage">
                    {LEAD_STATUSES.map((st, idx) => {
                      const selectedVal = completeLeadStatus || completeLeadObj.status;
                      const isSelected = selectedVal === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          className={`followup-stage-pill ${isSelected ? 'is-selected' : ''}`}
                          onClick={() => setCompleteLeadStatus(st)}
                        >
                          <span className="followup-stage-pill-num">{idx + 1}</span>
                          <span>{st}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <FormSelect
                  name="completeLeadStatus"
                  label={`Pipeline Stage (${completeLeadObj.customerOrCompanyName})`}
                  icon={GitBranch}
                  value={completeLeadStatus || completeLeadObj.status}
                  onChange={(e) => setCompleteLeadStatus(e.target.value)}
                  options={pipelineStageOptions}
                />

                {completeLeadStatus === 'Lost' &&
                  completeLeadStatus !== completeLeadObj.status && (
                    <FormInput
                      name="completeLostReason"
                      label="Lost Reason"
                      value={completeLostReason}
                      onChange={(e) => setCompleteLostReason(e.target.value)}
                      placeholder="Why was this lead lost?"
                    />
                  )}
              </>
            )}

            <div className="followup-modal-actions">
              <Button
                variant="secondary"
                disabled={completing}
                onClick={() => setCompleteTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" icon={CheckCircle2} loading={completing}>
                Save Outcome
              </Button>
            </div>
          </form>
        </div>,
        document.body
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this follow-up?"
        message="This scheduled follow-up reminder will be permanently deleted."
        confirmLabel="Delete Follow-up"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />

      <WhatsAppQuickMessageModal
        open={Boolean(whatsAppFollowUp)}
        category={WA_TEMPLATE_CATEGORIES.FOLLOWUP}
        record={whatsAppFollowUp?.record || null}
        title="Send Follow-Up WhatsApp Message"
        defaultMobile={whatsAppFollowUp?.phone || ''}
        onClose={() => setWhatsAppFollowUp(null)}
      />
    </div>
  );
}
