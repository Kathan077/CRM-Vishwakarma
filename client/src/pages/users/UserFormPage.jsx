import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  AtSign,
  Building2,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  User
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import Loader from '../../components/common/Loader.jsx';
import FormInput from '../../components/forms/FormInput.jsx';
import FormSelect from '../../components/forms/FormSelect.jsx';
import VerticalForm, { VerticalFormSection } from '../../components/forms/VerticalForm.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import { ROLES, ROLE_LABELS } from '../../config/constants.js';
import { ROUTES } from '../../config/routes.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useCompany } from '../../hooks/useCompany.js';
import { useToast } from '../../hooks/useToast.js';
import { userService } from '../../services/userService.js';
import { isValidEmail } from '../../utils/validators.js';
import './UserFormPage.css';

const ROLE_SUMMARIES = {
  [ROLES.SUPER_ADMIN]: {
    title: 'Global Platform Owner',
    bullets: [
      'Creates & switches across all business companies',
      'Full permission control over all 12 CRM modules',
      'Creates Company Admins, Managers & Sales team members'
    ]
  },
  [ROLES.COMPANY_ADMIN]: {
    title: 'Single-Company Administrator',
    bullets: [
      'Full operational control inside assigned company only',
      'Creates & manages Managers and Sales Employees',
      'Approves quotations, orders, and configures targets'
    ]
  },
  [ROLES.MANAGER]: {
    title: 'Sales & Team Manager',
    bullets: [
      'Oversees all leads, customers & follow-ups in company',
      'Assigns leads and orders to Sales Employees',
      'Cannot modify company setup or user roles'
    ]
  },
  [ROLES.SALES_EMPLOYEE]: {
    title: 'Sales Executive',
    bullets: [
      'Sees only assigned leads, customers, follow-ups & quotations',
      'Tracks personal conversion target & pending tasks',
      'Permissions can be fine-tuned in the 12×7 matrix'
    ]
  }
};

export default function UserFormPage() {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const { user: actor } = useAuth();
  const { companies, activeCompany } = useCompany();
  const toast = useToast();

  const isSuperAdmin = actor?.role === ROLES.SUPER_ADMIN;

  const [form, setForm] = useState({
    name: '',
    loginId: '',
    email: '',
    phone: '',
    password: '',
    role: isSuperAdmin ? ROLES.SALES_EMPLOYEE : ROLES.SALES_EMPLOYEE,
    assignedCompanyIds: activeCompany?._id
      ? [activeCompany._id]
      : companies[0]?._id
        ? [companies[0]._id]
        : [],
    isActive: true
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(isEditMode);
  const [saving, setSaving] = useState(false);

  // Sync default company selection when activeCompany or companies load in create mode
  useEffect(() => {
    if (isEditMode) return;
    setForm((prev) => {
      if (prev.assignedCompanyIds.length > 0) return prev;
      const defaultId = activeCompany?._id || companies[0]?._id;
      return defaultId
        ? { ...prev, assignedCompanyIds: [defaultId] }
        : prev;
    });
  }, [isEditMode, activeCompany?._id, companies]);

  useEffect(() => {
    if (!isEditMode) return;
    let active = true;

    const loadUser = async () => {
      setLoading(true);
      try {
        const data = await userService.getUser(id);
        if (!active) return;

        const assignedIds = Array.isArray(data.assignedCompanyIds)
          ? data.assignedCompanyIds
              .map((item) => item?._id || item)
              .filter(Boolean)
          : [];

        setForm({
          name: data.name || '',
          loginId: data.loginId || '',
          email: data.email || '',
          phone: data.phone || '',
          password: '',
          role: data.role || ROLES.SALES_EMPLOYEE,
          assignedCompanyIds:
            assignedIds.length > 0
              ? assignedIds
              : activeCompany?._id
                ? [activeCompany._id]
                : [],
          isActive: data.isActive !== false
        });
      } catch (err) {
        toast.error(err.message || 'Unable to load user details.');
        navigate(ROUTES.USERS, { replace: true });
      } finally {
        if (active) setLoading(false);
      }
    };

    loadUser();
    return () => {
      active = false;
    };
  }, [id, isEditMode, activeCompany?._id, navigate, toast]);

  const handleField = (field) => (event) => {
    const value =
      event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((prev) => ({
      ...prev,
      [field]: field === 'loginId' ? value.toLowerCase().replace(/\s+/g, '') : value
    }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const roleOptions = isSuperAdmin
    ? [
        { value: ROLES.SUPER_ADMIN, label: ROLE_LABELS[ROLES.SUPER_ADMIN] },
        { value: ROLES.COMPANY_ADMIN, label: ROLE_LABELS[ROLES.COMPANY_ADMIN] },
        { value: ROLES.MANAGER, label: ROLE_LABELS[ROLES.MANAGER] },
        { value: ROLES.SALES_EMPLOYEE, label: ROLE_LABELS[ROLES.SALES_EMPLOYEE] }
      ]
    : [
        { value: ROLES.MANAGER, label: ROLE_LABELS[ROLES.MANAGER] },
        { value: ROLES.SALES_EMPLOYEE, label: ROLE_LABELS[ROLES.SALES_EMPLOYEE] }
      ];

  const toggleCompanySelection = (targetId) => {
    setForm((prev) => {
      const exists = prev.assignedCompanyIds.includes(targetId);
      const next = exists
        ? prev.assignedCompanyIds.filter((cid) => cid !== targetId)
        : [...prev.assignedCompanyIds, targetId];
      return { ...prev, assignedCompanyIds: next };
    });
    if (errors.assignedCompanyIds) {
      setErrors((prev) => ({ ...prev, assignedCompanyIds: '' }));
    }
  };

  const plastGroupIds = companies
    .filter((c) => c.sharedGroup === 'vishwakarma-plast')
    .map((c) => c._id);

  const selectPlastBoth = () => {
    if (plastGroupIds.length === 0) return;
    setForm((prev) => ({ ...prev, assignedCompanyIds: plastGroupIds }));
    if (errors.assignedCompanyIds) {
      setErrors((prev) => ({ ...prev, assignedCompanyIds: '' }));
    }
  };

  const validate = () => {
    const next = {};

    if (!form.name.trim() || form.name.trim().length < 2) {
      next.name = 'Full name is required (at least 2 characters).';
    }

    if (!isEditMode) {
      if (!form.loginId.trim() || form.loginId.trim().length < 3) {
        next.loginId = 'Login ID must be at least 3 characters (no spaces).';
      }
      if (!form.password || form.password.length < 6) {
        next.password = 'Password must be at least 6 characters.';
      }
    } else if (form.password && form.password.length < 6) {
      next.password = 'New password must be at least 6 characters.';
    }

    if (form.email.trim() && !isValidEmail(form.email.trim())) {
      next.email = 'Please enter a valid email address.';
    }

    if (!form.role) {
      next.role = 'Please select a role.';
    }

    if (form.role !== ROLES.SUPER_ADMIN) {
      const targetCompanies =
        isSuperAdmin || companies.length > 1
          ? form.assignedCompanyIds
          : activeCompany?._id
            ? [activeCompany._id]
            : form.assignedCompanyIds;
      if (!targetCompanies || targetCompanies.length === 0) {
        next.assignedCompanyIds = 'Select at least one assigned company for this user.';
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
      const resolvedCompanyIds =
        form.role === ROLES.SUPER_ADMIN
          ? []
          : isSuperAdmin || companies.length > 1
            ? form.assignedCompanyIds
            : activeCompany?._id
              ? [activeCompany._id]
              : form.assignedCompanyIds;

      if (isEditMode) {
        const payload = {
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          role: form.role,
          assignedCompanyIds: resolvedCompanyIds,
          isActive: form.isActive
        };
        if (form.password) {
          payload.password = form.password;
        }
        await userService.updateUser(id, payload);
        toast.success('User account updated successfully.');
        navigate(ROUTES.USERS);
      } else {
        const created = await userService.createUser({
          loginId: form.loginId.trim(),
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          password: form.password,
          role: form.role,
          assignedCompanyIds: resolvedCompanyIds
        });
        toast.success(`User @${created.loginId} created! You can customize permissions anytime.`);
        navigate(`/users/${created._id}/permissions`);
      }
    } catch (err) {
      toast.error(err.message || 'Unable to save user.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <Loader label="Loading user account..." />;
  }

  const roleMeta = ROLE_SUMMARIES[form.role] || ROLE_SUMMARIES[ROLES.SALES_EMPLOYEE];

  return (
    <div className="user-form-page">
      <PageHeader
        title={isEditMode ? 'Edit User Account' : 'Create New User'}
        subtitle={
          isEditMode
            ? 'Update credentials, company assignment, or active login status'
            : 'Provision an individual login ID and assign role & company scope'
        }
        actions={
          <div className="user-form-header-actions">
            {isEditMode && (
              <Button
                variant="secondary"
                icon={KeyRound}
                onClick={() => navigate(`/users/${id}/permissions`)}
              >
                Permission Matrix
              </Button>
            )}
            <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(ROUTES.USERS)}>
              Back to Users
            </Button>
          </div>
        }
      />

      <div className="user-form-workspace">
        <VerticalForm onSubmit={handleSubmit}>
          <VerticalFormSection
            step="01"
            title="Identity & Login Credentials"
            description="Every team member signs in with their unique Login ID and personal password."
          >
            <FormInput
              name="name"
              label="Full Name"
              icon={User}
              value={form.name}
              onChange={handleField('name')}
              placeholder="e.g. Rajesh Patel"
              required
              error={errors.name}
            />

            <FormInput
              name="loginId"
              label="Login ID"
              icon={AtSign}
              value={form.loginId}
              onChange={handleField('loginId')}
              placeholder="e.g. rajesh.vp1"
              required={!isEditMode}
              disabled={isEditMode}
              helperText={
                isEditMode
                  ? 'Login ID is immutable after account creation.'
                  : 'Lowercase username without spaces (min 3 characters).'
              }
              error={errors.loginId}
            />

            <FormInput
              name="email"
              label="Work Email Address"
              icon={Mail}
              type="email"
              value={form.email}
              onChange={handleField('email')}
              placeholder="e.g. rajesh@vishwakarmaplast.com"
              error={errors.email}
            />

            <FormInput
              name="phone"
              label="Phone Number"
              icon={Phone}
              value={form.phone}
              onChange={handleField('phone')}
              placeholder="e.g. +91-9876543210"
            />

            <FormInput
              name="password"
              label={isEditMode ? 'Reset Password (Optional)' : 'Initial Password'}
              icon={Lock}
              type="password"
              value={form.password}
              onChange={handleField('password')}
              placeholder={isEditMode ? 'Leave blank to keep current password' : 'Min 6 characters'}
              required={!isEditMode}
              helperText={
                isEditMode
                  ? 'Enter a new password only if you want to reset this user’s login password.'
                  : 'User can sign in immediately with this password.'
              }
              error={errors.password}
            />
          </VerticalFormSection>

          <VerticalFormSection
            step="02"
            title="Role & Company Allocation"
            description="Controls data isolation and loads default 12×7 module permissions."
          >
            <FormSelect
              name="role"
              label="Assigned Role"
              value={form.role}
              onChange={handleField('role')}
              options={roleOptions}
              required
              error={errors.role}
              helperText={
                isEditMode
                  ? 'Changing the role automatically applies that role’s default permission matrix.'
                  : 'After saving, you can fine-tune individual permissions on the 12×7 matrix.'
              }
            />

            {form.role === ROLES.SUPER_ADMIN ? (
              <div className="user-scope-banner is-global">
                <ShieldCheck size={17} />
                <div>
                  <strong>All Companies Scope</strong>
                  <p>
                    Super Admin accounts are platform-wide and automatically access all active
                    companies.
                  </p>
                </div>
              </div>
            ) : isSuperAdmin || companies.length > 1 ? (
              <div className="user-company-picker">
                <div className="user-company-picker-head">
                  <label className="user-company-picker-label">
                    Assigned Companies <span aria-hidden="true">*</span>
                  </label>
                  {plastGroupIds.length > 1 && (
                    <button
                      type="button"
                      className="user-company-quick-btn"
                      onClick={selectPlastBoth}
                    >
                      Select Both Plast Units
                    </button>
                  )}
                </div>

                <div className="user-company-grid">
                  {companies.map((c) => {
                    const checked = form.assignedCompanyIds.includes(c._id);
                    return (
                      <label
                        key={c._id}
                        className={`user-company-option ${checked ? 'is-selected' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCompanySelection(c._id)}
                        />
                        <span className="user-company-opt-prefix">{c.codePrefix}</span>
                        <span className="user-company-opt-body">
                          <span className="user-company-opt-name">{c.name}</span>
                          <span className="user-company-opt-meta">
                            {c.sharedGroup === 'vishwakarma-plast'
                              ? 'Shared Plast CRM Pool'
                              : 'Isolated Unit DB'}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>

                {errors.assignedCompanyIds && (
                  <p className="user-company-error">{errors.assignedCompanyIds}</p>
                )}
                <p className="user-company-helper">
                  Assign both Plast Proprietor &amp; Partner for Plast staff, or Extrusion Technik
                  alone for completely isolated Extrusion data.
                </p>
              </div>
            ) : (
              <div className="user-scope-banner">
                <Building2 size={17} />
                <div>
                  <strong>{activeCompany?.name || 'Current Company'}</strong>
                  <p>
                    Company Admins automatically provision team members inside their assigned
                    company.
                  </p>
                </div>
              </div>
            )}

            {isEditMode && (
              <label className="user-active-toggle">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={handleField('isActive')}
                />
                <span>Active account (user is permitted to sign in)</span>
              </label>
            )}
          </VerticalFormSection>

          <div className="user-form-submit-bar">
            <Button variant="secondary" onClick={() => navigate(ROUTES.USERS)}>
              Cancel
            </Button>
            <Button type="submit" icon={Save} loading={saving}>
              {isEditMode ? 'Save Changes' : 'Create User & Set Permissions'}
            </Button>
          </div>
        </VerticalForm>

        {/* Right Sticky Role Summary Card */}
        <aside className="user-role-aside" aria-label="Selected role capabilities">
          <div className="user-role-aside-card">
            <div className="user-role-aside-header">
              <span className="user-role-aside-kicker">Role Blueprint</span>
              <h3>{ROLE_LABELS[form.role] || form.role}</h3>
              <p>{roleMeta.title}</p>
            </div>

            <ul className="user-role-aside-list">
              {roleMeta.bullets.map((line) => (
                <li key={line}>
                  <CheckCircle2 size={15} />
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            {isEditMode && (
              <div className="user-role-aside-footer">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={KeyRound}
                  onClick={() => navigate(`/users/${id}/permissions`)}
                >
                  Open 12×7 Permission Matrix
                </Button>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

