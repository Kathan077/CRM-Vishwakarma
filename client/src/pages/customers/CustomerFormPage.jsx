import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  FileBadge2,
  Mail,
  MapPin,
  Phone,
  Save,
  User,
  UserCheck
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import CompanyScopePrompt from '../../components/common/CompanyScopePrompt.jsx';
import LabelTag from '../../components/common/LabelTag.jsx';
import Loader from '../../components/common/Loader.jsx';
import FormInput from '../../components/forms/FormInput.jsx';
import FormSelect from '../../components/forms/FormSelect.jsx';
import FormTextarea from '../../components/forms/FormTextarea.jsx';
import LabelPicker from '../../components/forms/LabelPicker.jsx';
import VerticalForm, { VerticalFormSection } from '../../components/forms/VerticalForm.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import { INDIAN_STATES, ROLES } from '../../config/constants.js';
import { MODULES } from '../../config/permissions.js';
import { ROUTES } from '../../config/routes.js';
import { useAuth } from '../../hooks/useAuth.js';
import { usePageScope } from '../../hooks/usePageScope.js';
import { usePermission } from '../../hooks/usePermission.js';
import { useToast } from '../../hooks/useToast.js';
import { customerService } from '../../services/customerService.js';
import { labelService } from '../../services/labelService.js';
import { userService } from '../../services/userService.js';
import { getInitials } from '../../utils/formatters.js';
import { isValidEmail, isValidGstin } from '../../utils/validators.js';
import './CustomerFormPage.css';

const INITIAL_FORM = {
  customerName: '',
  contactPerson: '',
  mobileNumber: '',
  email: '',
  gstNumber: '',
  address: '',
  city: '',
  state: '',
  assignedTo: '',
  labelIds: [],
  remarks: '',
  isActive: true
};

export default function CustomerFormPage() {
  const { params, navigate, notifySaved, activeCompany, isAllCompaniesMode } = usePageScope();
  const { id } = params;
  const isEditMode = Boolean(id);
  const { user: actor } = useAuth();
  const { can } = usePermission();
  const toast = useToast();

  const canAssign = can(MODULES.CUSTOMERS, 'assign');

  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [labels, setLabels] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setLoading(false);
      return;
    }

    let active = true;
    const loadDependencies = async () => {
      setLoading(true);
      try {
        const [labelList, employeeList, profileData] = await Promise.all([
          labelService.listLabels({ includeInactive: false, scope: 'CUSTOMER' }).catch(() => []),
          canAssign || actor?.role !== ROLES.SALES_EMPLOYEE
            ? userService.listCompanyEmployees(activeCompany._id).catch(() => [])
            : Promise.resolve([]),
          isEditMode ? customerService.getCustomerProfile(id) : Promise.resolve(null)
        ]);

        if (!active) return;

        setLabels(labelList);
        setEmployees(employeeList);

        if (profileData?.customer) {
          const c = profileData.customer;
          setForm({
            customerName: c.customerName || '',
            contactPerson: c.contactPerson || '',
            mobileNumber: c.mobileNumber || '',
            email: c.email || '',
            gstNumber: c.gstNumber || '',
            address: c.address || '',
            city: c.city || '',
            state: c.state || '',
            assignedTo: c.assignedTo ? String(c.assignedTo) : '',
            labelIds: Array.isArray(c.labelIds)
              ? c.labelIds.map((l) => String(l._id || l))
              : [],
            remarks: c.remarks || '',
            isActive: c.isActive !== false
          });
        } else if (!isEditMode && actor?.role === ROLES.SALES_EMPLOYEE) {
          setForm((prev) => ({ ...prev, assignedTo: String(actor._id) }));
        }
      } catch (err) {
        if (!active) return;
        toast.error(err.message || 'Unable to load customer data.');
        if (isEditMode) {
          navigate(ROUTES.CUSTOMERS, { replace: true });
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadDependencies();
    return () => {
      active = false;
    };
  }, [isAllCompaniesMode, activeCompany?._id, isEditMode, id, canAssign, actor?._id, actor?.role, navigate, toast]);

  const handleField = (field) => (event) => {
    const value =
      event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((prev) => ({
      ...prev,
      [field]: field === 'gstNumber' ? value.toUpperCase() : value
    }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const validate = () => {
    const next = {};

    if (!form.customerName.trim() || form.customerName.trim().length < 2) {
      next.customerName = 'Customer / Company name must be at least 2 characters.';
    }

    if (!form.contactPerson.trim() || form.contactPerson.trim().length < 2) {
      next.contactPerson = 'Contact person name must be at least 2 characters.';
    }

    if (!form.mobileNumber.trim() || form.mobileNumber.trim().length < 8) {
      next.mobileNumber = 'Valid mobile number is required (min 8 characters).';
    }

    if (form.email.trim() && !isValidEmail(form.email.trim())) {
      next.email = 'Please enter a valid email address.';
    }

    if (form.gstNumber.trim() && !isValidGstin(form.gstNumber.trim())) {
      next.gstNumber = 'GSTIN must be a valid 15-character format (e.g. 24AAACV1111A1Z1).';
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
        customerName: form.customerName.trim(),
        contactPerson: form.contactPerson.trim(),
        mobileNumber: form.mobileNumber.trim(),
        email: form.email.trim(),
        gstNumber: form.gstNumber.trim().toUpperCase(),
        address: form.address.trim(),
        city: form.city.trim(),
        state: form.state,
        labelIds: form.labelIds,
        remarks: form.remarks.trim()
      };

      if (canAssign) {
        payload.assignedTo = form.assignedTo || null;
      }

      if (isEditMode) {
        payload.isActive = form.isActive;
        const updated = await customerService.updateCustomer(id, payload);
        toast.success(`Customer "${updated.customerName}" updated.`);
        notifySaved(updated);
        navigate(`/customers/${updated._id}`);
      } else {
        const created = await customerService.createCustomer(payload);
        toast.success(`Customer "${created.customerName}" created.`);
        notifySaved(created);
        navigate(`/customers/${created._id}`);
      }
    } catch (err) {
      toast.error(err.message || 'Unable to save customer.');
    } finally {
      setSaving(false);
    }
  };

  const employeeOptions = useMemo(
    () =>
      employees.map((e) => ({
        value: e._id,
        label: e.name
      })),
    [employees]
  );

  const selectedLabelObjects = useMemo(() => {
    const idSet = new Set(form.labelIds.map(String));
    return labels.filter((l) => idSet.has(String(l._id)));
  }, [labels, form.labelIds]);

  const assignedEmployeeName = useMemo(() => {
    if (!form.assignedTo) return 'Unassigned';
    const match = employees.find((e) => String(e._id) === String(form.assignedTo));
    if (match) return match.name;
    if (String(form.assignedTo) === String(actor?._id)) return actor.name;
    return 'Assigned';
  }, [form.assignedTo, employees, actor?._id, actor?.name]);

  if (isAllCompaniesMode) {
    return (
      <div className="customer-form-page">
        <PageHeader
          title={isEditMode ? 'Edit Customer' : 'Add New Customer'}
          subtitle="Select a company first to create or modify isolated customer profiles"
        />
        <CompanyScopePrompt moduleName="Customer Directory" />
      </div>
    );
  }

  if (loading) {
    return <Loader label="Loading customer form..." />;
  }

  return (
    <div className="customer-form-page">
      <PageHeader
        title={isEditMode ? 'Edit Customer Profile' : 'Add New Customer'}
        subtitle={`Company-isolated customer record inside ${activeCompany?.name || 'your company'}`}
        actions={
          <Button
            variant="secondary"
            icon={ArrowLeft}
            onClick={() => navigate(isEditMode ? `/customers/${id}` : ROUTES.CUSTOMERS)}
          >
            {isEditMode ? 'Back to Profile' : 'Back to Customers'}
          </Button>
        }
      />

      <div className="customer-form-workspace">
        <VerticalForm onSubmit={handleSubmit}>
          <VerticalFormSection
            step="01"
            title="Primary Customer & Contact Details"
            description="Business identity used in quotations, GST invoices, and 360° tracking."
          >
            <FormInput
              name="customerName"
              label="Customer / Company Name"
              icon={Building2}
              value={form.customerName}
              onChange={handleField('customerName')}
              placeholder="e.g. Apex Polymers Pvt. Ltd."
              required
              error={errors.customerName}
            />

            <FormInput
              name="contactPerson"
              label="Primary Contact Person"
              icon={User}
              value={form.contactPerson}
              onChange={handleField('contactPerson')}
              placeholder="e.g. Suresh Mehta"
              required
              error={errors.contactPerson}
            />

            <FormInput
              name="mobileNumber"
              label="Mobile Number"
              icon={Phone}
              value={form.mobileNumber}
              onChange={handleField('mobileNumber')}
              placeholder="e.g. +91-9825012345"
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
              placeholder="e.g. purchase@apexpolymers.in"
              error={errors.email}
            />

            <FormInput
              name="gstNumber"
              label="GSTIN (Optional)"
              icon={FileBadge2}
              value={form.gstNumber}
              onChange={handleField('gstNumber')}
              placeholder="15-character GSTIN (e.g. 24AAACV1111A1Z1)"
              maxLength={15}
              error={errors.gstNumber}
            />
          </VerticalFormSection>

          <VerticalFormSection
            step="02"
            title="Address & Regional Info"
            description="Delivery and billing address details for quotations and orders."
          >
            <FormTextarea
              name="address"
              label="Street Address"
              value={form.address}
              onChange={handleField('address')}
              placeholder="Plot number, industrial area / street, landmark"
              rows={2}
            />

            <FormInput
              name="city"
              label="City"
              icon={MapPin}
              value={form.city}
              onChange={handleField('city')}
              placeholder="e.g. Ahmedabad"
            />

            <FormSelect
              name="state"
              label="State"
              value={form.state}
              onChange={handleField('state')}
              options={INDIAN_STATES}
              placeholder="Select state..."
            />
          </VerticalFormSection>

          <VerticalFormSection
            step="03"
            title="Ownership, Custom Labels & Remarks"
            description="Assign account responsibility and tag customer segments."
          >
            {canAssign ? (
              <FormSelect
                name="assignedTo"
                label="Assigned Executive"
                icon={UserCheck}
                value={form.assignedTo}
                onChange={handleField('assignedTo')}
                options={employeeOptions}
                placeholder="Select executive (or keep unassigned)..."
                helperText="Only managers or company admins with Assign permission can reassign customers."
              />
            ) : (
              <div className="customer-exec-readonly">
                <UserCheck size={16} />
                <div>
                  <strong>Account Owner: {assignedEmployeeName}</strong>
                  <p>Customer reassignment requires Assign permission on Customers.</p>
                </div>
              </div>
            )}

            <LabelPicker
              label="Custom Labels"
              labels={labels}
              selectedIds={form.labelIds}
              onChange={(nextIds) => setForm((prev) => ({ ...prev, labelIds: nextIds }))}
              helperText="Click tags to highlight customer priority, category, or buyer type."
            />

            <FormTextarea
              name="remarks"
              label="Internal Remarks"
              value={form.remarks}
              onChange={handleField('remarks')}
              placeholder="Payment terms, preferred grade/resin specs, or key notes"
              rows={3}
            />

            {isEditMode && (
              <label className="customer-active-toggle">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={handleField('isActive')}
                />
                <span>Active customer profile</span>
              </label>
            )}
          </VerticalFormSection>

          <div className="customer-form-submit-bar">
            <Button
              variant="secondary"
              onClick={() => navigate(isEditMode ? `/customers/${id}` : ROUTES.CUSTOMERS)}
            >
              Cancel
            </Button>
            <Button type="submit" icon={Save} loading={saving}>
              {isEditMode ? 'Save Customer' : 'Create Customer'}
            </Button>
          </div>
        </VerticalForm>

        {/* Right Sticky Live Summary Preview */}
        <aside className="customer-preview-aside" aria-label="Live customer card preview">
          <div className="customer-preview-card">
            <div className="customer-preview-head">
              <span className="customer-preview-avatar">
                {getInitials(form.customerName || 'CU')}
              </span>
              <div>
                <span className="customer-preview-kicker">Profile Preview</span>
                <h3>{form.customerName.trim() || 'Customer Name'}</h3>
                <p>{form.contactPerson.trim() || 'Contact Person'}</p>
              </div>
            </div>

            <div className="customer-preview-meta">
              <div>
                <span>Mobile</span>
                <strong>{form.mobileNumber.trim() || '—'}</strong>
              </div>
              <div>
                <span>Location</span>
                <strong>{[form.city, form.state].filter(Boolean).join(', ') || '—'}</strong>
              </div>
              <div>
                <span>GSTIN</span>
                <strong>{form.gstNumber.trim() || 'Not provided'}</strong>
              </div>
              <div>
                <span>Account Owner</span>
                <strong>{assignedEmployeeName}</strong>
              </div>
            </div>

            {selectedLabelObjects.length > 0 && (
              <div className="customer-preview-labels">
                {selectedLabelObjects.map((lbl) => (
                  <LabelTag key={lbl._id} name={lbl.name} color={lbl.color} size="sm" />
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

