import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookUser,
  Briefcase,
  Building2,
  Calendar,
  ExternalLink,
  Factory,
  Globe,
  Hash,
  Lock,
  Mail,
  MapPin,
  Phone,
  Plus,
  Route as RouteIcon,
  Save,
  Tag,
  User,
  UserCheck
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import CompanyScopePrompt from '../../components/common/CompanyScopePrompt.jsx';
import LabelTag from '../../components/common/LabelTag.jsx';
import Loader from '../../components/common/Loader.jsx';
import FormField from '../../components/forms/FormField.jsx';
import FormInput from '../../components/forms/FormInput.jsx';
import FormSelect from '../../components/forms/FormSelect.jsx';
import FormTextarea from '../../components/forms/FormTextarea.jsx';
import LabelPicker from '../../components/forms/LabelPicker.jsx';
import VerticalForm, { VerticalFormSection } from '../../components/forms/VerticalForm.jsx';
import LeadStatusBadge from '../../components/leads/LeadStatusBadge.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import {
  INDIAN_STATES,
  LEAD_SOURCES,
  LEAD_STATUSES,
  ROLES
} from '../../config/constants.js';
import { MODULES } from '../../config/permissions.js';
import { ROUTES } from '../../config/routes.js';
import { useAuth } from '../../hooks/useAuth.js';
import { usePageScope } from '../../hooks/usePageScope.js';
import { usePermission } from '../../hooks/usePermission.js';
import { useToast } from '../../hooks/useToast.js';
import { assignmentRuleService } from '../../services/assignmentRuleService.js';
import { contactService } from '../../services/contactService.js';
import { labelService } from '../../services/labelService.js';
import { leadService } from '../../services/leadService.js';
import { masterOptionService } from '../../services/masterOptionService.js';
import { userService } from '../../services/userService.js';
import { formatDateTime } from '../../utils/formatters.js';
import { isValidEmail } from '../../utils/validators.js';
import './LeadFormPage.css';

const todayIsoDate = () => new Date().toISOString().slice(0, 10);

const toDateTimeLocal = (val) => {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
};

const INITIAL_FORM = {
  leadNumber: '',
  creationDate: todayIsoDate(),
  contactId: '',
  customerOrCompanyName: '',
  contactPerson: '',
  mobileNumber: '',
  email: '',
  address: '',
  state: '',
  city: '',
  enteredBy: '',
  assignedTo: '',
  source: 'Direct',
  industryType: '',
  status: 'New Enquiry',
  lostReason: '',
  labelIds: [],
  remarks: '',
  nextFollowUpDate: ''
};

function buildLeadFieldsFromContact(contact, canAssign, actorId = '') {
  if (!contact) return {};
  const isGeoShared = contact.assignmentMode === 'AUTO';
  const contactAssignee =
    !isGeoShared && contact.assignedTo
      ? String(contact.assignedTo?._id || contact.assignedTo)
      : '';
  return {
    contactId: String(contact._id),
    customerOrCompanyName: contact.companyName || '',
    contactPerson: contact.contactPerson || '',
    mobileNumber: contact.mobileNumber || '',
    email: contact.email || '',
    address: contact.address || '',
    state: contact.state || '',
    city: contact.city || '',
    industryType: contact.industryType || '',
    assignedTo: canAssign ? contactAssignee : contactAssignee || String(actorId || '')
  };
}

export default function LeadFormPage() {
  const { params, searchParams, navigate, notifySaved, activeCompany, isAllCompaniesMode } =
    usePageScope();
  const { id } = params;
  const initialContactId = searchParams.get('contactId') || '';
  const isEditMode = Boolean(id);
  const { user: actor } = useAuth();
  const { can } = usePermission();
  const toast = useToast();

  const canAssign = can(MODULES.LEADS, 'assign');
  const canPickEnteredBy = actor?.role !== ROLES.SALES_EMPLOYEE;

  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [labels, setLabels] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [sourceOptions, setSourceOptions] = useState(LEAD_SOURCES);
  const [newSourceInput, setNewSourceInput] = useState('');
  const [addingSource, setAddingSource] = useState(false);
  const [industryOptions, setIndustryOptions] = useState([]);
  const [newIndustryInput, setNewIndustryInput] = useState('');
  const [addingIndustry, setAddingIndustry] = useState(false);
  const [linkedContact, setLinkedContact] = useState(null);
  const [manualEntryFallback, setManualEntryFallback] = useState(false);
  const [alreadyConvertedLeadId, setAlreadyConvertedLeadId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [geoMatch, setGeoMatch] = useState(null);
  const initialWasAutoRef = useRef(false);
  const assigneeDirtyRef = useRef(false);

  useEffect(() => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setLoading(false);
      return;
    }

    let active = true;
    const loadDependencies = async () => {
      setLoading(true);
      try {
        const [
          labelList,
          employeeList,
          sourceList,
          industryOptsData,
          contactResult,
          preloadedContact,
          leadData
        ] = await Promise.all([
          labelService.listLabels({ includeInactive: false, scope: 'LEAD' }).catch(() => []),
          canAssign || canPickEnteredBy
            ? userService.listCompanyEmployees(activeCompany._id).catch(() => [])
            : Promise.resolve([]),
          leadService.listSources().catch(() => LEAD_SOURCES),
          masterOptionService.listOptions('INDUSTRY_TYPE').catch(() => ({ items: [] })),
          !isEditMode
            ? contactService
                .listContacts({ unconvertedOnly: 'true', limit: 250 })
                .catch(() => ({ items: [] }))
            : Promise.resolve({ items: [] }),
          !isEditMode && initialContactId
            ? contactService.getContact(initialContactId).catch(() => null)
            : Promise.resolve(null),
          isEditMode ? leadService.getLead(id) : Promise.resolve(null)
        ]);

        if (!active) return;
        setLabels(labelList);
        setEmployees(employeeList);
        setSourceOptions(sourceList?.length ? sourceList : LEAD_SOURCES);
        setIndustryOptions(
          Array.isArray(industryOptsData?.items)
            ? industryOptsData.items.map((o) => o.label)
            : []
        );
        setContacts(contactResult?.items || []);

        if (leadData) {
          const contactObj =
            leadData.contactId && typeof leadData.contactId === 'object'
              ? leadData.contactId
              : null;
          setLinkedContact(contactObj);
          setManualEntryFallback(!contactObj);
          const loadedIsAuto = leadData.assignmentMode === 'AUTO';
          initialWasAutoRef.current = loadedIsAuto;
          assigneeDirtyRef.current = false;
          setForm({
            leadNumber: leadData.leadNumber || '',
            creationDate: leadData.creationDate
              ? new Date(leadData.creationDate).toISOString().slice(0, 10)
              : leadData.createdAt
                ? new Date(leadData.createdAt).toISOString().slice(0, 10)
                : todayIsoDate(),
            contactId: contactObj?._id ? String(contactObj._id) : '',
            customerOrCompanyName: leadData.customerOrCompanyName || '',
            contactPerson: leadData.contactPerson || '',
            mobileNumber: leadData.mobileNumber || '',
            email: leadData.email || '',
            source: leadData.source || 'Direct',
            industryType: leadData.industryType || contactObj?.industryType || '',
            address: leadData.address || '',
            state: leadData.state || '',
            city: leadData.city || '',
            enteredBy: leadData.enteredBy
              ? String(leadData.enteredBy)
              : leadData.createdBy
                ? String(leadData.createdBy)
                : String(actor?._id || ''),
            assignedTo: loadedIsAuto ? '' : leadData.assignedTo ? String(leadData.assignedTo) : '',
            status: leadData.status || 'New Enquiry',
            lostReason: leadData.lostReason || '',
            labelIds: Array.isArray(leadData.labelIds)
              ? leadData.labelIds.map((l) => String(l._id || l))
              : [],
            remarks: leadData.remarks || '',
            nextFollowUpDate: toDateTimeLocal(leadData.nextFollowUpDate)
          });
        } else if (preloadedContact) {
          if (preloadedContact.status === 'CONVERTED_TO_LEAD' || preloadedContact.convertedLeadId) {
            const existingLeadId =
              preloadedContact.convertedLeadId?._id || preloadedContact.convertedLeadId || '';
            setLinkedContact(preloadedContact);
            setAlreadyConvertedLeadId(String(existingLeadId));
            toast.warning(
              `${preloadedContact.companyName} is already converted into a Lead.`
            );
          } else {
            setAlreadyConvertedLeadId('');
            setLinkedContact(preloadedContact);
            setManualEntryFallback(false);
            setForm((prev) => ({
              ...prev,
              enteredBy: String(actor?._id || ''),
              ...buildLeadFieldsFromContact(preloadedContact, canAssign, actor?._id)
            }));
          }
        } else {
          setLinkedContact(null);
          setAlreadyConvertedLeadId('');
          setForm((prev) => ({
            ...prev,
            enteredBy: String(actor?._id || '')
          }));
        }
      } catch (err) {
        if (!active) return;
        toast.error(err.message || 'Unable to load lead details.');
        if (isEditMode) navigate(ROUTES.LEADS, { replace: true });
      } finally {
        if (active) setLoading(false);
      }
    };

    loadDependencies();
    return () => {
      active = false;
    };
  }, [
    isAllCompaniesMode,
    activeCompany?._id,
    isEditMode,
    id,
    initialContactId,
    canAssign,
    canPickEnteredBy,
    actor?._id,
    navigate,
    toast
  ]);

  const handleSelectContact = (event) => {
    const selectedId = event.target.value;
    setAlreadyConvertedLeadId('');

    if (!selectedId) {
      setLinkedContact(null);
      setForm((prev) => ({ ...prev, contactId: '' }));
      return;
    }

    const found = contacts.find((c) => String(c._id) === String(selectedId));
    if (!found) return;

    setLinkedContact(found);
    setManualEntryFallback(false);
    setForm((prev) => ({
      ...prev,
      ...buildLeadFieldsFromContact(found, canAssign, actor?._id)
    }));
    setErrors({});
  };

  const handleField = (field) => (event) => {
    const value = event.target.value;
    if (field === 'assignedTo') {
      assigneeDirtyRef.current = true;
    }
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const handleAddCustomSource = async () => {
    const clean = newSourceInput.trim();
    if (!clean) return;
    setAddingSource(true);
    try {
      await leadService.addSource(clean);
      setSourceOptions((prev) =>
        prev.some((s) => s.toLowerCase() === clean.toLowerCase()) ? prev : [...prev, clean].sort()
      );
      setForm((prev) => ({ ...prev, source: clean }));
      setNewSourceInput('');
      toast.success(`Added "${clean}" to Lead Sources.`);
    } catch (err) {
      toast.error(err.message || 'Unable to add lead source');
    } finally {
      setAddingSource(false);
    }
  };

  const handleAddCustomIndustry = async () => {
    const clean = newIndustryInput.trim();
    if (!clean) return;
    setAddingIndustry(true);
    try {
      await masterOptionService.createOption('INDUSTRY_TYPE', clean);
      setIndustryOptions((prev) =>
        prev.some((item) => item.toLowerCase() === clean.toLowerCase())
          ? prev
          : [...prev, clean].sort()
      );
      setForm((prev) => ({ ...prev, industryType: clean }));
      setNewIndustryInput('');
      toast.success(`Added "${clean}" to Industry (Contacts & Leads).`);
    } catch (err) {
      toast.error(err.message || 'Unable to add industry type');
    } finally {
      setAddingIndustry(false);
    }
  };

  const isContactLocked = Boolean(linkedContact && form.contactId);

  const validate = () => {
    const next = {};
    if (!isEditMode && !isContactLocked && !manualEntryFallback) {
      next.contactId = 'Select a Contact from Contacts Directory (Find Lead) first.';
    }
    if (!isContactLocked) {
      if (!form.customerOrCompanyName.trim() || form.customerOrCompanyName.trim().length < 2) {
        next.customerOrCompanyName = 'Company name is required (min 2 chars).';
      }
      if (!form.contactPerson.trim() || form.contactPerson.trim().length < 2) {
        next.contactPerson = 'Contact person name is required (min 2 chars).';
      }
      if (!form.mobileNumber.trim() || form.mobileNumber.trim().length < 8) {
        next.mobileNumber = 'Valid mobile number is required (min 8 chars).';
      }
      if (form.email.trim() && !isValidEmail(form.email.trim())) {
        next.email = 'Please enter a valid email address.';
      }
      if (!form.state.trim()) {
        next.state = 'State is required.';
      }
      if (!form.city.trim() || form.city.trim().length < 2) {
        next.city = 'City is required.';
      }
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      toast.error('Please review highlighted fields before saving.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        creationDate: form.creationDate || todayIsoDate(),
        source: form.source || 'Direct',
        enteredBy: canPickEnteredBy ? form.enteredBy || actor?._id : actor?._id,
        labelIds: form.labelIds,
        remarks: form.remarks.trim(),
        nextFollowUpDate: form.nextFollowUpDate ? new Date(form.nextFollowUpDate).toISOString() : null
      };

      if (!isEditMode) {
        payload.status = form.status || 'New Enquiry';
        if (form.status === 'Lost' && form.lostReason.trim()) {
          payload.lostReason = form.lostReason.trim();
        }
      }

      if (!isContactLocked) {
        payload.customerOrCompanyName = form.customerOrCompanyName.trim();
        payload.contactPerson = form.contactPerson.trim();
        payload.mobileNumber = form.mobileNumber.trim();
        payload.email = form.email.trim();
        payload.address = form.address.trim();
        payload.state = form.state.trim();
        payload.city = form.city.trim();
        payload.industryType = form.industryType.trim();
      }

      if (canAssign) {
        if (!isEditMode || !initialWasAutoRef.current || form.assignedTo || assigneeDirtyRef.current) {
          payload.assignedTo = form.assignedTo || null;
        }
      }

      if (isEditMode) {
        const updated = await leadService.updateLead(id, payload);
        toast.success(`Lead #${updated.leadNumber} updated.`);
        notifySaved(updated);
        navigate(`/leads/${updated._id}`);
      } else {
        if (form.contactId) {
          payload.contactId = form.contactId;
        }
        const created = await leadService.createLead(payload);
        toast.success(
          `Lead #${created.leadNumber} created${
            payload.nextFollowUpDate ? ' & follow-up reminder scheduled' : ''
          }.`
        );
        notifySaved(created);
        navigate(`/leads/${created._id}`);
      }
    } catch (err) {
      toast.error(err.message || 'Unable to save lead.');
    } finally {
      setSaving(false);
    }
  };

  const contactOptions = useMemo(
    () =>
      contacts.map((c) => ({
        value: c._id,
        label: `${c.contactNumber ? `#${c.contactNumber} — ` : ''}${c.companyName} — ${
          c.contactPerson
        }${c.city ? ` (${c.city})` : ''}`
      })),
    [contacts]
  );

  const employeeOptions = useMemo(() => {
    const base = employees.map((e) => ({ value: String(e._id), label: e.name }));
    if (actor?._id && !base.some((e) => e.value === String(actor._id))) {
      base.unshift({ value: String(actor._id), label: actor.name || 'Me' });
    }
    return base;
  }, [employees, actor?._id, actor?.name]);

  const leadSourceDropdownOptions = useMemo(() => {
    const list = [...new Set([...sourceOptions, form.source].filter(Boolean))];
    return list;
  }, [sourceOptions, form.source]);

  const industryDropdownOptions = useMemo(() => {
    const list = [...new Set([...industryOptions, form.industryType].filter(Boolean))];
    return list;
  }, [industryOptions, form.industryType]);

  const selectedLabelObjects = useMemo(() => {
    const idSet = new Set(form.labelIds.map(String));
    return labels.filter((l) => idSet.has(String(l._id)));
  }, [labels, form.labelIds]);

  const enteredByName = useMemo(() => {
    const match = employeeOptions.find((e) => e.value === String(form.enteredBy));
    return match?.label || actor?.name || 'Current User';
  }, [employeeOptions, form.enteredBy, actor?.name]);

  const effectiveState = linkedContact?.state || form.state;
  const effectiveCity = linkedContact?.city || form.city;

  useEffect(() => {
    if (isAllCompaniesMode || !activeCompany?._id || !String(effectiveState || '').trim()) {
      setGeoMatch(null);
      return undefined;
    }
    let active = true;
    const timer = setTimeout(() => {
      assignmentRuleService
        .matchRule({ state: effectiveState, city: effectiveCity })
        .then((res) => {
          if (active) setGeoMatch(res?.matched ? res : null);
        })
        .catch(() => {
          if (active) setGeoMatch(null);
        });
    }, 220);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isAllCompaniesMode, activeCompany?._id, effectiveState, effectiveCity]);

  const geoMatchedNamesLabel = useMemo(() => {
    if (!geoMatch?.matched) return '';
    if (Array.isArray(geoMatch.assignedToNames) && geoMatch.assignedToNames.length > 0) {
      return geoMatch.assignedToNames.join(', ');
    }
    return geoMatch.assignedToName || '';
  }, [geoMatch]);

  const assignedToName = useMemo(() => {
    if (form.assignedTo) {
      const found = employeeOptions.find((e) => e.value === String(form.assignedTo));
      return found?.label || 'Assigned';
    }
    if (geoMatchedNamesLabel) {
      return `${geoMatchedNamesLabel} (Geo Auto)`;
    }
    return actor?.role === ROLES.SALES_EMPLOYEE ? actor?.name || 'Me' : 'Auto / Unassigned';
  }, [form.assignedTo, employeeOptions, geoMatchedNamesLabel, actor?.role, actor?.name]);

  if (isAllCompaniesMode) {
    return (
      <div className="lead-form-page">
        <PageHeader
          title={isEditMode ? 'Edit Lead' : 'Create New Lead'}
          subtitle="Select a company first to manage enquiries"
        />
        <CompanyScopePrompt moduleName="Lead Management" />
      </div>
    );
  }

  if (loading) {
    return <Loader label="Loading enquiry form..." />;
  }

  const readOnlyPhones =
    Array.isArray(linkedContact?.mobileNumbers) && linkedContact.mobileNumbers.length > 0
      ? linkedContact.mobileNumbers.map((m) => `${m.countryCode || '+91'} ${m.number}`).join(', ')
      : linkedContact?.mobileNumber || form.mobileNumber;

  return (
    <div className="lead-form-page">
      <PageHeader
        title={isEditMode ? `Edit Lead #${form.leadNumber}` : 'Create New Lead'}
        subtitle={`Streamlined enquiry workflow inside ${activeCompany?.name || 'your company'}`}
        actions={
          <Button
            variant="secondary"
            icon={ArrowLeft}
            onClick={() => navigate(isEditMode ? `/leads/${id}` : ROUTES.LEADS)}
          >
            {isEditMode ? 'Back to Lead' : 'Back to Leads'}
          </Button>
        }
      />

      <div className="lead-form-workspace">
        <VerticalForm onSubmit={handleSubmit}>
          {/* STEP 01: Lead No, Creation Date, Find Lead (Customer Master), Read-Only Contact Card */}
          <VerticalFormSection
            step="01"
            title="Lead Identification & Find Customer"
            description="Pick the prospect from Contacts Directory — company details appear view-only to keep numbers consistent."
          >
            <div className="lead-meta-strip">
              <FormField label="Lead No." htmlFor="lead-auto-no">
                <div id="lead-auto-no" className="lead-auto-no-shell">
                  <span className="lead-auto-no-icon" aria-hidden="true">
                    <Hash size={15} />
                  </span>
                  <strong className="lead-auto-no-val">
                    {form.leadNumber ? form.leadNumber : 'Auto Numeric on Save'}
                  </strong>
                </div>
              </FormField>

              <FormInput
                name="creationDate"
                label="Creation Date"
                icon={Calendar}
                type="date"
                value={form.creationDate}
                onChange={handleField('creationDate')}
              />
            </div>

            {!isEditMode && (
              <div className="lead-contact-source-box">
                <FormSelect
                  name="contactId"
                  label="Find Lead (Select from Contacts Directory)"
                  icon={BookUser}
                  value={form.contactId}
                  onChange={handleSelectContact}
                  options={contactOptions}
                  placeholder={
                    contacts.length > 0
                      ? 'Search company, contact person, or city...'
                      : 'No pending Contacts available — add a Contact first'
                  }
                  error={errors.contactId}
                />

                {alreadyConvertedLeadId && linkedContact && (
                  <div className="lead-contact-warning-banner">
                    <div>
                      <strong>{linkedContact.companyName} is already linked to an active Lead</strong>
                      <p>Open the existing Lead record instead of creating a duplicate.</p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => navigate(`/leads/${alreadyConvertedLeadId}`)}
                    >
                      Open Existing Lead
                    </Button>
                  </div>
                )}

                {!isContactLocked && !alreadyConvertedLeadId && (
                  <div className="lead-fallback-toggle-row">
                    <button
                      type="button"
                      className="lead-fallback-link-btn"
                      onClick={() => setManualEntryFallback((v) => !v)}
                    >
                      {manualEntryFallback
                        ? 'Hide manual entry fields (pick from Contacts)'
                        : 'Or enter prospect manually without Contacts Directory'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Locked View-Only Customer Master Snapshot Card */}
            {isContactLocked && !alreadyConvertedLeadId && (
              <div className="lead-readonly-contact-card" aria-label="View-only contact details">
                <div className="lead-readonly-card-head">
                  <div className="lead-readonly-title">
                    <span className="lead-readonly-lock-badge" aria-hidden="true">
                      <Lock size={13} />
                    </span>
                    <div className="lead-readonly-title-text">
                      <strong>Customer Master Details</strong>
                      <span className="lead-readonly-pill">View Only</span>
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    icon={ExternalLink}
                    className="lead-readonly-edit-btn"
                    onClick={() => navigate(`/contacts/${form.contactId}/edit`)}
                  >
                    Edit in Contacts
                  </Button>
                </div>

                <div className="lead-readonly-grid">
                  <div>
                    <span>
                      <Building2 size={13} /> Company
                    </span>
                    <strong>{linkedContact?.companyName || form.customerOrCompanyName || '—'}</strong>
                  </div>
                  <div>
                    <span>
                      <User size={13} /> Contact Person
                    </span>
                    <strong>
                      {linkedContact?.contactPerson || form.contactPerson || '—'}
                      {linkedContact?.designation ? ` (${linkedContact.designation})` : ''}
                    </strong>
                  </div>
                  <div>
                    <span>
                      <Phone size={13} /> Mobile No.
                    </span>
                    <strong>{readOnlyPhones || '—'}</strong>
                  </div>
                  {(linkedContact?.email || form.email) && (
                    <div>
                      <span>
                        <Mail size={13} /> Email
                      </span>
                      <strong>{linkedContact?.email || form.email}</strong>
                    </div>
                  )}
                  {(linkedContact?.city || linkedContact?.state || form.city) && (
                    <div>
                      <span>
                        <MapPin size={13} /> Location
                      </span>
                      <strong>
                        {[
                          linkedContact?.city || form.city,
                          linkedContact?.state || form.state,
                          linkedContact?.country
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      </strong>
                    </div>
                  )}
                  {linkedContact?.industryType && (
                    <div>
                      <span>
                        <Factory size={13} /> Industry
                      </span>
                      <strong>{linkedContact.industryType}</strong>
                    </div>
                  )}
                  {linkedContact?.website && (
                    <div>
                      <span>
                        <Globe size={13} /> Website
                      </span>
                      <strong>{linkedContact.website}</strong>
                    </div>
                  )}
                  {(linkedContact?.address || form.address) && (
                    <div className="lead-readonly-wide">
                      <span>
                        <Briefcase size={13} /> Address
                      </span>
                      <strong>{linkedContact?.address || form.address}</strong>
                    </div>
                  )}
                  {Array.isArray(linkedContact?.labelIds) && linkedContact.labelIds.length > 0 && (
                    <div className="lead-readonly-wide">
                      <span>
                        <Tag size={13} /> Contact Labels
                      </span>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px' }}>
                        {linkedContact.labelIds.map((lbl) => (
                          <LabelTag
                            key={lbl._id}
                            name={lbl.name}
                            color={lbl.color}
                            size="sm"
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <p className="lead-readonly-foot">
                  To update phone numbers, address, or contact persons, edit the record directly in
                  Contacts Directory.
                </p>
              </div>
            )}

            {/* Manual fallback only shown if unlinked */}
            {!isContactLocked && manualEntryFallback && (
              <div className="lead-manual-fields-grid">
                <FormInput
                  name="customerOrCompanyName"
                  label="Customer / Company Name"
                  icon={Building2}
                  value={form.customerOrCompanyName}
                  onChange={handleField('customerOrCompanyName')}
                  placeholder="e.g. Shree Sai Packaging Industries"
                  required
                  error={errors.customerOrCompanyName}
                />
                <FormInput
                  name="contactPerson"
                  label="Contact Person"
                  icon={User}
                  value={form.contactPerson}
                  onChange={handleField('contactPerson')}
                  placeholder="e.g. Maheshbhai Joshi"
                  required
                  error={errors.contactPerson}
                />
                <FormInput
                  name="mobileNumber"
                  label="Mobile Number"
                  icon={Phone}
                  value={form.mobileNumber}
                  onChange={handleField('mobileNumber')}
                  placeholder="e.g. +91-9898011223"
                  required
                  error={errors.mobileNumber}
                />
                <FormInput
                  name="email"
                  label="Email Address"
                  icon={Mail}
                  type="email"
                  value={form.email}
                  onChange={handleField('email')}
                  placeholder="e.g. info@shreesaipack.com"
                  error={errors.email}
                />
                <FormSelect
                  name="state"
                  label="State"
                  value={form.state}
                  onChange={handleField('state')}
                  options={INDIAN_STATES}
                  placeholder="Select state..."
                  required
                  error={errors.state}
                />
                <FormInput
                  name="city"
                  label="City"
                  icon={MapPin}
                  value={form.city}
                  onChange={handleField('city')}
                  placeholder="e.g. Surat"
                  required
                  error={errors.city}
                />
                <FormTextarea
                  name="address"
                  label="Address"
                  value={form.address}
                  onChange={handleField('address')}
                  rows={2}
                />
              </div>
            )}
          </VerticalFormSection>

          {/* STEP 02: Lead Enter By, Lead Assign To, Source of Lead, Lead Stage, Lead Description, Next Followup Date */}
          <VerticalFormSection
            step="02"
            title="Lead Assignment, Stage & Follow-up"
            description="Capture ownership, enquiry source, current stage, requirement description, and next follow-up date."
          >
            <div className="lead-two-col">
              {canPickEnteredBy ? (
                <FormSelect
                  name="enteredBy"
                  label="Lead Enter By"
                  icon={UserCheck}
                  value={form.enteredBy}
                  onChange={handleField('enteredBy')}
                  options={employeeOptions}
                  placeholder="Select employee..."
                />
              ) : (
                <div className="lead-exec-readonly">
                  <UserCheck size={16} />
                  <div>
                    <strong>Lead Enter By: {enteredByName}</strong>
                    <p>Automatically recorded with your account.</p>
                  </div>
                </div>
              )}

              {canAssign ? (
                <FormSelect
                  name="assignedTo"
                  label="Lead Assign To"
                  icon={UserCheck}
                  value={form.assignedTo}
                  onChange={handleField('assignedTo')}
                  options={employeeOptions}
                  placeholder="Auto Geo-Assign (or select executive)..."
                />
              ) : (
                <div className="lead-exec-readonly">
                  <UserCheck size={16} />
                  <div>
                    <strong>Lead Assign To: {assignedToName}</strong>
                    <p>Reassignment requires Assign permission.</p>
                  </div>
                </div>
              )}
            </div>

            {!form.assignedTo && geoMatch?.matched && (
              <div className="lead-geo-hint-banner">
                <RouteIcon size={16} />
                <div>
                  <strong>
                    Geo Auto-Assign Active: {geoMatch.state}
                    {geoMatch.city ? ` — ${geoMatch.city}` : ' (All Cities)'} &rarr;{' '}
                    {geoMatchedNamesLabel}
                  </strong>
                  <p>
                    Saving without picking a specific executive will route this Lead to{' '}
                    {geoMatchedNamesLabel} (equal access). Pick a specific executive above to
                    assign exclusively to 1 person.
                  </p>
                </div>
              </div>
            )}

            <div className="lead-two-col">
              <div className="lead-source-wrap">
                <FormSelect
                  name="source"
                  label="Source of Lead"
                  value={form.source}
                  onChange={handleField('source')}
                  options={leadSourceDropdownOptions}
                  allowCustom
                  required
                />
                <div className="lead-inline-add-row">
                  <input
                    type="text"
                    value={newSourceInput}
                    onChange={(e) => setNewSourceInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomSource();
                      }
                    }}
                    placeholder="Add new source to dropdown..."
                    className="lead-inline-input"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    icon={Plus}
                    loading={addingSource}
                    onClick={handleAddCustomSource}
                    className="lead-inline-btn"
                  >
                    Save to Dropdown
                  </Button>
                </div>
              </div>

              <div className="lead-source-wrap">
                <FormSelect
                  name="industryType"
                  label="Industry Type"
                  icon={Factory}
                  value={linkedContact?.industryType || form.industryType}
                  onChange={handleField('industryType')}
                  options={industryDropdownOptions}
                  placeholder="Select industry type..."
                  disabled={isContactLocked}
                  allowCustom
                />
                {!isContactLocked && (
                  <div className="lead-inline-add-row">
                    <input
                      type="text"
                      value={newIndustryInput}
                      onChange={(e) => setNewIndustryInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomIndustry();
                        }
                      }}
                      placeholder="Add new industry to dropdown..."
                      className="lead-inline-input"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      icon={Plus}
                      loading={addingIndustry}
                      onClick={handleAddCustomIndustry}
                      className="lead-inline-btn"
                    >
                      Save to Dropdown
                    </Button>
                  </div>
                )}
              </div>
            </div>

            <div className="lead-two-col">
              {isEditMode ? (
                <div className="lead-exec-readonly">
                  <LeadStatusBadge status={form.status} />
                  <div style={{ flex: 1 }}>
                    <strong>Stage Managed in Follow-ups</strong>
                    <p>Pipeline changes are done directly from Follow-ups.</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => navigate(`/follow-ups?leadId=${id}`)}
                  >
                    Open Follow-ups
                  </Button>
                </div>
              ) : (
                <FormSelect
                  name="status"
                  label="Lead Stage"
                  value={form.status}
                  onChange={handleField('status')}
                  options={LEAD_STATUSES}
                  required
                />
              )}

              <FormInput
                name="nextFollowUpDate"
                label="Next Follow-up Date"
                icon={Calendar}
                type="datetime-local"
                value={form.nextFollowUpDate}
                onChange={handleField('nextFollowUpDate')}
                helperText="Automatically schedules a reminder in Follow-ups & Calendar"
              />
            </div>

            {!isEditMode && form.status === 'Lost' && (
              <FormInput
                name="lostReason"
                label="Lost Reason"
                value={form.lostReason}
                onChange={handleField('lostReason')}
                placeholder="e.g. Price mismatch / Competitor chosen"
              />
            )}

            <FormTextarea
              name="remarks"
              label="Lead Description"
              value={form.remarks}
              onChange={handleField('remarks')}
              placeholder="Machine model, screw/barrel size, buyer discussion summary..."
              rows={3}
            />

            <LabelPicker
              label="Labels (Optional)"
              labels={labels}
              selectedIds={form.labelIds}
              onChange={(nextIds) => setForm((prev) => ({ ...prev, labelIds: nextIds }))}
            />
          </VerticalFormSection>

          <div className="lead-form-submit-bar">
            <Button
              variant="secondary"
              onClick={() => navigate(isEditMode ? `/leads/${id}` : ROUTES.LEADS)}
            >
              Cancel
            </Button>
            <Button type="submit" icon={Save} loading={saving}>
              {isEditMode ? 'Save Lead' : 'Create Lead'}
            </Button>
          </div>
        </VerticalForm>

        {/* Right Sticky Summary Card */}
        <aside className="lead-preview-aside" aria-label="Lead preview card">
          <div className="lead-preview-card">
            <div className="lead-preview-top">
              <span className="lead-preview-kicker">
                {form.leadNumber ? `Lead #${form.leadNumber}` : 'Lead Summary'}
              </span>
              <LeadStatusBadge status={form.status} />
            </div>

            <h3 className="lead-preview-company">
              {linkedContact?.companyName || form.customerOrCompanyName || 'Select Customer'}
            </h3>
            <p className="lead-preview-contact">
              {linkedContact?.contactPerson || form.contactPerson || 'Contact person'} &bull;{' '}
              {readOnlyPhones || 'Mobile'}
            </p>

            <dl className="lead-preview-dl">
              <div>
                <dt>Entered By</dt>
                <dd>{enteredByName}</dd>
              </div>
              <div>
                <dt>Assigned To</dt>
                <dd>{assignedToName}</dd>
              </div>
              <div>
                <dt>Source of Lead</dt>
                <dd>{form.source || 'Direct'}</dd>
              </div>
              {(linkedContact?.industryType || form.industryType) && (
                <div>
                  <dt>Industry Type</dt>
                  <dd>{linkedContact?.industryType || form.industryType}</dd>
                </div>
              )}
              <div>
                <dt>Next Follow-up</dt>
                <dd>
                  {form.nextFollowUpDate ? formatDateTime(form.nextFollowUpDate) : 'Not scheduled'}
                </dd>
              </div>
            </dl>

            {selectedLabelObjects.length > 0 && (
              <div className="lead-preview-labels">
                {selectedLabelObjects.map((lbl) => (
                  <LabelTag key={lbl._id} name={lbl.name} color={lbl.color} size="sm" />
                ))}
              </div>
            )}

            <p className="lead-preview-foot">
              Only Lead details are edited here. Company contacts remain locked to Customer Master.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
