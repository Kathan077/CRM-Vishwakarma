import { useCallback, useMemo } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useEmbeddedModal } from '../context/EmbeddedModalContext.jsx';
import { useCompany } from './useCompany.js';

/**
 * Unifies route-based pages and embedded Dashboard popup modals.
 * Outside a Dashboard popup, it delegates cleanly to React Router + CompanyContext.
 * Inside a Dashboard popup, it reads modal params, overrides company scope, and routes inside the modal.
 */
export const usePageScope = () => {
  const embedded = useEmbeddedModal();
  const routeParams = useParams();
  const [routeSearchParams, setRouteSearchParams] = useSearchParams();
  const routerNavigate = useNavigate();
  const companyCtx = useCompany();

  const params = embedded ? embedded.params || {} : routeParams;

  const searchParams = useMemo(() => {
    if (!embedded) return routeSearchParams;
    return new URLSearchParams(embedded.search || {});
  }, [embedded, routeSearchParams]);

  const setSearchParams = useCallback(
    (nextInit, options) => {
      if (!embedded) {
        setRouteSearchParams(nextInit, options);
        return;
      }
      const next =
        typeof nextInit === 'function'
          ? nextInit(new URLSearchParams(embedded.search || {}))
          : new URLSearchParams(nextInit);
      embedded.updateSearch?.(next.toString());
    },
    [embedded, setRouteSearchParams]
  );

  const navigate = useCallback(
    (to, options) => {
      if (embedded) {
        embedded.navigate(to, options);
      } else {
        routerNavigate(to, options);
      }
    },
    [embedded, routerNavigate]
  );

  const notifySaved = useCallback(
    (record) => {
      if (embedded) embedded.onSaved?.(record);
    },
    [embedded]
  );

  return {
    isEmbedded: Boolean(embedded),
    params,
    searchParams,
    setSearchParams,
    navigate,
    notifySaved,
    closeModal: embedded?.onClose,
    activeCompany: embedded ? embedded.company || null : companyCtx.activeCompany,
    isAllCompaniesMode: embedded
      ? !embedded.company?._id
      : companyCtx.isAllCompaniesMode
  };
};

