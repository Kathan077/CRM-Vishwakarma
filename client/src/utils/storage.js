const KEYS = {
  ACCESS_TOKEN: 'vp_crm_access_token',
  REFRESH_TOKEN: 'vp_crm_refresh_token',
  ACTIVE_COMPANY_ID: 'vp_crm_active_company_id',
  QUICK_ACCOUNTS: 'vp_crm_quick_accounts'
};

export const tokenStorage = {
  getAccessToken: () => localStorage.getItem(KEYS.ACCESS_TOKEN),
  getRefreshToken: () => localStorage.getItem(KEYS.REFRESH_TOKEN),
  setTokens: ({ accessToken, refreshToken }) => {
    if (accessToken) localStorage.setItem(KEYS.ACCESS_TOKEN, accessToken);
    if (refreshToken) localStorage.setItem(KEYS.REFRESH_TOKEN, refreshToken);
  },
  clearTokens: () => {
    localStorage.removeItem(KEYS.ACCESS_TOKEN);
    localStorage.removeItem(KEYS.REFRESH_TOKEN);
    localStorage.removeItem(KEYS.ACTIVE_COMPANY_ID);
  },
  getActiveCompanyId: () => localStorage.getItem(KEYS.ACTIVE_COMPANY_ID),
  setActiveCompanyId: (companyId) => {
    if (companyId) {
      localStorage.setItem(KEYS.ACTIVE_COMPANY_ID, companyId);
    } else {
      localStorage.removeItem(KEYS.ACTIVE_COMPANY_ID);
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

