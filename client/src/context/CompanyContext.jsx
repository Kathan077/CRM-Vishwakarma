import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { ROLES } from '../config/constants.js';
import { useAuth } from '../hooks/useAuth.js';
import { tokenStorage } from '../utils/storage.js';

export const CompanyContext = createContext(null);

export const CompanyProvider = ({ children }) => {
  const { user, companies } = useAuth();
  const isSuperAdmin = user?.role === ROLES.SUPER_ADMIN;

  // Super Admin can view 'ALL' (consolidated dashboard) or switch into any single company
  const [selectedCompanyId, setSelectedCompanyId] = useState(() => {
    return tokenStorage.getActiveCompanyId() || 'ALL';
  });

  useEffect(() => {
    if (!user) {
      setSelectedCompanyId('ALL');
      return;
    }

    const stored = tokenStorage.getActiveCompanyId();
    if (!isSuperAdmin) {
      const nextId =
        stored && companies.some((c) => c._id === stored)
          ? stored
          : companies[0]?._id || '';
      setSelectedCompanyId(nextId);
      tokenStorage.setActiveCompanyId(nextId);
      return;
    }

    if (stored && companies.some((c) => c._id === stored)) {
      setSelectedCompanyId(stored);
    } else {
      setSelectedCompanyId('ALL');
      tokenStorage.setActiveCompanyId('');
    }
  }, [user, companies, isSuperAdmin]);

  const switchCompany = useCallback(
    (companyId) => {
      if (!isSuperAdmin) {
        if (companyId && companies.some((c) => c._id === companyId)) {
          setSelectedCompanyId(companyId);
          tokenStorage.setActiveCompanyId(companyId);
        }
        return;
      }
      if (!companyId || companyId === 'ALL') {
        setSelectedCompanyId('ALL');
        tokenStorage.setActiveCompanyId('');
      } else {
        setSelectedCompanyId(companyId);
        tokenStorage.setActiveCompanyId(companyId);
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
      isAllCompaniesMode: isSuperAdmin && selectedCompanyId === 'ALL',
      switchCompany
    }),
    [companies, activeCompany, selectedCompanyId, isSuperAdmin, switchCompany]
  );

  return <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider>;
};

