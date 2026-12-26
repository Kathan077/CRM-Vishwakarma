import { useState } from 'react';
import { BookmarkPlus, ChevronDown, ChevronRight, Layers, Plus, Trash2 } from 'lucide-react';
import {
  QUOTATION_COMPONENT_TEMPLATES,
  buildComponentSection,
  findComponentParamMeta
} from '../../config/quotationComponents.js';
import Button from '../common/Button.jsx';
import './TechnicalSpecsBuilder.css';

export function normalizeSubSections(subSections = []) {
  if (!Array.isArray(subSections)) return [];
  return subSections
    .map((sec) => ({
      heading: String(sec?.heading || '').trim(),
      specs: Array.isArray(sec?.specs)
        ? sec.specs
            .filter((sp) => sp?.included !== false)
            .map((sp) => ({
              label: String(sp?.label || '').trim(),
              value: String(sp?.value || '').trim()
            }))
            .filter((sp) => sp.label || sp.value)
        : []
    }))
    .filter((sec) => sec.heading || sec.specs.length > 0);
}

export function cloneSubSections(subSections = []) {
  if (!Array.isArray(subSections)) return [];
  return subSections.map((sec) => ({
    heading: sec?.heading || '',
    specs: Array.isArray(sec?.specs)
      ? sec.specs.map((sp) => ({
          label: sp?.label || '',
          value: sp?.value || '',
          included: sp?.included !== false
        }))
      : []
  }));
}

export default function TechnicalSpecsBuilder({
  subSections = [],
  onChange,
  title = 'Technical Specifications',
  compact = false,
  presets = [],
  defaultPresetTitle = '',
  onSavePreset
}) {
  const safeList = Array.isArray(subSections) ? subSections : [];
  const [selectedPresetId, setSelectedPresetId] = useState('');
  const [saveOpen, setSaveOpen] = useState(false);
  const [presetTitleInput, setPresetTitleInput] = useState('');
  const [savingPreset, setSavingPreset] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState({});

  const toggleGroupCollapse = (groupIdx) => {
    setCollapsedGroups((prev) => ({ ...prev, [groupIdx]: !prev[groupIdx] }));
  };

  const handleAddGroup = (presetHeading = '') => {
    const next = [
      ...safeList,
      {
        heading: presetHeading,
        specs: [{ label: '', value: '', included: true }]
      }
    ];
    onChange(next);
  };

  const handleAddComponentTemplate = (templateKey) => {
    const built = buildComponentSection(templateKey);
    onChange([...safeList, built]);
  };

  const handleApplyPreset = (presetId) => {
    setSelectedPresetId(presetId);
    if (!presetId) return;
    const found = presets.find((p) => String(p._id) === String(presetId));
    if (!found) return;
    const cloned = cloneSubSections(found.subSections);
    onChange([...safeList, ...cloned]);
    setSelectedPresetId('');
  };

  const handleTriggerSavePreset = async () => {
    if (!onSavePreset) return;
    const cleanSections = normalizeSubSections(safeList);
    if (cleanSections.length === 0) return;

    const finalTitle = (presetTitleInput || defaultPresetTitle || cleanSections[0]?.heading || '').trim();
    if (!finalTitle) return;

    setSavingPreset(true);
    try {
      await onSavePreset({
        title: finalTitle,
        category: (cleanSections[0]?.heading || 'GENERAL').toUpperCase(),
        subSections: cleanSections
      });
      setSaveOpen(false);
      setPresetTitleInput('');
    } finally {
      setSavingPreset(false);
    }
  };

  const handleRemoveGroup = (groupIdx) => {
    onChange(safeList.filter((_, idx) => idx !== groupIdx));
  };

  const handleHeadingChange = (groupIdx, nextHeading) => {
    onChange(
      safeList.map((grp, idx) =>
        idx === groupIdx ? { ...grp, heading: nextHeading } : grp
      )
    );
  };

  const handleAddSpecRow = (groupIdx) => {
    onChange(
      safeList.map((grp, idx) =>
        idx === groupIdx
          ? {
              ...grp,
              specs: [...(grp.specs || []), { label: '', value: '', included: true }]
            }
          : grp
      )
    );
  };

  const handleSpecChange = (groupIdx, specIdx, field, val) => {
    onChange(
      safeList.map((grp, gIdx) => {
        if (gIdx !== groupIdx) return grp;
        const specs = (grp.specs || []).map((sp, sIdx) =>
          sIdx === specIdx ? { ...sp, [field]: val } : sp
        );
        return { ...grp, specs };
      })
    );
  };

  const handleRemoveSpecRow = (groupIdx, specIdx) => {
    onChange(
      safeList.map((grp, gIdx) => {
        if (gIdx !== groupIdx) return grp;
        return {
          ...grp,
          specs: (grp.specs || []).filter((_, sIdx) => sIdx !== specIdx)
        };
      })
    );
  };

  return (
    <div className={`tsb-root ${compact ? 'is-compact' : ''}`}>
      <div className="tsb-header">
        <div className="tsb-title-wrap">
          <Layers size={14} />
          <span>{title}</span>
          {safeList.length > 0 && (
            <span className="tsb-count-pill">{safeList.length}</span>
          )}
        </div>

        <div className="tsb-quick-actions">
          <select
            className="tsb-component-select"
            value=""
            onChange={(e) => {
              if (e.target.value) handleAddComponentTemplate(e.target.value);
            }}
            aria-label="Add standard component section"
          >
            <option value="">+ Add Component...</option>
            {QUOTATION_COMPONENT_TEMPLATES.map((tpl) => (
              <option key={tpl.key} value={tpl.key}>
                {tpl.heading}
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={Plus}
            onClick={() => handleAddGroup('')}
          >
            Custom Section
          </Button>
          {onSavePreset && safeList.length > 0 && (
            <button
              type="button"
              className="tsb-save-dropdown-btn"
              onClick={() => {
                setPresetTitleInput((prev) => prev || defaultPresetTitle || '');
                setSaveOpen((v) => !v);
              }}
              title="Save these technical specifications to reusable dropdown"
            >
              <BookmarkPlus size={13} />
              <span>Save Preset</span>
            </button>
          )}
        </div>
      </div>

      {presets.length > 0 && (
        <div className="tsb-preset-bar">
          <select
            className="tsb-preset-select"
            value={selectedPresetId}
            onChange={(e) => handleApplyPreset(e.target.value)}
            aria-label="Load saved technical specification preset"
          >
            <option value="">Load Saved Technical Spec from Dropdown...</option>
            {presets.map((pr) => (
              <option key={pr._id} value={pr._id}>
                [{pr.category || 'SPEC'}] {pr.title}
              </option>
            ))}
          </select>
        </div>
      )}

      {saveOpen && onSavePreset && (
        <div className="tsb-save-box">
          <input
            type="text"
            className="tsb-save-input"
            value={presetTitleInput}
            onChange={(e) => setPresetTitleInput(e.target.value)}
            placeholder="Name for dropdown (e.g. 65MM Barrier Screw Standard)"
          />
          <Button
            type="button"
            size="sm"
            loading={savingPreset}
            onClick={handleTriggerSavePreset}
          >
            Save Spec
          </Button>
        </div>
      )}

      {safeList.length === 0 ? (
        <div className="tsb-empty">
          No technical specifications added yet. Select a saved preset above or pick a component from{' '}
          <strong>+ Add Component...</strong>.
        </div>
      ) : (
        <div className="tsb-groups-list">
          {safeList.map((group, gIdx) => {
            const isCollapsed = Boolean(collapsedGroups[gIdx]);
            const totalSpecs = (group.specs || []).length;
            const activeSpecs = (group.specs || []).filter((s) => s.included !== false).length;
            return (
              <div key={gIdx} className="tsb-group-card">
                <div className="tsb-group-head">
                  <button
                    type="button"
                    className="tsb-collapse-btn"
                    onClick={() => toggleGroupCollapse(gIdx)}
                    aria-label={isCollapsed ? 'Expand section' : 'Collapse section'}
                    title={isCollapsed ? 'Expand section' : 'Collapse section'}
                  >
                    {isCollapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
                  </button>
                  <input
                    type="text"
                    className="tsb-group-heading-input"
                    value={group.heading || ''}
                    onChange={(e) => handleHeadingChange(gIdx, e.target.value)}
                    placeholder="Section Title (e.g. SCREW, BARREL, GEARBOX)"
                    aria-label={`Specification section ${gIdx + 1} title`}
                  />
                  <span className="tsb-group-count">
                    {activeSpecs}/{totalSpecs}
                  </span>
                  <button
                    type="button"
                    className="tsb-icon-del"
                    onClick={() => handleRemoveGroup(gIdx)}
                    title="Remove section"
                    aria-label={`Remove section ${gIdx + 1}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                {!isCollapsed && (
                  <>
                    <div className="tsb-specs-list">
                      {(group.specs || []).map((sp, sIdx) => {
                        const isIncluded = sp.included !== false;
                        const meta = findComponentParamMeta(group.heading, sp.label);
                        const options = meta?.options || [];
                        const isDropdown = meta?.inputMode === 'dropdown' && options.length > 0;
                        const isSelectOrManual =
                          meta?.inputMode === 'select_or_manual' && options.length > 0;
                        const isPresetValue = options.includes(sp.value);

                        return (
                          <div
                            key={sIdx}
                            className={`tsb-spec-row ${!isIncluded ? 'is-excluded' : ''}`}
                          >
                            <input
                              type="checkbox"
                              className="tsb-spec-check"
                              checked={isIncluded}
                              onChange={(e) =>
                                handleSpecChange(gIdx, sIdx, 'included', e.target.checked)
                              }
                              title={
                                isIncluded
                                  ? 'Checked: appears in final quotation'
                                  : 'Unchecked: hidden from final quotation'
                              }
                              aria-label={`Include ${sp.label || 'specification'} in quotation`}
                            />

                            {meta ? (
                              <span className="tsb-spec-label-badge" title={sp.label}>
                                {sp.label}
                              </span>
                            ) : (
                              <input
                                type="text"
                                className="tsb-spec-input is-label"
                                value={sp.label || ''}
                                onChange={(e) =>
                                  handleSpecChange(gIdx, sIdx, 'label', e.target.value)
                                }
                                placeholder="Parameter (e.g. Screw Design)"
                                aria-label="Specification parameter"
                              />
                            )}

                      {isDropdown ? (
                        <select
                          className="tsb-spec-input is-value is-select"
                          value={sp.value || ''}
                          onChange={(e) =>
                            handleSpecChange(gIdx, sIdx, 'value', e.target.value)
                          }
                          aria-label={`${sp.label} value`}
                        >
                          {!sp.value && <option value="">Select {sp.label}...</option>}
                          {sp.value && !isPresetValue && (
                            <option value={sp.value}>{sp.value}</option>
                          )}
                          {options.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : isSelectOrManual ? (
                        <div className="tsb-dual-value">
                          <select
                            className="tsb-spec-input is-select"
                            value={isPresetValue ? sp.value : '__MANUAL__'}
                            onChange={(e) => {
                              const nextVal = e.target.value;
                              handleSpecChange(
                                gIdx,
                                sIdx,
                                'value',
                                nextVal === '__MANUAL__' ? '' : nextVal
                              );
                            }}
                            aria-label={`${sp.label} mode`}
                          >
                            {options.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                            <option value="__MANUAL__">Manual Input</option>
                          </select>
                          {!isPresetValue && (
                            <input
                              type="text"
                              className="tsb-spec-input is-value"
                              value={sp.value || ''}
                              onChange={(e) =>
                                handleSpecChange(gIdx, sIdx, 'value', e.target.value)
                              }
                              placeholder={meta?.placeholder || 'Enter length manually...'}
                              aria-label={`${sp.label} manual value`}
                            />
                          )}
                        </div>
                      ) : (
                        <input
                          type="text"
                          className="tsb-spec-input is-value"
                          value={sp.value || ''}
                          onChange={(e) =>
                            handleSpecChange(gIdx, sIdx, 'value', e.target.value)
                          }
                          placeholder={
                            meta?.placeholder || 'Detail (e.g. 65mm / Manual input)'
                          }
                          aria-label="Specification detail"
                        />
                      )}

                      <button
                        type="button"
                        className="tsb-row-del"
                        onClick={() => handleRemoveSpecRow(gIdx, sIdx)}
                        title="Delete specification line"
                        aria-label="Delete specification line"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                className="tsb-add-spec-btn"
                onClick={() => handleAddSpecRow(gIdx)}
              >
                <Plus size={13} />
                <span>Add Specification Line</span>
              </button>
                  </>
                )}
            </div>
          );
          })}
        </div>
      )}
    </div>
  );
}
