import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, MessageCircle, X } from 'lucide-react';
import Button from '../common/Button.jsx';
import { useCompany } from '../../hooks/useCompany.js';
import { useToast } from '../../hooks/useToast.js';
import { masterOptionService } from '../../services/masterOptionService.js';
import {
  buildTemplateVariableMap,
  buildWhatsAppWebUrl,
  getFallbackWhatsAppTemplates,
  pickDefaultWhatsAppTemplate,
  renderWhatsAppTemplate,
  sortWhatsAppTemplates
} from '../../utils/whatsappTemplates.js';
import WhatsAppTemplateSelect from './WhatsAppTemplateSelect.jsx';
import './WhatsAppModal.css';

export default function WhatsAppQuickMessageModal({
  open,
  category,
  record,
  title = 'Send WhatsApp Message',
  subtitle = 'Choose a pre-formatted template from Master or customize before opening WhatsApp',
  defaultMobile = '',
  onClose
}) {
  const { activeCompany } = useCompany();
  const toast = useToast();

  const [templates, setTemplates] = useState([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!open || !record) return;
    let cancelled = false;
    setMobileNumber(defaultMobile || '');

    const vars = buildTemplateVariableMap(category, record, activeCompany);
    const fallbackList = getFallbackWhatsAppTemplates(category);
    const fallbackDef = pickDefaultWhatsAppTemplate(fallbackList);
    setTemplates(fallbackList);
    setSelectedTemplateId(fallbackDef?._id || '');
    setMessage(fallbackDef ? renderWhatsAppTemplate(fallbackDef.body, vars) : '');
    setLoadingTemplates(true);

    masterOptionService
      .listOptions(category)
      .then((res) => {
        if (cancelled) return;
        const rawList =
          res?.grouped?.[category] ||
          (Array.isArray(res?.items) ? res.items.filter((i) => i.category === category) : []);
        const parsed = sortWhatsAppTemplates(rawList);
        if (parsed.length > 0) {
          setTemplates(parsed);
          const def = pickDefaultWhatsAppTemplate(parsed);
          setSelectedTemplateId(def?._id || '');
          setMessage(def ? renderWhatsAppTemplate(def.body, vars) : '');
        }
      })
      .catch(() => {
        // Keep built-in fallback templates when server has not seeded/restarted yet
      })
      .finally(() => {
        if (!cancelled) setLoadingTemplates(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, category, record, defaultMobile, activeCompany]);

  if (!open || !record) return null;

  const handleTemplateSelect = (tpl) => {
    setSelectedTemplateId(tpl._id);
    const vars = buildTemplateVariableMap(category, record, activeCompany);
    setMessage(renderWhatsAppTemplate(tpl.body, vars));
  };

  const handleOpenWhatsApp = () => {
    const cleanPhone = String(mobileNumber || '').replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      toast.error('Please enter a valid 10-digit WhatsApp mobile number.');
      return;
    }
    const url = buildWhatsAppWebUrl(mobileNumber, message.trim());
    window.open(url, '_blank', 'noopener,noreferrer');
    onClose?.();
  };

  return createPortal(
    <div
      className="wa-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div className="wa-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="wa-modal-head">
          <div className="wa-modal-head-left">
            <span className="wa-modal-icon">
              <MessageCircle size={20} />
            </span>
            <div>
              <h3>{title}</h3>
              <p>{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            className="wa-modal-close"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={16} />
          </button>
        </div>

        <div className="wa-form-group">
          <label htmlFor="wa-quick-phone">Recipient WhatsApp Number *</label>
          <input
            id="wa-quick-phone"
            type="text"
            className="wa-input"
            placeholder="e.g. 9876543210 or +91 9876543210"
            value={mobileNumber}
            onChange={(e) => setMobileNumber(e.target.value)}
          />
        </div>

        <WhatsAppTemplateSelect
          id="wa-quick-template"
          templates={templates}
          selectedId={selectedTemplateId}
          loading={loadingTemplates}
          onSelect={handleTemplateSelect}
        />

        <div className="wa-form-group">
          <label htmlFor="wa-quick-message">WhatsApp Message</label>
          <textarea
            id="wa-quick-message"
            className="wa-textarea"
            rows={7}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Message preview..."
          />
        </div>

        <div className="wa-modal-footer">
          <span className="wa-tpl-hint">Templates can be edited in Master → WhatsApp Setup</span>
          <div className="wa-footer-actions">
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="button" size="sm" icon={ExternalLink} onClick={handleOpenWhatsApp}>
              Open WhatsApp
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

