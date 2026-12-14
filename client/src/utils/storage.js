const KEYS = {
  ACCESS_TOKEN: 'vp_crm_access_token',
  REFRESH_TOKEN: 'vp_crm_refresh_token',
  ACTIVE_COMPANY_ID: 'vp_crm_active_company_id',
  SESSION_OWNER_ID: 'vp_crm_session_owner_id',
  QUICK_ACCOUNTS: 'vp_crm_quick_accounts'
};

// Remove legacy shared localStorage auth keys so separate tabs stay 100% isolated
const clearLegacySharedAuth = () => {
  try {
    localStorage.removeItem(KEYS.ACCESS_TOKEN);
    localStorage.removeItem(KEYS.REFRESH_TOKEN);
    localStorage.removeItem(KEYS.ACTIVE_COMPANY_ID);
  } catch {
    // Ignore storage access errors
  }
};

clearLegacySharedAuth();

export const tokenStorage = {
  getAccessToken: () => sessionStorage.getItem(KEYS.ACCESS_TOKEN),
  getRefreshToken: () => sessionStorage.getItem(KEYS.REFRESH_TOKEN),
  setTokens: ({ accessToken, refreshToken }) => {
    clearLegacySharedAuth();
    if (accessToken) sessionStorage.setItem(KEYS.ACCESS_TOKEN, accessToken);
    if (refreshToken) sessionStorage.setItem(KEYS.REFRESH_TOKEN, refreshToken);
  },
  clearTokens: () => {
    sessionStorage.removeItem(KEYS.ACCESS_TOKEN);
    sessionStorage.removeItem(KEYS.REFRESH_TOKEN);
    sessionStorage.removeItem(KEYS.ACTIVE_COMPANY_ID);
    sessionStorage.removeItem(KEYS.SESSION_OWNER_ID);
    clearLegacySharedAuth();
  },
  getSessionOwnerId: () => sessionStorage.getItem(KEYS.SESSION_OWNER_ID),
  setSessionOwnerId: (userId) => {
    if (userId) {
      sessionStorage.setItem(KEYS.SESSION_OWNER_ID, String(userId));
    } else {
      sessionStorage.removeItem(KEYS.SESSION_OWNER_ID);
    }
  },
  getActiveCompanyId: () => sessionStorage.getItem(KEYS.ACTIVE_COMPANY_ID),
  setActiveCompanyId: (companyId) => {
    if (companyId) {
      sessionStorage.setItem(KEYS.ACTIVE_COMPANY_ID, companyId);
    } else {
      sessionStorage.removeItem(KEYS.ACTIVE_COMPANY_ID);
    }
  },
  getQuickAccounts: () => {
    try {
      const raw = localStorage.getItem(KEYS.QUICK_ACCOUNTS);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },
  saveQuickAccount: ({ loginId, name, role }) => {
    if (!loginId) return [];
    const cleanId = String(loginId).trim().toLowerCase();
    const existing = tokenStorage.getQuickAccounts().filter((a) => a.loginId !== cleanId);
    const updated = [
      { loginId: cleanId, name: name || cleanId, role: role || '', lastSignedInAt: Date.now() },
      ...existing
    ].slice(0, 5);
    localStorage.setItem(KEYS.QUICK_ACCOUNTS, JSON.stringify(updated));
    return updated;
  },
  removeQuickAccount: (loginId) => {
    const cleanId = String(loginId || '').trim().toLowerCase();
    const updated = tokenStorage.getQuickAccounts().filter((a) => a.loginId !== cleanId);
    localStorage.setItem(KEYS.QUICK_ACCOUNTS, JSON.stringify(updated));
    return updated;
  }
};

