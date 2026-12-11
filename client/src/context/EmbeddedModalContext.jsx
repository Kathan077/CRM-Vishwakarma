import { createContext, useContext, useLayoutEffect } from 'react';

export const EmbeddedModalContext = createContext(null);

export function EmbeddedModalProvider({ value, children }) {
  const companyId = value?.company?._id ? String(value.company._id) : '';

  useLayoutEffect(() => {
    if (typeof window === 'undefined') return undefined;
    window.__CRM_MODAL_COMPANY_ID__ = companyId;
    return () => {
      window.__CRM_MODAL_COMPANY_ID__ = '';
    };
  }, [companyId]);

  return (
    <EmbeddedModalContext.Provider value={value}>
      {children}
    </EmbeddedModalContext.Provider>
  );
}

export const useEmbeddedModal = () => useContext(EmbeddedModalContext);

