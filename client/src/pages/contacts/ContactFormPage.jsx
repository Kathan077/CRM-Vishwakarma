import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  Building2,
  Calendar,
  Check,
  Factory,
  FileBadge2,
  Globe,
  Hash,
  Mail,
  MapPin,
  Phone,
  Plus,
  Save,
  Trash2,
  User,
  UserCheck,
  UserPlus,
  X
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
import PageHeader from '../../components/layout/PageHeader.jsx';
import { ROLES } from '../../config/constants.js';
import {
  CITY_OPTIONS,
  COUNTRIES_LIST,
  COUNTRY_CODES,
  STATE_OPTIONS,
  lookupCountryByState,
  lookupGeoByCity
} from '../../config/geoData.js';
import { MODULES } from '../../config/permissions.js';
import { ROUTES } from '../../config/routes.js';
import { useAuth } from '../../hooks/useAuth.js';
import { usePageScope } from '../../hooks/usePageScope.js';
import { usePermission } from '../../hooks/usePermission.js';
import { useToast } from '../../hooks/useToast.js';
import { contactService } from '../../services/contactService.js';
import { labelService } from '../../services/labelService.js';
import { userService } from '../../services/userService.js';
import { getInitials } from '../../utils/formatters.js';
import { isValidEmail, isValidGstin } from '../../utils/validators.js';
import './ContactFormPage.css';

const EDITABLE_CONTACT_STATUSES = [
  { value: 'NEW', label: 'New Contact' },
  { value: 'QUALIFIED', label: 'Qualified' },
  { value: 'ARCHIVED', label: 'Archived' }
];

const todayIsoDate = () => new Date().toISOString().slice(0, 10);

const createEmptyPhone = () => ({ countryCode: '+91', number: '' });
const createEmptyAdditionalPerson = () => ({
  name: '',
  designation: '',
  mobileNumbers: [createEmptyPhone()],
  email: ''
});

const INITIAL_FORM = {
  contactNumber: '',
  creationDate: todayIsoDate(),
  sourceDetails: ['Direct'],
  enteredBy: '',
  companyName: '',
  contactPerson: '',
  designation: '',
  mobileNumbers: [createEmptyPhone()],
  email: '',
  additionalContacts: [],
  website: '',
  address: '',
  factoryAddress: '',
  sameAsCompanyAddress: false,
  city: '',
  state: '',
  country: 'India',
  industryType: '',
  gstNumber: '',
  assignedTo: '',
  labelIds: [],
  notes: '',
  status: 'NEW'
};

export default function ContactFormPage() {
  const { params, navigate, notifySaved, activeCompany, isAllCompaniesMode } = usePageScope();
  const { id } = params;
  const isEditMode = Boolean(id);
  const { user: actor } = useAuth();
  const { can } = usePermission();
  const toast = useToast();

  const canAssign = can(MODULES.CONTACTS, 'assign');
  const canPickEnteredBy = actor?.role !== ROLES.SALES_EMPLOYEE;

  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [phoneDupWarnings, setPhoneDupWarnings] = useState({});
  const [labels, setLabels] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [sourceOptions, setSourceOptions] = useState([]);
  const [industryOptions, setIndustryOptions] = useState([]);
  const [newSourceInput, setNewSourceInput] = useState('');
  const [addingSource, setAddingSource] = useState(false);
  const [newIndustryInput, setNewIndustryInput] = useState('');
  const [addingIndustry, setAddingIndustry] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setLoading(false);
      return;
    }

    let active = true;
    const loadAll = async () => {
      setLoading(true);
      try {
        const [labelList, employeeList, masterOpts, contactData] = await Promise.all([
          labelService.listLabels({ includeInactive: false }).catch(() => []),
          canAssign || canPickEnteredBy
            ? userService.listCompanyEmployees(activeCompany._id).catch(() => [])
            : Promise.resolve([]),
          contactService.listOptions().catch(() => ({ sources: [], industries: [] })),
          isEditMode ? contactService.getContact(id) : Promise.resolve(null)
        ]);
        if (!active) return;

        setLabels(labelList);
        setEmployees(employeeList);
        setSourceOptions(masterOpts.sources || []);
        setIndustryOptions(masterOpts.industries || []);

        if (contactData) {
          const resolvedPhones =
            Array.isArray(contactData.mobileNumbers) && contactData.mobileNumbers.length > 0
              ? contactData.mobileNumbers.map((p) => ({
                  countryCode: p.countryCode || '+91',
                  number: p.number || ''
                }))
              : [
                  {
                    countryCode: contactData.countryCode || '+91',
                    number: contactData.mobileNumber || ''
                  }
                ];

          const resolvedAdditional = Array.isArray(contactData.additionalContacts)
            ? contactData.additionalContacts.map((p) => ({
                name: p.name || '',
                designation: p.designation || '',
                email: p.email || '',
                mobileNumbers:
                  Array.isArray(p.mobileNumbers) && p.mobileNumbers.length > 0
                    ? p.mobileNumbers.map((m) => ({
                        countryCode: m.countryCode || '+91',
                        number: m.number || ''
                      }))
                    : [createEmptyPhone()]
              }))
            : [];

          const resolvedSources =
            Array.isArray(contactData.sourceDetails) && contactData.sourceDetails.length > 0
              ? contactData.sourceDetails
              : [contactData.source || 'Direct'];

          setForm({
            contactNumber: contactData.contactNumber || '',
            creationDate: contactData.creationDate
              ? new Date(contactData.creationDate).toISOString().slice(0, 10)
              : todayIsoDate(),
            sourceDetails: resolvedSources,
            enteredBy: contactData.enteredBy
              ? String(contactData.enteredBy)
              : contactData.createdBy
                ? String(contactData.createdBy)
                : String(actor?._id || ''),
            companyName: contactData.companyName || '',
            contactPerson: contactData.contactPerson || '',
            designation: contactData.designation || '',
            mobileNumbers: resolvedPhones,
            email: contactData.email || '',
            additionalContacts: resolvedAdditional,
            website: contactData.website || '',
            address: contactData.address || '',
            factoryAddress: contactData.sameAsCompanyAddress
              ? contactData.address || ''
              : contactData.factoryAddress || '',
            sameAsCompanyAddress: Boolean(contactData.sameAsCompanyAddress),
            city: contactData.city || '',
            state: contactData.state || '',
            country: contactData.country || 'India',
            industryType: contactData.industryType || '',
            gstNumber: contactData.gstNumber || '',
            assignedTo: contactData.assignedTo ? String(contactData.assignedTo) : '',
            labelIds: Array.isArray(contactData.labelIds)
              ? contactData.labelIds.map((l) => String(l._id || l))
              : [],
            notes: contactData.notes || '',
            status: contactData.status || 'NEW'
          });
        } else if (!isEditMode) {
          setForm((prev) => ({
            ...prev,
            enteredBy: String(actor?._id || ''),
            assignedTo: actor?.role === ROLES.SALES_EMPLOYEE ? String(actor._id) : ''
          }));
        }
      } catch (err) {
        if (!active) return;
        toast.error(err.message || 'Unable to load contact form.');
        if (isEditMode) navigate(ROUTES.CONTACTS, { replace: true });
      } finally {
        if (active) setLoading(false);
      }
    };

    loadAll();
    return () => {
      active = false;
    };
  }, [
    isAllCompaniesMode,
    activeCompany?._id,
    isEditMode,
    id,
    canAssign,
    canPickEnteredBy,
    actor?._id,
    actor?.role,
    navigate,
    toast
  ]);

  const handleField = (field) => (event) => {
    const val = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((prev) => {
      const next = {
        ...prev,
        [field]: field === 'gstNumber' ? String(val).toUpperCase() : val
      };

      // Sync Factory Address if checkbox is checked
      if (field === 'address' && prev.sameAsCompanyAddress) {
        next.factoryAddress = val;
      }
      if (field === 'sameAsCompanyAddress') {
        next.sameAsCompanyAddress = val;
        if (val) {
          next.factoryAddress = prev.address;
        }
      }

      // Smart City -> Auto State -> Auto Country lookup
      if (field === 'city') {
        const geo = lookupGeoByCity(val);
        if (geo) {
          next.state = geo.state;
          next.country = geo.country;
        }
      }

      // Smart State -> Auto Country lookup
      if (field === 'state') {
        const autoCountry = lookupCountryByState(val);
        if (autoCountry) {
          next.country = autoCountry;
        }
      }

      return next;
    });

    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  // Multi-select Source of Contact Details
  const toggleSourceTag = (src) => {
    setForm((prev) => {
      const exists = prev.sourceDetails.includes(src);
      const next = exists
        ? prev.sourceDetails.filter((item) => item !== src)
        : [...prev.sourceDetails, src];
      return { ...prev, sourceDetails: next };
    });
  };

  const handleAddCustomSource = async () => {
    const clean = newSourceInput.trim();
    if (!clean) return;
    setAddingSource(true);
    try {
      await contactService.addOption('CONTACT_SOURCE', clean);
      setSourceOptions((prev) =>
        prev.some((s) => s.toLowerCase() === clean.toLowerCase()) ? prev : [...prev, clean].sort()
      );
      setForm((prev) => ({
        ...prev,
        sourceDetails: prev.sourceDetails.includes(clean)
          ? prev.sourceDetails
          : [...prev.sourceDetails, clean]
      }));
      setNewSourceInput('');
      toast.success(`Added "${clean}" to Source dropdown.`);
    } catch (err) {
      toast.error(err.message || 'Could not add source option');
    } finally {
      setAddingSource(false);
    }
  };

  const handleAddCustomIndustry = async () => {
    const clean = newIndustryInput.trim();
    if (!clean) return;
    setAddingIndustry(true);
    try {
      await contactService.addOption('INDUSTRY_TYPE', clean);
      setIndustryOptions((prev) =>
        prev.some((s) => s.toLowerCase() === clean.toLowerCase()) ? prev : [...prev, clean].sort()
      );
      setForm((prev) => ({ ...prev, industryType: clean }));
      setNewIndustryInput('');
      toast.success(`Added "${clean}" to Industry Type dropdown.`);
    } catch (err) {
      toast.error(err.message || 'Could not add industry type');
    } finally {
      setAddingIndustry(false);
    }
  };

  // Live DB duplicate phone check on blur
  const verifyPhoneUnique = async (warnKey, countryCode, number) => {
    const digits = String(number || '').replace(/\D/g, '');
    if (digits.length < 6) {
      setPhoneDupWarnings((prev) => {
        if (!prev[warnKey]) return prev;
        const copy = { ...prev };
        delete copy[warnKey];
        return copy;
      });
      return;
    }

    try {
      const res = await contactService.checkPhoneDuplicate({
        countryCode,
        number,
        excludeContactId: isEditMode ? id : null
      });
      setPhoneDupWarnings((prev) => {
        const copy = { ...prev };
        if (res?.duplicate) {
          copy[warnKey] = res.message || 'Number already exists in Contacts.';
        } else {
          delete copy[warnKey];
        }
        return copy;
      });
    } catch {
      // Ignore background network glitches; backend validates strictly on save
    }
  };

  // Primary Person Mobile Numbers handlers
  const handlePrimaryPhoneChange = (idx, key, value) => {
    setForm((prev) => {
      const next = prev.mobileNumbers.map((item, i) =>
        i === idx ? { ...item, [key]: value } : item
      );
      return { ...prev, mobileNumbers: next };
    });
    if (errors.mobileNumber) setErrors((prev) => ({ ...prev, mobileNumber: '' }));
  };

  const addPrimaryPhone = () => {
    setForm((prev) => ({
      ...prev,
      mobileNumbers: [...prev.mobileNumbers, createEmptyPhone()]
    }));
  };

  const removePrimaryPhone = (idx) => {
    if (form.mobileNumbers.length <= 1) return;
    setForm((prev) => ({
      ...prev,
      mobileNumbers: prev.mobileNumbers.filter((_, i) => i !== idx)
    }));
  };

  // Additional Contact Persons handlers
  const addAdditionalPerson = () => {
    setForm((prev) => ({
      ...prev,
      additionalContacts: [...prev.additionalContacts, createEmptyAdditionalPerson()]
    }));
  };

  const removeAdditionalPerson = (pIdx) => {
    setForm((prev) => ({
      ...prev,
      additionalContacts: prev.additionalContacts.filter((_, i) => i !== pIdx)
    }));
  };

  const updateAdditionalPersonField = (pIdx, key, value) => {
    setForm((prev) => ({
      ...prev,
      additionalContacts: prev.additionalContacts.map((p, i) =>
        i === pIdx ? { ...p, [key]: value } : p
      )
    }));
  };

  const updateAdditionalPhone = (pIdx, mIdx, key, value) => {
    setForm((prev) => ({
      ...prev,
      additionalContacts: prev.additionalContacts.map((p, i) =>
        i === pIdx
          ? {
              ...p,
              mobileNumbers: p.mobileNumbers.map((m, mi) =>
                mi === mIdx ? { ...m, [key]: value } : m
              )
            }
          : p
      )
    }));
  };

  const addAdditionalPhone = (pIdx) => {
    setForm((prev) => ({
      ...prev,
      additionalContacts: prev.additionalContacts.map((p, i) =>
        i === pIdx ? { ...p, mobileNumbers: [...p.mobileNumbers, createEmptyPhone()] } : p
      )
    }));
  };

  const removeAdditionalPhone = (pIdx, mIdx) => {
    setForm((prev) => ({
      ...prev,
      additionalContacts: prev.additionalContacts.map((p, i) =>
        i === pIdx && p.mobileNumbers.length > 1
          ? { ...p, mobileNumbers: p.mobileNumbers.filter((_, mi) => mi !== mIdx) }
          : p
      )
    }));
  };

  const validate = () => {
    const next = {};
    if (!form.companyName.trim() || form.companyName.trim().length < 2) {
      next.companyName = 'Company name is required (min 2 characters).';
    }
    if (!form.contactPerson.trim() || form.contactPerson.trim().length < 2) {
      next.contactPerson = 'Contact person name is required (min 2 characters).';
    }

    const validPrimaryPhones = form.mobileNumbers.filter(
      (p) => String(p.number || '').replace(/\D/g, '').length >= 6
    );
    if (validPrimaryPhones.length === 0) {
      next.mobileNumber = 'At least one valid mobile number is required.';
    }

    if (Object.keys(phoneDupWarnings).length > 0) {
      next.mobileNumber =
        'Duplicate mobile number found in Contacts. Same number cannot be saved twice.';
    }

    if (form.email.trim() && !isValidEmail(form.email.trim())) {
      next.email = 'Please enter a valid email address.';
    }
    if (form.gstNumber.trim() && !isValidGstin(form.gstNumber.trim())) {
      next.gstNumber = 'GSTIN must be a valid 15-character format.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      toast.error('Please review highlighted fields.');
      return;
    }

    const cleanedPrimaryPhones = form.mobileNumbers
      .map((p) => ({
        countryCode: p.countryCode || '+91',
        number: String(p.number || '').trim()
      }))
      .filter((p) => p.number.length > 0);

    const cleanedAdditional = form.additionalContacts
      .filter((p) => String(p.name || '').trim().length > 0)
      .map((p) => ({
        name: p.name.trim(),
        designation: (p.designation || '').trim(),
        email: (p.email || '').trim(),
        mobileNumbers: (p.mobileNumbers || [])
          .map((m) => ({
            countryCode: m.countryCode || '+91',
            number: String(m.number || '').trim()
          }))
          .filter((m) => m.number.length > 0)
      }));

    setSaving(true);
    try {
      const payload = {
        creationDate: form.creationDate || todayIsoDate(),
        sourceDetails: form.sourceDetails.length > 0 ? form.sourceDetails : ['Direct'],
        source: form.sourceDetails[0] || 'Direct',
        enteredBy: canPickEnteredBy ? form.enteredBy || actor?._id : actor?._id,
        companyName: form.companyName.trim(),
        contactPerson: form.contactPerson.trim(),
        designation: form.designation.trim(),
        countryCode: cleanedPrimaryPhones[0]?.countryCode || '+91',
        mobileNumber: cleanedPrimaryPhones[0]?.number || '',
        mobileNumbers: cleanedPrimaryPhones,
        email: form.email.trim(),
        additionalContacts: cleanedAdditional,
        website: form.website.trim(),
        address: form.address.trim(),
        factoryAddress: form.sameAsCompanyAddress ? form.address.trim() : form.factoryAddress.trim(),
        sameAsCompanyAddress: Boolean(form.sameAsCompanyAddress),
        city: form.city.trim(),
        state: form.state.trim(),
        country: form.country.trim() || 'India',
        industryType: form.industryType.trim(),
        gstNumber: form.gstNumber.trim().toUpperCase(),
        labelIds: form.labelIds,
        notes: form.notes.trim()
      };

      if (canAssign) {
        payload.assignedTo = form.assignedTo || null;
      }

      if (isEditMode) {
        if (form.status !== 'CONVERTED_TO_LEAD') {
          payload.status = form.status;
        }
        const updated = await contactService.updateContact(id, payload);
        toast.success(`Contact "${updated.companyName}" updated.`);
        notifySaved(updated);
        navigate(`/contacts/${updated._id}`);
      } else {
        const created = await contactService.createContact(payload);
        toast.success(
          `Contact #${created.contactNumber || ''} "${created.companyName}" saved.`
        );
        notifySaved(created);
        navigate(`/contacts/${created._id}`);
      }
    } catch (err) {
      toast.error(err.message || 'Unable to save contact.');
    } finally {
      setSaving(false);
    }
  };

  const employeeOptions = useMemo(() => {
    const base = employees.map((e) => ({ value: String(e._id), label: e.name }));
    if (actor?._id && !base.some((e) => e.value === String(actor._id))) {
      base.unshift({ value: String(actor._id), label: actor.name || 'Me' });
    }
    return base;
  }, [employees, actor?._id, actor?.name]);

  const combinedSources = useMemo(() => {
    return [...new Set([...sourceOptions, ...form.sourceDetails])].filter(Boolean);
  }, [sourceOptions, form.sourceDetails]);

  const cityDropdownOptions = useMemo(() => {
    const list = CITY_OPTIONS.map((c) => ({ value: c.value, label: c.label }));
    if (form.city && !list.some((o) => o.value.toLowerCase() === form.city.toLowerCase())) {
      list.unshift({ value: form.city, label: form.city });
    }
    return list;
  }, [form.city]);

  const stateDropdownOptions = useMemo(() => {
    const list = [...STATE_OPTIONS];
    if (form.state && !list.some((s) => s.toLowerCase() === form.state.toLowerCase())) {
      list.unshift(form.state);
    }
    return list;
  }, [form.state]);

  const countryDropdownOptions = useMemo(() => {
    const list = [...COUNTRIES_LIST];
    if (form.country && !list.some((c) => c.toLowerCase() === form.country.toLowerCase())) {
      list.unshift(form.country);
    }
    return list;
  }, [form.country]);

  const industryDropdownOptions = useMemo(() => {
    const list = [...industryOptions];
    if (form.industryType && !list.includes(form.industryType)) {
      list.unshift(form.industryType);
    }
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

  if (isAllCompaniesMode) {
    return (
      <div className="contact-form-page">
        <PageHeader title="Add Contact" subtitle="Select a company first" />
        <CompanyScopePrompt moduleName="Contacts Directory" />
      </div>
    );
  }

  if (loading) {
    return <Loader label="Loading contact form..." />;
  }

  return (
    <div className="contact-form-page">
      <PageHeader
        title={isEditMode ? 'Edit Contact Details' : 'Add New Contact'}
        subtitle={`Master prospect sheet inside ${
          activeCompany?.name || 'your company'
        } — stays cleanly in Contacts until converted to a Lead`}
        actions={
          <Button
            variant="secondary"
            icon={ArrowLeft}
            onClick={() => navigate(isEditMode ? `/contacts/${id}` : ROUTES.CONTACTS)}
          >
            {isEditMode ? 'Back to Contact' : 'Back to Contacts'}
          </Button>
        }
      />

      <div className="contact-form-workspace">
        <VerticalForm onSubmit={handleSubmit}>
          {/* STEP 01: Customer No, Creation Date, Source of Contact Details, Entered By, Industry */}
          <VerticalFormSection
            step="01"
            title="Contact Record, Source & Entry Metadata"
            description="Auto-numbered prospect record with multi-source tracking and entry audit."
          >
            <div className="contact-meta-strip">
              <FormField label="Customer No." htmlFor="contact-auto-no">
                <div id="contact-auto-no" className="contact-auto-no-shell">
                  <span className="contact-auto-no-icon" aria-hidden="true">
                    <Hash size={15} />
                  </span>
                  <strong className="contact-auto-no-val">
                    {form.contactNumber ? form.contactNumber : 'Auto Numeric on Save'}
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

            <div className="contact-multi-source-field">
              <label className="contact-field-lbl">
                Source of Contact Details <span className="contact-lbl-hint">(Multiple Selection)</span>
              </label>

              <div className="contact-source-chips">
                {combinedSources.map((src) => {
                  const selected = form.sourceDetails.includes(src);
                  return (
                    <button
                      key={src}
                      type="button"
                      className={`contact-source-chip ${selected ? 'is-selected' : ''}`}
                      onClick={() => toggleSourceTag(src)}
                    >
                      {selected && <Check size={12} />}
                      <span>{src}</span>
                    </button>
                  );
                })}
              </div>

              <div className="contact-inline-add-row">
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
                  placeholder="Add new source (e.g. Mumbai Exhibition, Tamil Nadu)..."
                  className="contact-inline-input"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  icon={Plus}
                  loading={addingSource}
                  className="contact-inline-btn"
                  onClick={handleAddCustomSource}
                >
                  Add Source
                </Button>
              </div>
            </div>

            {canPickEnteredBy ? (
              <FormSelect
                name="enteredBy"
                label="Details Enter By"
                icon={UserCheck}
                value={form.enteredBy}
                onChange={handleField('enteredBy')}
                options={employeeOptions}
                placeholder="Select employee..."
              />
            ) : (
              <div className="contact-exec-readonly">
                <UserCheck size={16} />
                <div>
                  <strong>Details Enter By: {enteredByName}</strong>
                  <p>Automatically stamped with your employee account.</p>
                </div>
              </div>
            )}

            <div className="contact-industry-wrap">
              <FormSelect
                name="industryType"
                label="Industry Type"
                icon={Factory}
                value={form.industryType}
                onChange={handleField('industryType')}
                options={industryDropdownOptions}
                placeholder="Select industry type..."
                allowCustom
              />
              <div className="contact-inline-add-row">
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
                  placeholder="Add custom industry type to dropdown..."
                  className="contact-inline-input"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  icon={Plus}
                  loading={addingIndustry}
                  className="contact-inline-btn"
                  onClick={handleAddCustomIndustry}
                >
                  Save to Dropdown
                </Button>
              </div>
            </div>
          </VerticalFormSection>

          {/* STEP 02: Company Name, Primary Contact Person, Designation, Multi-Mobile, Email & Additional Persons */}
          <VerticalFormSection
            step="02"
            title="Company & Contact Persons"
            description="Duplicate mobile numbers are automatically blocked to prevent double entries."
          >
            <FormInput
              name="companyName"
              label="Company Name"
              icon={Building2}
              value={form.companyName}
              onChange={handleField('companyName')}
              placeholder="e.g. Patel Extrusions Pvt. Ltd."
              required
              error={errors.companyName}
            />

            <div className="contact-two-col">
              <FormInput
                name="contactPerson"
                label="Contact Person"
                icon={User}
                value={form.contactPerson}
                onChange={handleField('contactPerson')}
                placeholder="e.g. Bharatbhai Patel"
                required
                error={errors.contactPerson}
              />

              <FormInput
                name="designation"
                label="Designation"
                icon={Briefcase}
                value={form.designation}
                onChange={handleField('designation')}
                placeholder="e.g. Director / Purchase Manager"
              />
            </div>

            <div className="contact-phones-block">
              <div className="contact-phones-head">
                <label className="contact-field-lbl">
                  Mobile No. with Country Code <span aria-hidden="true">*</span>
                </label>
                <button
                  type="button"
                  className="contact-mini-add-btn"
                  onClick={addPrimaryPhone}
                >
                  <Plus size={12} />
                  <span>Add Number</span>
                </button>
              </div>

              <div className="contact-phone-rows">
                {form.mobileNumbers.map((phoneRow, idx) => {
                  const warnKey = `primary-${idx}`;
                  const dupMsg = phoneDupWarnings[warnKey];
                  return (
                    <div key={idx} className="contact-phone-row-wrap">
                      <div className={`contact-phone-row ${dupMsg ? 'has-warning' : ''}`}>
                        <select
                          aria-label={`Country code ${idx + 1}`}
                          value={phoneRow.countryCode}
                          onChange={(e) => {
                            handlePrimaryPhoneChange(idx, 'countryCode', e.target.value);
                            verifyPhoneUnique(warnKey, e.target.value, phoneRow.number);
                          }}
                          className="contact-cc-select"
                        >
                          {COUNTRY_CODES.map((cc) => (
                            <option key={cc.value} value={cc.value}>
                              {cc.label}
                            </option>
                          ))}
                        </select>

                        <input
                          type="tel"
                          value={phoneRow.number}
                          onChange={(e) =>
                            handlePrimaryPhoneChange(idx, 'number', e.target.value)
                          }
                          onBlur={(e) =>
                            verifyPhoneUnique(warnKey, phoneRow.countryCode, e.target.value)
                          }
                          placeholder="e.g. 9825011223"
                          className="contact-phone-input"
                        />

                        {form.mobileNumbers.length > 1 && (
                          <button
                            type="button"
                            className="contact-phone-remove"
                            onClick={() => removePrimaryPhone(idx)}
                            title="Remove number"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>
                      {dupMsg && (
                        <p className="contact-phone-dup-err">
                          <AlertCircle size={13} />
                          <span>{dupMsg}</span>
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
              {errors.mobileNumber && <p className="contact-err-msg">{errors.mobileNumber}</p>}
            </div>

            <FormInput
              name="email"
              label="Email"
              icon={Mail}
              type="email"
              value={form.email}
              onChange={handleField('email')}
              placeholder="e.g. purchase@patelextrusions.com"
              error={errors.email}
            />

            {/* Additional Contact Persons Block */}
            <div className="contact-additional-section">
              <div className="contact-additional-head">
                <div>
                  <strong>Additional Contact Persons</strong>
                  <span>Add secondary decision-makers or plant engineers for this company</span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  icon={UserPlus}
                  onClick={addAdditionalPerson}
                >
                  Add Contact Person
                </Button>
              </div>

              {form.additionalContacts.map((person, pIdx) => (
                <div key={pIdx} className="contact-additional-card">
                  <div className="contact-additional-card-top">
                    <span className="contact-additional-badge">
                      Additional Contact #{pIdx + 2}
                    </span>
                    <button
                      type="button"
                      className="contact-additional-remove"
                      onClick={() => removeAdditionalPerson(pIdx)}
                    >
                      <Trash2 size={13} />
                      <span>Remove</span>
                    </button>
                  </div>

                  <div className="contact-two-col">
                    <FormInput
                      name={`add-name-${pIdx}`}
                      label="Person Name"
                      icon={User}
                      value={person.name}
                      onChange={(e) =>
                        updateAdditionalPersonField(pIdx, 'name', e.target.value)
                      }
                      placeholder="Full name"
                      required
                    />
                    <FormInput
                      name={`add-desig-${pIdx}`}
                      label="Designation"
                      icon={Briefcase}
                      value={person.designation}
                      onChange={(e) =>
                        updateAdditionalPersonField(pIdx, 'designation', e.target.value)
                      }
                      placeholder="e.g. Plant Head"
                    />
                  </div>

                  <div className="contact-phones-block">
                    <div className="contact-phones-head">
                      <label className="contact-field-lbl">Mobile No. with Country Code</label>
                      <button
                        type="button"
                        className="contact-mini-add-btn"
                        onClick={() => addAdditionalPhone(pIdx)}
                      >
                        <Plus size={12} />
                        <span>Add Number</span>
                      </button>
                    </div>

                    <div className="contact-phone-rows">
                      {person.mobileNumbers.map((m, mIdx) => {
                        const warnKey = `add-${pIdx}-${mIdx}`;
                        const dupMsg = phoneDupWarnings[warnKey];
                        return (
                          <div key={mIdx} className="contact-phone-row-wrap">
                            <div className={`contact-phone-row ${dupMsg ? 'has-warning' : ''}`}>
                              <select
                                value={m.countryCode}
                                onChange={(e) => {
                                  updateAdditionalPhone(pIdx, mIdx, 'countryCode', e.target.value);
                                  verifyPhoneUnique(warnKey, e.target.value, m.number);
                                }}
                                className="contact-cc-select"
                              >
                                {COUNTRY_CODES.map((cc) => (
                                  <option key={cc.value} value={cc.value}>
                                    {cc.label}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="tel"
                                value={m.number}
                                onChange={(e) =>
                                  updateAdditionalPhone(pIdx, mIdx, 'number', e.target.value)
                                }
                                onBlur={(e) =>
                                  verifyPhoneUnique(warnKey, m.countryCode, e.target.value)
                                }
                                placeholder="e.g. 9825099887"
                                className="contact-phone-input"
                              />
                              {person.mobileNumbers.length > 1 && (
                                <button
                                  type="button"
                                  className="contact-phone-remove"
                                  onClick={() => removeAdditionalPhone(pIdx, mIdx)}
                                >
                                  <X size={14} />
                                </button>
                              )}
                            </div>
                            {dupMsg && (
                              <p className="contact-phone-dup-err">
                                <AlertCircle size={13} />
                                <span>{dupMsg}</span>
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <FormInput
                    name={`add-email-${pIdx}`}
                    label="Email"
                    icon={Mail}
                    type="email"
                    value={person.email}
                    onChange={(e) =>
                      updateAdditionalPersonField(pIdx, 'email', e.target.value)
                    }
                    placeholder="Optional email"
                  />
                </div>
              ))}
            </div>
          </VerticalFormSection>

          {/* STEP 03: Website, Company Address, Factory Address (+ Same as checkbox), City->State->Country, GST */}
          <VerticalFormSection
            step="03"
            title="Website, Addresses, Geo & Tax"
            description="Selecting City auto-fills State and Country for accurate territory filtering & reports."
          >
            <FormInput
              name="website"
              label="Website"
              icon={Globe}
              value={form.website}
              onChange={handleField('website')}
              placeholder="e.g. www.patelextrusions.com"
            />

            <FormTextarea
              name="address"
              label="Company Address"
              value={form.address}
              onChange={handleField('address')}
              placeholder="Registered / office address"
              rows={2}
            />

            <div className="contact-factory-block">
              <label className="contact-same-addr-check">
                <input
                  type="checkbox"
                  checked={form.sameAsCompanyAddress}
                  onChange={handleField('sameAsCompanyAddress')}
                />
                <span>Factory Address is same as Company Address</span>
              </label>

              <FormTextarea
                name="factoryAddress"
                label="Factory Address"
                value={form.factoryAddress}
                onChange={handleField('factoryAddress')}
                placeholder="Manufacturing plant / GIDC address"
                disabled={form.sameAsCompanyAddress}
                rows={2}
              />
            </div>

            <div className="contact-geo-grid">
              <FormSelect
                name="city"
                label="City"
                icon={MapPin}
                value={form.city}
                onChange={handleField('city')}
                options={cityDropdownOptions}
                placeholder="Select or type city (e.g. Ratnagiri)..."
                allowCustom
              />

              <FormSelect
                name="state"
                label="State (Auto from City)"
                value={form.state}
                onChange={handleField('state')}
                options={stateDropdownOptions}
                placeholder="Select or auto-filled state..."
                allowCustom
              />

              <FormSelect
                name="country"
                label="Country (Auto from State)"
                icon={Globe}
                value={form.country}
                onChange={handleField('country')}
                options={countryDropdownOptions}
                placeholder="Select country..."
                allowCustom
              />
            </div>

            <FormInput
              name="gstNumber"
              label="GST No. (Optional)"
              icon={FileBadge2}
              value={form.gstNumber}
              onChange={handleField('gstNumber')}
              placeholder="15-character GSTIN"
              maxLength={15}
              error={errors.gstNumber}
            />
          </VerticalFormSection>

          {/* STEP 04: Executive Ownership, Labels & Clean Note */}
          <VerticalFormSection
            step="04"
            title="Executive Ownership, Labels & Note"
            description="Organize contacts cleanly and keep detailed notes."
          >
            {canAssign ? (
              <FormSelect
                name="assignedTo"
                label="Assigned Executive"
                icon={UserCheck}
                value={form.assignedTo}
                onChange={handleField('assignedTo')}
                options={employeeOptions}
                placeholder="Select executive (optional)..."
              />
            ) : null}

            {isEditMode && form.status !== 'CONVERTED_TO_LEAD' && (
              <FormSelect
                name="status"
                label="Contact Status"
                value={form.status}
                onChange={handleField('status')}
                options={EDITABLE_CONTACT_STATUSES}
                required
              />
            )}

            <LabelPicker
              label="Custom Labels"
              labels={labels}
              selectedIds={form.labelIds}
              onChange={(nextIds) => setForm((prev) => ({ ...prev, labelIds: nextIds }))}
            />

            <FormTextarea
              name="notes"
              label="Note"
              value={form.notes}
              onChange={handleField('notes')}
              placeholder="General directory notes, exhibition remarks, visiting card info..."
              rows={3}
            />
          </VerticalFormSection>

          <div className="contact-form-submit-bar">
            <Button
              variant="secondary"
              onClick={() => navigate(isEditMode ? `/contacts/${id}` : ROUTES.CONTACTS)}
            >
              Cancel
            </Button>
            <Button type="submit" icon={Save} loading={saving}>
              {isEditMode ? 'Save Contact' : 'Save to Contacts'}
            </Button>
          </div>
        </VerticalForm>

        {/* Right Sticky Live Company Card Preview */}
        <aside className="contact-preview-aside" aria-label="Contact preview">
          <div className="contact-preview-card">
            <div className="contact-preview-head">
              <span className="contact-preview-avatar">
                {getInitials(form.companyName || 'CO')}
              </span>
              <div>
                <span className="contact-preview-kicker">
                  {form.contactNumber ? `Customer #${form.contactNumber}` : 'Contacts Directory'}
                </span>
                <h3 className="contact-preview-company">
                  {form.companyName || 'Company Name'}
                </h3>
                {form.industryType && (
                  <p className="contact-preview-industry">{form.industryType}</p>
                )}
              </div>
            </div>

            {form.sourceDetails.length > 0 && (
              <div className="contact-preview-sources">
                {form.sourceDetails.map((src) => (
                  <span key={src} className="contact-preview-source-pill">
                    {src}
                  </span>
                ))}
              </div>
            )}

            <dl className="contact-preview-meta">
              <div>
                <dt>Primary Contact</dt>
                <dd>
                  {form.contactPerson || '—'}
                  {form.designation ? ` (${form.designation})` : ''}
                </dd>
              </div>
              <div>
                <dt>Mobile No(s)</dt>
                <dd>
                  {form.mobileNumbers
                    .filter((m) => m.number.trim())
                    .map((m) => `${m.countryCode} ${m.number}`)
                    .join(', ') || '—'}
                </dd>
              </div>
              {form.additionalContacts.length > 0 && (
                <div>
                  <dt>Additional Persons</dt>
                  <dd>
                    {form.additionalContacts.filter((p) => p.name.trim()).length} extra added
                  </dd>
                </div>
              )}
              <div>
                <dt>Email / Web</dt>
                <dd>{[form.email, form.website].filter(Boolean).join(' · ') || '—'}</dd>
              </div>
              <div>
                <dt>Location</dt>
                <dd>
                  {[form.city, form.state, form.country].filter(Boolean).join(', ') || '—'}
                </dd>
              </div>
              <div>
                <dt>Entered By</dt>
                <dd>{enteredByName}</dd>
              </div>
              {form.gstNumber && (
                <div>
                  <dt>GST No.</dt>
                  <dd>{form.gstNumber}</dd>
                </div>
              )}
            </dl>

            {selectedLabelObjects.length > 0 && (
              <div className="contact-preview-labels">
                {selectedLabelObjects.map((lbl) => (
                  <LabelTag key={lbl._id} name={lbl.name} color={lbl.color} size="sm" />
                ))}
              </div>
            )}

            <p className="contact-preview-foot">
              Protected against duplicate phone entries. Promote to Lead anytime from Contacts.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
