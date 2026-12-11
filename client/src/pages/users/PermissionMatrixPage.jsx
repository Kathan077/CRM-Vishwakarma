import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Check,
  Lock,
  Pencil,
  RotateCcw,
  Save,
  Shield,
  ShieldCheck
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import Loader from '../../components/common/Loader.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import { ROLES, ROLE_LABELS } from '../../config/constants.js';
import { ACTION_META, ACTIONS, MODULE_META, MODULES } from '../../config/permissions.js';
import { ROUTES } from '../../config/routes.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useToast } from '../../hooks/useToast.js';
import { userService } from '../../services/userService.js';
import { getInitials } from '../../utils/formatters.js';
import './PermissionMatrixPage.css';

const LOCKED_COMPANY_WRITE_ACTIONS = new Set([
  ACTIONS.ADD,
  ACTIONS.EDIT,
  ACTIONS.DELETE,
  ACTIONS.ASSIGN,
  ACTIONS.APPROVE,
  ACTIONS.EXPORT
]);

function normalizeMatrix(rawPermissions = {}, targetRole) {
  const isTargetSuperAdmin = targetRole === ROLES.SUPER_ADMIN;
  const matrix = {};

  for (const mod of MODULE_META) {
    matrix[mod.key] = {};
    for (const act of ACTION_META) {
      const lockedFalse =
        !isTargetSuperAdmin &&
        mod.key === MODULES.COMPANIES &&
        LOCKED_COMPANY_WRITE_ACTIONS.has(act.key);
      matrix[mod.key][act.key] = lockedFalse ? false : Boolean(rawPermissions?.[mod.key]?.[act.key]);
    }
  }
  return matrix;
}

export default function PermissionMatrixPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user: actor, refreshProfile } = useAuth();
  const toast = useToast();

  const [targetUser, setTargetUser] = useState(null);
  const [matrix, setMatrix] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadingTemplate, setLoadingTemplate] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;

    const loadUserPermissions = async () => {
      setLoading(true);
      try {
        const data = await userService.getUser(id);
        if (!active) return;
        setTargetUser(data);
        setMatrix(normalizeMatrix(data.effectivePermissions, data.role));
      } catch (err) {
        toast.error(err.message || 'Unable to load permission matrix.');
        navigate(ROUTES.USERS, { replace: true });
      } finally {
        if (active) setLoading(false);
      }
    };

    loadUserPermissions();
    return () => {
      active = false;
    };
  }, [id, navigate, toast]);

  const isActorSuperAdmin = actor?.role === ROLES.SUPER_ADMIN;
  const isReadOnlyProtected =
    targetUser &&
    !isActorSuperAdmin &&
    [ROLES.SUPER_ADMIN, ROLES.COMPANY_ADMIN].includes(targetUser.role);

  const isCellLocked = (moduleKey, actionKey) => {
    if (isReadOnlyProtected) return true;
    if (!targetUser) return false;
    return (
      targetUser.role !== ROLES.SUPER_ADMIN &&
      moduleKey === MODULES.COMPANIES &&
      LOCKED_COMPANY_WRITE_ACTIONS.has(actionKey)
    );
  };

  const toggleCell = (moduleKey, actionKey) => {
    if (isCellLocked(moduleKey, actionKey)) return;
    setMatrix((prev) => ({
      ...prev,
      [moduleKey]: {
        ...prev[moduleKey],
        [actionKey]: !prev[moduleKey]?.[actionKey]
      }
    }));
  };

  const toggleModuleRow = (moduleKey) => {
    if (isReadOnlyProtected) return;
    setMatrix((prev) => {
      const currentRow = prev[moduleKey] || {};
      const unlockedActions = ACTION_META.filter((act) => !isCellLocked(moduleKey, act.key));
      const allEnabled = unlockedActions.every((act) => Boolean(currentRow[act.key]));
      const nextRow = { ...currentRow };
      for (const act of unlockedActions) {
        nextRow[act.key] = !allEnabled;
      }
      return {
        ...prev,
        [moduleKey]: nextRow
      };
    });
  };

  const handleLoadRoleDefault = async () => {
    if (!targetUser || isReadOnlyProtected) return;
    setLoadingTemplate(true);
    try {
      const template = await userService.getRoleTemplate(targetUser.role);
      setMatrix(normalizeMatrix(template, targetUser.role));
      toast.info(
        `Loaded default ${ROLE_LABELS[targetUser.role]} template. Click Save Permissions to apply.`
      );
    } catch (err) {
      toast.error(err.message || 'Unable to load role default template.');
    } finally {
      setLoadingTemplate(false);
    }
  };

  const handleSave = async () => {
    if (!targetUser || isReadOnlyProtected) return;
    setSaving(true);
    try {
      const updated = await userService.updateUserPermissions(id, matrix);
      setTargetUser(updated);
      setMatrix(normalizeMatrix(updated.effectivePermissions, updated.role));
      if (actor?._id === id) {
        await refreshProfile();
      }
      toast.success(`Permissions saved for ${updated.name}.`);
    } catch (err) {
      toast.error(err.message || 'Failed to save permission matrix.');
    } finally {
      setSaving(false);
    }
  };

  const enabledStats = useMemo(() => {
    let enabled = 0;
    const total = MODULE_META.length * ACTION_META.length;
    for (const mod of MODULE_META) {
      for (const act of ACTION_META) {
        if (matrix[mod.key]?.[act.key]) enabled += 1;
      }
    }
    return { enabled, total };
  }, [matrix]);

  if (loading || !targetUser) {
    return <Loader label="Loading 12×7 permission matrix..." />;
  }

  const assignedCompany =
    Array.isArray(targetUser.assignedCompanyIds) && targetUser.assignedCompanyIds.length > 0
      ? targetUser.assignedCompanyIds[0]
      : null;

  return (
    <div className="matrix-page">
      <PageHeader
        title="Granular Permission Matrix"
        subtitle="Configure module-by-action access across all 12 CRM modules and 7 action types"
        actions={
          <div className="matrix-header-actions">
            <Button
              variant="secondary"
              icon={Pencil}
              onClick={() => navigate(`/users/${id}/edit`)}
            >
              Edit Profile
            </Button>
            <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(ROUTES.USERS)}>
              Back to Users
            </Button>
          </div>
        }
      />

      {/* User Summary & Controls Strip */}
      <section className="matrix-summary-card">
        <div className="matrix-user-profile">
          <span className="matrix-user-avatar">{getInitials(targetUser.name)}</span>
          <div className="matrix-user-meta">
            <div className="matrix-user-title-row">
              <h2>{targetUser.name}</h2>
              <span className="matrix-login-chip">@{targetUser.loginId}</span>
            </div>
            <div className="matrix-user-badges">
              <span className="matrix-role-chip">
                <Shield size={12} />
                <span>{ROLE_LABELS[targetUser.role] || targetUser.role}</span>
              </span>
              {targetUser.role === ROLES.SUPER_ADMIN ? (
                <span className="matrix-company-chip is-global">
                  <Building2 size={12} />
                  <span>All Companies</span>
                </span>
              ) : assignedCompany ? (
                <span className="matrix-company-chip">
                  <Building2 size={12} />
                  <span>
                    [{assignedCompany.codePrefix}] {assignedCompany.name}
                  </span>
                </span>
              ) : null}
              <span className="matrix-count-chip">
                <ShieldCheck size={12} />
                <span>
                  {enabledStats.enabled} / {enabledStats.total} permissions enabled
                </span>
              </span>
            </div>
          </div>
        </div>

        <div className="matrix-toolbar-actions">
          <Button
            variant="secondary"
            icon={RotateCcw}
            loading={loadingTemplate}
            disabled={isReadOnlyProtected || saving}
            onClick={handleLoadRoleDefault}
          >
            Load Role Default
          </Button>
          <Button
            icon={Save}
            loading={saving}
            disabled={isReadOnlyProtected}
            onClick={handleSave}
          >
            Save Permissions
          </Button>
        </div>
      </section>

      {isReadOnlyProtected && (
        <div className="matrix-warning-banner" role="alert">
          <AlertTriangle size={17} />
          <span>
            Company Admins cannot modify permissions for Super Admin or fellow Company Admin
            accounts. Matrix is displayed in read-only mode.
          </span>
        </div>
      )}

      {/* 12x7 Permission Matrix Table */}
      <section className="matrix-table-card">
        <div className="matrix-table-scroll">
          <table className="matrix-table">
            <thead>
              <tr>
                <th className="matrix-col-module">CRM Module (12)</th>
                <th className="matrix-col-row-toggle">Quick Row</th>
                {ACTION_META.map((act) => (
                  <th key={act.key} className="matrix-col-action">
                    {act.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MODULE_META.map((mod) => {
                const row = matrix[mod.key] || {};
                const unlockedActions = ACTION_META.filter((act) => !isCellLocked(mod.key, act.key));
                const allUnlockedChecked =
                  unlockedActions.length > 0 &&
                  unlockedActions.every((act) => Boolean(row[act.key]));

                return (
                  <tr key={mod.key}>
                    <td className="matrix-module-cell">
                      <div className="matrix-module-name">{mod.label}</div>
                      <div className="matrix-module-desc">{mod.desc}</div>
                    </td>

                    <td className="matrix-row-toggle-cell">
                      <button
                        type="button"
                        className={`matrix-row-all-btn ${allUnlockedChecked ? 'is-active' : ''}`}
                        disabled={isReadOnlyProtected || unlockedActions.length === 0}
                        onClick={() => toggleModuleRow(mod.key)}
                        title={`Toggle all unlocked permissions for ${mod.label}`}
                      >
                        {allUnlockedChecked ? 'All On' : 'All'}
                      </button>
                    </td>

                    {ACTION_META.map((act) => {
                      const checked = Boolean(row[act.key]);
                      const locked = isCellLocked(mod.key, act.key);

                      return (
                        <td key={act.key} className="matrix-action-cell">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={checked}
                            aria-label={`${mod.label} — ${act.label}`}
                            disabled={locked}
                            onClick={() => toggleCell(mod.key, act.key)}
                            className={`matrix-switch-btn ${checked ? 'is-on' : 'is-off'} ${
                              locked ? 'is-locked' : ''
                            }`}
                            title={
                              locked
                                ? 'Locked for this role'
                                : `${checked ? 'Disable' : 'Enable'} ${act.label} on ${mod.label}`
                            }
                          >
                            {locked ? (
                              <Lock size={13} />
                            ) : checked ? (
                              <Check size={14} strokeWidth={2.8} />
                            ) : (
                              <span className="matrix-switch-dash" />
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <footer className="matrix-footer-legend">
          <div className="matrix-legend-items">
            <span className="matrix-legend-item">
              <span className="matrix-legend-dot is-on">
                <Check size={11} strokeWidth={3} />
              </span>
              Allowed
            </span>
            <span className="matrix-legend-item">
              <span className="matrix-legend-dot is-off" />
              Denied
            </span>
            <span className="matrix-legend-item">
              <span className="matrix-legend-dot is-locked">
                <Lock size={11} />
              </span>
              Role-Locked (e.g. Company configuration write access reserved for Super Admin)
            </span>
          </div>

          <Button
            icon={Save}
            size="sm"
            loading={saving}
            disabled={isReadOnlyProtected}
            onClick={handleSave}
          >
            Save Permissions
          </Button>
        </footer>
      </section>
    </div>
  );
}

