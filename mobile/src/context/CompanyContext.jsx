import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ROLES } from '../config/constants';
import { sessionStorage } from '../utils/storage';
import { useAuth } from './AuthContext';

export const CompanyContext = createContext(null);

export const CompanyProvider = ({ children }) => {
  const { user, companies } = useAuth();
  const isSuperAdmin = user?.role === ROLES.SUPER_ADMIN;

  const [selectedCompanyId, setSelectedCompanyId] = useState(() => {
    return sessionStorage.getActiveCompanyId() || 'ALL';
  });

  useEffect(() => {
    if (!user) {
      setSelectedCompanyId('ALL');
      return;
    }

    const stored = sessionStorage.getActiveCompanyId();
    if (!isSuperAdmin) {
      const nextId =
        stored && companies.some((c) => c._id === stored)
          ? stored
          : companies[0]?._id || '';
      setSelectedCompanyId(nextId);
      sessionStorage.setActiveCompanyId(nextId);
      return;
    }

    if (stored && companies.some((c) => c._id === stored)) {
      setSelectedCompanyId(stored);
    } else {
      setSelectedCompanyId('ALL');
      sessionStorage.setActiveCompanyId('');
    }
  }, [user, companies, isSuperAdmin]);

  const switchCompany = useCallback(
    async (companyId) => {
      if (!isSuperAdmin) {
        if (companyId && companies.some((c) => c._id === companyId)) {
          setSelectedCompanyId(companyId);
          await sessionStorage.setActiveCompanyId(companyId);
        }
        return;
      }
      if (!companyId || companyId === 'ALL') {
        setSelectedCompanyId('ALL');
        await sessionStorage.setActiveCompanyId('');
      } else {
        setSelectedCompanyId(companyId);
        await sessionStorage.setActiveCompanyId(companyId);
      }
    },
    [isSuperAdmin, companies]
  );

  const activeCompany = useMemo(() => {
    if (selectedCompanyId === 'ALL') return null;
    return companies.find((c) => c._id === selectedCompanyId) || companies[0] || null;
  }, [companies, selectedCompanyId]);

  const value = useMemo(
    () => ({
      companies,
      activeCompany,
      selectedCompanyId,
      isSuperAdmin,
      isAllCompaniesMode: isSuperAdmin && selectedCompanyId === 'ALL',
      switchCompany
    }),
    [companies, activeCompany, selectedCompanyId, isSuperAdmin, switchCompany]
  );

  return <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider>;
};

export const useCompany = () => {
  const ctx = useContext(CompanyContext);
  if (!ctx) {
    throw new Error('useCompany must be used inside CompanyProvider');
  }
  return ctx;
};

