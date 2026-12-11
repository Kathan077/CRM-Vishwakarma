import { useState } from 'react';
import { BookmarkPlus, Layers, Plus, Trash2 } from 'lucide-react';
import Button from '../common/Button.jsx';
import './TechnicalSpecsBuilder.css';

export function normalizeSubSections(subSections = []) {
  if (!Array.isArray(subSections)) return [];
  return subSections
    .map((sec) => ({
      heading: String(sec?.heading || '').trim(),
      specs: Array.isArray(sec?.specs)
        ? sec.specs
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
          value: sp?.value || ''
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

  const handleAddGroup = (presetHeading = '') => {
    const next = [
      ...safeList,
      {
        heading: presetHeading,
        specs: [{ label: '', value: '' }]
      }
    ];
    onChange(next);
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
              specs: [...(grp.specs || []), { label: '', value: '' }]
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
          <button
            type="button"
            className="tsb-preset-btn"
            onClick={() => handleAddGroup('SCREW')}
            title="Add SCREW specification section"
          >
            + SCREW
          </button>
          <button
            type="button"
            className="tsb-preset-btn"
            onClick={() => handleAddGroup('BARREL')}
            title="Add BARREL specification section"
          >
            + BARREL
          </button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={Plus}
            onClick={() => handleAddGroup('')}
          >
            Add Section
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
              <span>Save to Dropdown</span>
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
          No technical specifications added yet. Select a saved preset above or click{' '}
          <strong>+ SCREW</strong>, <strong>+ BARREL</strong>, or <strong>Add Section</strong>.
        </div>
      ) : (
        <div className="tsb-groups-list">
          {safeList.map((group, gIdx) => (
            <div key={gIdx} className="tsb-group-card">
              <div className="tsb-group-head">
                <input
                  type="text"
                  className="tsb-group-heading-input"
                  value={group.heading || ''}
                  onChange={(e) => handleHeadingChange(gIdx, e.target.value)}
                  placeholder="Section Title (e.g. SCREW, BARREL, GEARBOX)"
                  aria-label={`Specification section ${gIdx + 1} title`}
                />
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

              <div className="tsb-specs-list">
                {(group.specs || []).map((sp, sIdx) => (
                  <div key={sIdx} className="tsb-spec-row">
                    <input
                      type="text"
                      className="tsb-spec-input is-label"
                      value={sp.label || ''}
                      onChange={(e) =>
                        handleSpecChange(gIdx, sIdx, 'label', e.target.value)
                      }
                      placeholder="Parameter (e.g. Diameter / L/D)"
                      aria-label="Specification parameter"
                    />
                    <input
                      type="text"
                      className="tsb-spec-input is-value"
                      value={sp.value || ''}
                      onChange={(e) =>
                        handleSpecChange(gIdx, sIdx, 'value', e.target.value)
                      }
                      placeholder="Detail (e.g. 65mm / 30:1)"
                      aria-label="Specification detail"
                    />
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
                ))}
              </div>

              <button
                type="button"
                className="tsb-add-spec-btn"
                onClick={() => handleAddSpecRow(gIdx)}
              >
                <Plus size={13} />
                <span>Add Specification Line</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
