import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import FormInput from '../../components/forms/FormInput.jsx';
import VerticalForm, { VerticalFormSection } from '../../components/forms/VerticalForm.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import { ROLE_LABELS } from '../../config/constants.js';
import { ROUTES } from '../../config/routes.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useToast } from '../../hooks/useToast.js';
import { authService } from '../../services/authService.js';
import './ChangePasswordPage.css';

export default function ChangePasswordPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const handleField = (field) => (e) => {
    const value = e.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  const validate = () => {
    const next = {};
    if (!form.currentPassword || form.currentPassword.length < 4) {
      next.currentPassword = 'Current password is required (min 4 characters).';
    }
    if (!form.newPassword || form.newPassword.length < 6) {
      next.newPassword = 'New password must be at least 6 characters.';
    } else if (form.newPassword === form.currentPassword) {
      next.newPassword = 'New password must be different from your current password.';
    }
    if (form.confirmPassword !== form.newPassword) {
      next.confirmPassword = 'Passwords do not match.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      await authService.changePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword
      });
      toast.success('Password updated successfully.');
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      navigate(ROUTES.HOME);
    } catch (err) {
      toast.error(err.message || 'Unable to update password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="cpw-page">
      <PageHeader
        title="Change Password"
        subtitle="Update your account credentials safely without affecting company data"
        actions={
          <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(ROUTES.HOME)}>
            Back to Dashboard
          </Button>
        }
      />

      <div className="cpw-workspace">
        <VerticalForm onSubmit={handleSubmit}>
          <VerticalFormSection
            step="01"
            title="Account Security"
            description={`Signed in as ${user?.name || 'User'} (${
              ROLE_LABELS[user?.role] || user?.role || ''
            })`}
          >
            <FormInput
              name="currentPassword"
              label="Current Password"
              icon={Lock}
              type="password"
              value={form.currentPassword}
              onChange={handleField('currentPassword')}
              placeholder="Enter current password"
              required
              error={errors.currentPassword}
            />

            <FormInput
              name="newPassword"
              label="New Password"
              icon={KeyRound}
              type="password"
              value={form.newPassword}
              onChange={handleField('newPassword')}
              placeholder="Minimum 6 characters"
              required
              error={errors.newPassword}
            />

            <FormInput
              name="confirmPassword"
              label="Confirm New Password"
              icon={KeyRound}
              type="password"
              value={form.confirmPassword}
              onChange={handleField('confirmPassword')}
              placeholder="Re-enter new password"
              required
              error={errors.confirmPassword}
            />
          </VerticalFormSection>

          <div className="cpw-submit-bar">
            <Button variant="secondary" onClick={() => navigate(ROUTES.HOME)}>
              Cancel
            </Button>
            <Button type="submit" icon={ShieldCheck} loading={saving}>
              Update Password
            </Button>
          </div>
        </VerticalForm>

        <aside className="cpw-aside">
          <div className="cpw-info-card">
            <span className="cpw-kicker">Password Guidelines</span>
            <h3>Keep Your Workspace Secure</h3>
            <ul>
              <li>Use at least 6 characters with letters and numbers.</li>
              <li>Avoid reusing passwords shared across external websites.</li>
              <li>You will remain signed in on this device after updating.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

