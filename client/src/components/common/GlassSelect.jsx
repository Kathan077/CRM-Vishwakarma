import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Plus, Search, X } from 'lucide-react';
import './GlassSelect.css';

/**
 * Frosted-glass custom dropdown select rendered via Portal to avoid
 * stacking-context and overflow clipping inside glass cards/modals.
 */
export default function GlassSelect({
  id,
  value,
  onChange,
  options = [],
  placeholder = 'Select...',
  icon: Icon,
  ariaLabel,
  align = 'left',
  fullWidth = false,
  disabled = false,
  error = false,
  highlightActive = true,
  searchable = true,
  searchPlaceholder = 'Search or type...',
  allowCustom = false,
  className = ''
}) {
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const searchInputRef = useRef(null);
  const listboxId = useId();

  const normalizedOptions = useMemo(
    () =>
      options.map((opt) =>
        typeof opt === 'string' ? { value: opt, label: opt } : opt
      ),
    [options]
  );

  const selectedOption = normalizedOptions.find(
    (opt) => String(opt.value) === String(value)
  );
  const isFiltered = highlightActive && value !== '' && value !== undefined && value !== null;

  const trimmedQuery = searchQuery.trim();
  const filteredOptions = useMemo(() => {
    const q = trimmedQuery.toLowerCase();
    if (!q) return normalizedOptions;
    return normalizedOptions.filter((opt) => {
      if (opt.value === '' && !q) return true;
      const haystack = `${opt.label || ''} ${opt.badge || ''}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [normalizedOptions, trimmedQuery]);

  const hasExactMatch = useMemo(() => {
    if (!trimmedQuery) return true;
    const q = trimmedQuery.toLowerCase();
    return normalizedOptions.some(
      (opt) =>
        String(opt.label || '').trim().toLowerCase() === q ||
        String(opt.value || '').trim().toLowerCase() === q
    );
  }, [normalizedOptions, trimmedQuery]);

  const showCustomOption = Boolean(allowCustom && trimmedQuery && !hasExactMatch);

  const updateMenuPosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;

    const rect = triggerEl.getBoundingClientRect();
    const viewportH = window.innerHeight;
    const viewportW = window.innerWidth;
    const spaceBelow = viewportH - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUpward = spaceBelow < 240 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(170, Math.min(340, openUpward ? spaceAbove : spaceBelow));
    const minW = Math.max(rect.width, searchable ? 215 : rect.width);

    const nextStyle = {
      position: 'fixed',
      maxHeight: `${maxHeight}px`,
      zIndex: 9999
    };

    if (openUpward) {
      nextStyle.bottom = `${viewportH - rect.top + 8}px`;
      nextStyle.transformOrigin = 'bottom center';
    } else {
      nextStyle.top = `${rect.bottom + 8}px`;
      nextStyle.transformOrigin = 'top center';
    }

    if (fullWidth) {
      nextStyle.left = `${rect.left}px`;
      nextStyle.minWidth = `${Math.max(rect.width, 190)}px`;
      nextStyle.maxWidth = `${Math.max(rect.width, 320)}px`;
    } else if (align === 'right') {
      nextStyle.right = `${Math.max(8, viewportW - rect.right)}px`;
      nextStyle.minWidth = `${minW}px`;
    } else {
      nextStyle.left = `${Math.max(8, rect.left)}px`;
      nextStyle.minWidth = `${minW}px`;
    }

    setMenuStyle(nextStyle);
  }, [align, fullWidth, searchable]);

  useLayoutEffect(() => {
    if (!open) return;
    updateMenuPosition();
  }, [open, updateMenuPosition]);

  useEffect(() => {
    if (!open) {
      setSearchQuery('');
      setHighlightedIdx(-1);
      return;
    }

    if (searchable) {
      const timer = setTimeout(() => {
        searchInputRef.current?.focus({ preventScroll: true });
      }, 15);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [open, searchable]);

  useEffect(() => {
    setHighlightedIdx(-1);
  }, [searchQuery]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event) => {
      const inTrigger = triggerRef.current?.contains(event.target);
      const inMenu = menuRef.current?.contains(event.target);
      if (!inTrigger && !inMenu) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    const handleReposition = (event) => {
      // Ignore scrolling or focus inside the dropdown menu itself
      if (menuRef.current && event?.target instanceof Node && menuRef.current.contains(event.target)) {
        return;
      }
      updateMenuPosition();
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updateMenuPosition]);

  const handleSelect = (nextValue) => {
    if (disabled) return;
    onChange(nextValue);
    setOpen(false);
    setSearchQuery('');
  };

  const handleSearchKeyDown = (event) => {
    const totalCount = filteredOptions.length + (showCustomOption ? 1 : 0);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (totalCount > 0) {
        setHighlightedIdx((prev) => (prev + 1) % totalCount);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (totalCount > 0) {
        setHighlightedIdx((prev) => (prev <= 0 ? totalCount - 1 : prev - 1));
      }
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (highlightedIdx >= 0 && highlightedIdx < filteredOptions.length) {
        handleSelect(filteredOptions[highlightedIdx].value);
      } else if (showCustomOption && (highlightedIdx === filteredOptions.length || filteredOptions.length === 0)) {
        handleSelect(trimmedQuery);
      } else if (filteredOptions.length > 0) {
        handleSelect(filteredOptions[0].value);
      } else if (showCustomOption) {
        handleSelect(trimmedQuery);
      }
    }
  };

  const menuNode =
    open && !disabled && menuStyle
      ? createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            style={menuStyle}
            className={`glass-select-menu ${fullWidth ? 'is-full-width' : ''}`}
          >
            {searchable && (
              <div className="glass-select-search-wrap">
                <Search size={14} className="glass-select-search-icon" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder={allowCustom ? 'Search or type manually...' : searchPlaceholder}
                  className="glass-select-search-input"
                  aria-label={`Search ${ariaLabel || 'options'}`}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="glass-select-search-clear"
                    onClick={() => {
                      setSearchQuery('');
                      searchInputRef.current?.focus();
                    }}
                    aria-label="Clear search"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            )}

            <div className="glass-select-options">
              {filteredOptions.length === 0 && !showCustomOption ? (
                <div className="glass-select-empty">No matching options</div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = String(opt.value) === String(value);
                  const isHighlighted = idx === highlightedIdx;
                  return (
                    <button
                      key={`${String(opt.value)}-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`glass-select-option ${isSelected ? 'is-selected' : ''} ${
                        isHighlighted ? 'is-highlighted' : ''
                      }`}
                      onClick={() => handleSelect(opt.value)}
                    >
                      <span className="glass-select-option-left">
                        {opt.dotColor && (
                          <span
                            className="glass-select-dot"
                            style={{ backgroundColor: opt.dotColor }}
                            aria-hidden="true"
                          />
                        )}
                        {opt.badge && <span className="glass-select-badge">{opt.badge}</span>}
                        <span className="glass-select-option-label">{opt.label}</span>
                      </span>
                      {isSelected && (
                        <span className="glass-select-check-badge" aria-hidden="true">
                          <Check size={12} strokeWidth={3} />
                        </span>
                      )}
                    </button>
                  );
                })
              )}

              {showCustomOption && (
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  className={`glass-select-option is-custom-add ${
                    highlightedIdx === filteredOptions.length ? 'is-highlighted' : ''
                  }`}
                  onClick={() => handleSelect(trimmedQuery)}
                >
                  <span className="glass-select-option-left">
                    <Plus size={14} className="glass-select-custom-icon" />
                    <span className="glass-select-option-label">
                      Use &quot;{trimmedQuery}&quot;
                    </span>
                  </span>
                </button>
              )}
            </div>
          </div>,
          document.body
        )
      : null;

  const hasValue = value !== '' && value !== undefined && value !== null;
  const triggerText = selectedOption?.label ?? (hasValue ? String(value) : placeholder);

  return (
    <div
      className={`glass-select ${open ? 'is-open' : ''} ${isFiltered ? 'is-filtered' : ''} ${
        fullWidth ? 'is-full-width' : ''
      } ${disabled ? 'is-disabled' : ''} ${error ? 'is-error' : ''} ${className}`}
    >
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        className="glass-select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        onClick={() => !disabled && setOpen((prev) => !prev)}
      >
        {Icon && <Icon size={14} className="glass-select-lead-icon" aria-hidden="true" />}

        {selectedOption?.dotColor && (
          <span
            className="glass-select-dot"
            style={{ backgroundColor: selectedOption.dotColor }}
            aria-hidden="true"
          />
        )}

        <span className={`glass-select-value ${!selectedOption && !hasValue ? 'is-placeholder' : ''}`}>
          {triggerText}
        </span>

        <ChevronDown size={14} className="glass-select-caret" aria-hidden="true" />
      </button>

      {menuNode}
    </div>
  );
}
