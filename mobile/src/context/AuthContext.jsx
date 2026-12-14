import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/authApi';
import { subscribeSessionExpired } from '../utils/authEvents';
import { sessionStorage } from '../utils/storage';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  const clearSession = useCallback(async () => {
    await sessionStorage.clearAll();
    setUser(null);
    setCompanies([]);
  }, []);

  const hydrateSession = useCallback(async () => {
    try {
      const state = await sessionStorage.hydrate();
      if (!state.accessToken && !state.refreshToken) {
        return;
      }
      const profile = await authApi.getMe();
      setUser(profile.user);
      setCompanies(profile.companies || []);

      if (profile.user?.role !== 'SUPER_ADMIN' && profile.companies?.length > 0) {
        const storedCompany = sessionStorage.getActiveCompanyId();
        const isValid = storedCompany && profile.companies.some((c) => c._id === storedCompany);
        if (!isValid) {
          await sessionStorage.setActiveCompanyId(profile.companies[0]._id);
        }
      }
    } catch {
      await clearSession();
    } finally {
      setIsBootstrapping(false);
    }
  }, [clearSession]);

  useEffect(() => {
    hydrateSession();
    return subscribeSessionExpired(() => {
      clearSession();
    });
  }, [hydrateSession, clearSession]);

  const login = useCallback(async ({ loginId, password }) => {
    const data = await authApi.login({ loginId, password });
    await sessionStorage.clearAll();
    await sessionStorage.setTokens({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken
    });

    if (data.user?.role === 'SUPER_ADMIN') {
      await sessionStorage.setActiveCompanyId('');
    } else if (data.companies?.length > 0) {
      await sessionStorage.setActiveCompanyId(data.companies[0]._id);
    }

    setUser(data.user);
    setCompanies(data.companies || []);
    return data;
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = sessionStorage.getRefreshToken();
    try {
      if (refreshToken) {
        await authApi.logout(refreshToken);
      }
    } catch {
      // Proceed with local sign-out even if server revocation fails
    } finally {
      await clearSession();
    }
  }, [clearSession]);

  const refreshProfile = useCallback(async () => {
    const profile = await authApi.getMe();
    setUser(profile.user);
    setCompanies(profile.companies || []);
    return profile;
  }, []);

  const value = useMemo(
    () => ({
      user,
      companies,
      isAuthenticated: Boolean(user),
      isBootstrapping,
      login,
      logout,
      refreshProfile
    }),
    [user, companies, isBootstrapping, login, logout, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
};

