import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  User,
  X,
  Zap
} from 'lucide-react';
import vishwakarmaPlastLogo from '../../assets/images/vishwakarma-plast-logo.jpg';
import vishwakarmaExtrusionLogo from '../../assets/images/vishwakarma-extrusion-logo.jpg';
import { ROLE_LABELS } from '../../config/constants.js';
import { env } from '../../config/env.js';
import { ROUTES } from '../../config/routes.js';
import { useAuth } from '../../hooks/useAuth.js';
import { tokenStorage } from '../../utils/storage.js';
import './LoginPage.css';

const OPERATIONAL_PILLARS = [
  {
    code: '01',
    title: 'Pipeline & Enquiry Intelligence',
    subtitle: 'Structured lead tracking from first enquiry to closure'
  },
  {
    code: '02',
    title: '360° Customer Lifecycle',
    subtitle: 'Unified history of follow-ups, remarks, and orders'
  },
  {
    code: '03',
    title: 'GST Quotations & Performance',
    subtitle: 'Instant PDF proposals and real-time sales insights'
  }
];

export default function LoginPage() {
  const navigate = useNavigate();
  const { isAuthenticated, isBootstrapping, login } = useAuth();

  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [showResetHint, setShowResetHint] = useState(false);
  const [rememberQuick, setRememberQuick] = useState(true);
  const [quickAccounts, setQuickAccounts] = useState(() => tokenStorage.getQuickAccounts());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [typingField, setTypingField] = useState(null);
  const [typingPulseKey, setTypingPulseKey] = useState(0);
  const typingTimerRef = useRef(null);
  const passwordInputRef = useRef(null);

  useEffect(() => {
    const handlePickQuickAccount = (acc) => {
    setLoginId(acc.loginId);
    setFieldErrors((prev) => ({ ...prev, loginId: '' }));
    setApiError('');
    triggerTypingGlass('loginId');
    passwordInputRef.current?.focus();
  };

  const handleRemoveQuickAccount = (e, accLoginId) => {
    e.stopPropagation();
    setQuickAccounts(tokenStorage.removeQuickAccount(accLoginId));
  };

  return () => {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    };
  }, []);

  if (!isBootstrapping && isAuthenticated) {
    return <Navigate to={ROUTES.HOME} replace />;
  }

  const triggerTypingGlass = (fieldName) => {
    setTypingField(fieldName);
    setTypingPulseKey((k) => k + 1);
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      setTypingField(null);
    }, 420);
  };

  const validate = () => {
    const errors = {};
    if (!loginId.trim()) {
      errors.loginId = 'Login ID is required';
    }
    if (!password) {
      errors.password = 'Password is required';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const data = await login({ loginId: loginId.trim(), password });
      if (rememberQuick && data?.user) {
        setQuickAccounts(
          tokenStorage.saveQuickAccount({
            loginId: data.user.loginId,
            name: data.user.name,
            role: data.user.role
          })
        );
      }
      navigate(ROUTES.HOME, { replace: true });
    } catch (err) {
      let msg;
      if (!err.response) {
        if (err.code === 'ECONNABORTED') {
          msg = 'Server wake-up timed out (Render cold start). Please click Sign In again.';
        } else {
          msg = `Unable to connect to the server (${env.apiBaseUrl}). Check VITE_API_BASE_URL, CORS, and backend status.`;
        }
      } else {
        msg =
          err.response?.data?.message ||
          'Invalid Login ID or password. Please try again.';
      }
      setApiError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePickQuickAccount = (acc) => {
    setLoginId(acc.loginId);
    setFieldErrors((prev) => ({ ...prev, loginId: '' }));
    setApiError('');
    triggerTypingGlass('loginId');
    passwordInputRef.current?.focus();
  };

  const handleRemoveQuickAccount = (e, accLoginId) => {
    e.stopPropagation();
    setQuickAccounts(tokenStorage.removeQuickAccount(accLoginId));
  };

  return (
    <div className="login-page">
      {/* LEFT PANEL: Deep Navy Architectural Brand Showcase */}
      <aside className="login-hero-pane" aria-label="Vishwakarma CRM overview">
        <div className="login-hero-ambient" aria-hidden="true" />
        <div className="login-hero-ambient-secondary" aria-hidden="true" />

        <div className="login-hero-content">
          <div className="login-hero-top">
            <p className="login-hero-eyebrow step-reveal step-1">
              VISHWAKARMA PLAST &amp; EXTRUSION TECHNIK
            </p>

            <h2 className="login-hero-headline step-reveal step-2">
              Engineered for High-Velocity Sales Operations.
            </h2>

            <div className="login-hero-rule step-reveal step-3" />

            <p className="login-hero-copy step-reveal step-4">
              Empowering Vishwakarma Plast and Vishwakarma Extrusion Technik with centralized
              enquiry management, deep customer intelligence, and seamless quotation-to-order
              execution.
            </p>
          </div>

          <div className="login-hero-bottom">
            <p className="login-units-label step-reveal step-5">
              ENTERPRISE SALES ARCHITECTURE
            </p>

            <div className="login-units-list">
              {OPERATIONAL_PILLARS.map((pillar, index) => (
                <div
                  key={pillar.code}
                  className="login-unit-row step-reveal"
                  style={{ animationDelay: `${0.44 + index * 0.08}s` }}
                >
                  <span className="login-unit-index">{pillar.code}</span>
                  <div className="login-unit-info">
                    <span className="login-unit-name">{pillar.title}</span>
                    <span className="login-unit-loc">{pillar.subtitle}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </aside>

      {/* RIGHT PANEL: Animated Aurora Gradient + Frosted Glass Form Card */}
      <section className="login-form-pane">
        <div className="login-form-gradient-layer" aria-hidden="true" />
        <div className="login-form-orb login-form-orb-1" aria-hidden="true" />
        <div className="login-form-orb login-form-orb-2" aria-hidden="true" />
        <div className="login-form-orb login-form-orb-3" aria-hidden="true" />

        <div className="login-form-card">
          <div className="login-card-specular" aria-hidden="true" />

          <div className="login-brand login-brand-dual step-reveal step-1">
            <img
              src={vishwakarmaPlastLogo}
              alt="Vishwakarma Plast"
              className="login-brand-logo"
            />
            <span className="login-brand-divider" aria-hidden="true" />
            <img
              src={vishwakarmaExtrusionLogo}
              alt="Vishwakarma Extrusion Technik"
              className="login-brand-logo"
            />
          </div>

          <header className="login-header step-reveal step-2">
            <h1 className="login-title">Sign in to your account</h1>
            <p className="login-subtitle">
              Enter your assigned credentials to access your workspace.
            </p>
          </header>

          {apiError && (
            <div className="login-alert login-alert-error anim-shake" role="alert">
              <AlertCircle size={15} className="login-alert-icon" />
              <span>{apiError}</span>
            </div>
          )}

          <form className="vertical-form" onSubmit={handleSubmit} noValidate>
            <div className="vertical-form-field login-field-group step-reveal step-3">
              <label htmlFor="loginId" className="vertical-form-label login-label">
                Login ID
              </label>
              <div
                className={`login-input-wrap ${
                  fieldErrors.loginId ? 'is-error' : ''
                } ${loginId.trim() ? 'is-filled' : ''} ${
                  typingField === 'loginId' ? 'is-typing' : ''
                }`}
              >
                {typingField === 'loginId' && (
                  <span
                    key={`id-${typingPulseKey}`}
                    className="login-input-glass-ripple"
                    aria-hidden="true"
                  />
                )}
                <span className="login-input-badge" aria-hidden="true">
                  <User size={15} className="login-input-icon" />
                </span>
                <input
                  id="loginId"
                  name="loginId"
                  type="text"
                  autoComplete="username"
                  placeholder="Enter your login ID"
                  className="login-input"
                  value={loginId}
                  onChange={(e) => {
                    setLoginId(e.target.value);
                    triggerTypingGlass('loginId');
                    if (fieldErrors.loginId) {
                      setFieldErrors((prev) => ({ ...prev, loginId: '' }));
                    }
                  }}
                  disabled={isSubmitting}
                />
              </div>
              {fieldErrors.loginId && (
                <p className="login-field-error">{fieldErrors.loginId}</p>
              )}
            </div>

            <div className="vertical-form-field login-field-group step-reveal step-4">
              <label htmlFor="password" className="vertical-form-label login-label">
                Password
              </label>
              <div
                className={`login-input-wrap ${
                  fieldErrors.password ? 'is-error' : ''
                } ${password ? 'is-filled' : ''} ${
                  typingField === 'password' ? 'is-typing' : ''
                }`}
              >
                {typingField === 'password' && (
                  <span
                    key={`pw-${typingPulseKey}`}
                    className="login-input-glass-ripple"
                    aria-hidden="true"
                  />
                )}
                <span className="login-input-badge" aria-hidden="true">
                  <Lock size={15} className="login-input-icon" />
                </span>
                <input
                  ref={passwordInputRef}
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="login-input"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    triggerTypingGlass('password');
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({ ...prev, password: '' }));
                    }
                  }}
                  disabled={isSubmitting}
                />
                <button
                  type="button"
                  className="login-password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="login-field-error">{fieldErrors.password}</p>
              )}

              <div className="login-forgot-row">
                <label className="login-remember-check">
                  <input
                    type="checkbox"
                    checked={rememberQuick}
                    onChange={(e) => setRememberQuick(e.target.checked)}
                  />
                  <span>Remember for quick login</span>
                </label>
                <button
                  type="button"
                  className="login-forgot-btn"
                  onClick={() => setShowResetHint((prev) => !prev)}
                >
                  Forgot password?
                </button>
              </div>
            </div>

            {showResetHint && (
              <div className="login-alert login-alert-info" role="status">
                <KeyRound size={15} className="login-alert-icon" />
                <span>
                  Please contact your Super Admin or Company Admin to reset your
                  password.
                </span>
              </div>
            )}

            <button
              type="submit"
              className="login-submit-btn step-reveal step-5"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={16} className="login-spinner" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight size={16} className="login-submit-arrow" />
                </>
              )}
            </button>
          </form>

          {quickAccounts.length > 0 && (
            <div className="login-quick-section" aria-label="Quick login saved accounts">
              <div className="login-quick-head">
                <Zap size={12} />
                <span>Quick Login (Saved on this device)</span>
              </div>
              <div className="login-quick-chips">
                {quickAccounts.map((acc) => {
                  const isActiveChip =
                    loginId.trim().toLowerCase() === acc.loginId.toLowerCase();
                  return (
                    <div
                      key={acc.loginId}
                      className={`login-quick-chip ${isActiveChip ? 'is-selected' : ''}`}
                    >
                      <button
                        type="button"
                        className="login-quick-chip-btn"
                        onClick={() => handlePickQuickAccount(acc)}
                        title={`${acc.name} (${ROLE_LABELS[acc.role] || acc.role || 'User'})`}
                      >
                        <span className="login-quick-avatar">
                          {String(acc.name || acc.loginId).charAt(0).toUpperCase()}
                        </span>
                        <span className="login-quick-meta">
                          <strong>{acc.name}</strong>
                          <small>@{acc.loginId}</small>
                        </span>
                      </button>
                      <button
                        type="button"
                        className="login-quick-remove"
                        onClick={(e) => handleRemoveQuickAccount(e, acc.loginId)}
                        aria-label={`Remove ${acc.loginId} from quick login`}
                      >
                        <X size={11} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <footer className="login-footer step-reveal step-6">
            <span className="login-footer-line" />
            <p className="login-footer-note">
              Protected by encrypted JWT sessions &amp; role-based access
            </p>
          </footer>
        </div>
      </section>
    </div>
  );
}
