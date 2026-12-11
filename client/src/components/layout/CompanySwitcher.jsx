import { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, Check, ChevronDown, Globe2, Search, X } from 'lucide-react';
import { ROLES } from '../../config/constants.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useCompany } from '../../hooks/useCompany.js';
import './CompanySwitcher.css';

export default function CompanySwitcher() {
  const { user } = useAuth();
  const { companies, activeCompany, selectedCompanyId, isAllCompaniesMode, switchCompany } =
    useCompany();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return undefined;
    }
    const timer = setTimeout(() => {
      searchInputRef.current?.focus({ preventScroll: true });
    }, 15);
    return () => clearTimeout(timer);
  }, [open]);

  const filteredCompanies = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return companies;
    return companies.filter((c) =>
      [c.name, c.codePrefix, c.gstNumber]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q))
    );
  }, [companies, query]);

  const isSuperAdmin = user?.role === ROLES.SUPER_ADMIN;
  const canSwitchCompanies = isSuperAdmin || companies.length > 1;

  if (!user) return null;

  if (!canSwitchCompanies) {
    return (
      <div className="company-badge-static" title={activeCompany?.gstNumber || ''}>
        <span className="company-badge-icon">
          <Building2 size={14} />
        </span>
        <span className="company-badge-name">
          {activeCompany?.name || 'Assigned Company'}
        </span>
        {activeCompany?.gstNumber && (
          <span className="company-badge-gst">{activeCompany.gstNumber}</span>
        )}
      </div>
    );
  }

  const handleSelect = (id) => {
    switchCompany(id);
    setOpen(false);
  };

  return (
    <div className="company-switcher" ref={containerRef}>
      <button
        type="button"
        className={`company-switcher-trigger ${open ? 'is-open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="company-trigger-icon" aria-hidden="true">
          {isAllCompaniesMode ? <Globe2 size={15} /> : <Building2 size={15} />}
        </span>
        <span className="company-trigger-text">
          {isAllCompaniesMode ? 'All Companies' : activeCompany?.name}
        </span>
        <span className="company-trigger-tag">
          {isAllCompaniesMode ? `${companies.length} Units` : activeCompany?.codePrefix}
        </span>
        <ChevronDown size={14} className="company-trigger-caret" aria-hidden="true" />
      </button>

      {open && (
        <div className="company-switcher-menu" role="listbox" aria-label="Select company">
          <div className="company-menu-header">SWITCH ENVIRONMENT</div>

          <div className="company-menu-search-wrap">
            <Search size={13} className="company-menu-search-icon" aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search company, code, or GSTIN..."
              className="company-menu-search-input"
              aria-label="Search companies"
            />
            {query && (
              <button
                type="button"
                className="company-menu-search-clear"
                onClick={() => {
                  setQuery('');
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear search"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {isSuperAdmin && !query.trim() && (
            <>
              <button
                type="button"
                role="option"
                aria-selected={isAllCompaniesMode}
                className={`company-menu-option ${isAllCompaniesMode ? 'is-selected' : ''}`}
                onClick={() => handleSelect('ALL')}
              >
                <span className="company-option-badge company-option-badge-all">
                  <Globe2 size={14} />
                </span>
                <div className="company-option-info">
                  <span className="company-option-name">All Companies (Overview)</span>
                  <span className="company-option-sub">Consolidated metrics across all units</span>
                </div>
                {isAllCompaniesMode && <Check size={15} className="company-option-check" />}
              </button>

              <div className="company-menu-divider" />
            </>
          )}

          {filteredCompanies.length === 0 ? (
            <div className="company-menu-empty">No matching companies</div>
          ) : (
            filteredCompanies.map((company) => {
              const selected = selectedCompanyId === company._id;
              return (
                <button
                  key={company._id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`company-menu-option ${selected ? 'is-selected' : ''}`}
                  onClick={() => handleSelect(company._id)}
                >
                  <span className="company-option-badge">{company.codePrefix}</span>
                  <div className="company-option-info">
                    <span className="company-option-name">{company.name}</span>
                    <span className="company-option-sub">GSTIN: {company.gstNumber}</span>
                  </div>
                  {selected && <Check size={15} className="company-option-check" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
