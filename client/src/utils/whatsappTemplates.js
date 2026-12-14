export const WA_TEMPLATE_CATEGORIES = Object.freeze({
  LEAD: 'WA_TEMPLATE_LEAD',
  FOLLOWUP: 'WA_TEMPLATE_FOLLOWUP',
  QUOTATION: 'WA_TEMPLATE_QUOTATION'
});

const FALLBACK_TEMPLATES_MAP = Object.freeze({
  WA_TEMPLATE_LEAD: [
    {
      _id: 'fallback-lead-default',
      category: 'WA_TEMPLATE_LEAD',
      label: 'Pre-Format: Enquiry Welcome',
      isDefault: true,
      body: [
        'Hello {{customerName}},',
        'Greetings from *{{ourCompany}}*!',
        'Thank you for your enquiry ({{leadNumber}}) for {{companyName}}.',
        'Our team has received your requirement and would be happy to share technical details and our best offer.',
        'Please let us know a convenient time to connect.'
      ].join('\n')
    },
    {
      _id: 'fallback-lead-catalog',
      category: 'WA_TEMPLATE_LEAD',
      label: 'Requirement & Catalog Request',
      isDefault: false,
      body: [
        'Hello {{customerName}},',
        'Warm regards from *{{ourCompany}}*.',
        'Regarding your enquiry ({{leadNumber}}) — could you please share your required output capacity, material details, or target specifications so we can prepare an accurate proposal for you?'
      ].join('\n')
    }
  ],
  WA_TEMPLATE_FOLLOWUP: [
    {
      _id: 'fallback-followup-default',
      category: 'WA_TEMPLATE_FOLLOWUP',
      label: 'Pre-Format: Follow-Up Reminder',
      isDefault: true,
      body: [
        'Hello {{customerName}},',
        'Greetings from *{{ourCompany}}*.',
        'This is a gentle follow-up regarding {{companyName}} ({{leadNumber}}).',
        'Scheduled Note: {{reminderNote}}',
        'Kindly let us know if you have any updates or need any further information.'
      ].join('\n')
    },
    {
      _id: 'fallback-followup-checkin',
      category: 'WA_TEMPLATE_FOLLOWUP',
      label: 'Quotation / Decision Check-In',
      isDefault: false,
      body: [
        'Hello {{customerName}},',
        'Following up from *{{ourCompany}}* regarding our discussion on {{scheduledDate}}.',
        'Please let us know if we can proceed with the next steps or schedule a quick call today.'
      ].join('\n')
    }
  ],
  WA_TEMPLATE_QUOTATION: [
    {
      _id: 'fallback-quotation-default',
      category: 'WA_TEMPLATE_QUOTATION',
      label: 'Pre-Format: Official Quotation Offer',
      isDefault: true,
      body: [
        'Hello {{customerName}},',
        'Greetings from *{{ourCompany}}*{{gstSuffix}}.',
        'Please find attached your official Quotation PDF:',
        '- *Quotation No:* {{quotationNumber}}',
        '- *Date:* {{quotationDate}}',
        '- *Total Amount (incl. GST):* INR {{totalAmount}}',
        '{{validUntilLine}}',
        '',
        'Kindly review the attached PDF and let us know for any queries.'
      ].join('\n')
    },
    {
      _id: 'fallback-quotation-revised',
      category: 'WA_TEMPLATE_QUOTATION',
      label: 'Revised Offer / Final Price Note',
      isDefault: false,
      body: [
        'Hello {{customerName}},',
        'Greetings from *{{ourCompany}}*.',
        'As discussed, please review Quotation *{{quotationNumber}}* dated {{quotationDate}} for *INR {{totalAmount}}*.',
        'Looking forward to your valuable purchase order and confirmation.'
      ].join('\n')
    }
  ]
});

export const getFallbackWhatsAppTemplates = (category) =>
  (FALLBACK_TEMPLATES_MAP[category] || FALLBACK_TEMPLATES_MAP.WA_TEMPLATE_LEAD).map((t) => ({
    ...t
  }));

export const WA_TEMPLATE_TABS = Object.freeze([
  {
    key: WA_TEMPLATE_CATEGORIES.LEAD,
    label: 'Lead Messages',
    shortLabel: 'Lead',
    description: 'Pre-formatted WhatsApp messages shown in Lead list & Lead 360° screens.'
  },
  {
    key: WA_TEMPLATE_CATEGORIES.FOLLOWUP,
    label: 'Follow-Up Messages',
    shortLabel: 'Follow-Up',
    description: 'Pre-formatted reminder & check-in messages shown in Follow-Ups.'
  },
  {
    key: WA_TEMPLATE_CATEGORIES.QUOTATION,
    label: 'Quotation Messages',
    shortLabel: 'Quotation',
    description: 'Captions & messages selectable when sending or sharing Quotations.'
  }
]);

export const WA_TEMPLATE_PLACEHOLDERS = Object.freeze({
  WA_TEMPLATE_LEAD: [
    { token: '{{customerName}}', label: 'Contact Person' },
    { token: '{{companyName}}', label: 'Customer Company' },
    { token: '{{ourCompany}}', label: 'Our Company' },
    { token: '{{leadNumber}}', label: 'Lead No.' },
    { token: '{{status}}', label: 'Lead Stage' },
    { token: '{{city}}', label: 'City' }
  ],
  WA_TEMPLATE_FOLLOWUP: [
    { token: '{{customerName}}', label: 'Contact Person' },
    { token: '{{companyName}}', label: 'Company' },
    { token: '{{ourCompany}}', label: 'Our Company' },
    { token: '{{leadNumber}}', label: 'Lead No.' },
    { token: '{{scheduledDate}}', label: 'Scheduled Date' },
    { token: '{{reminderNote}}', label: 'Reminder Note' }
  ],
  WA_TEMPLATE_QUOTATION: [
    { token: '{{customerName}}', label: 'Contact Person' },
    { token: '{{companyName}}', label: 'Customer Company' },
    { token: '{{ourCompany}}', label: 'Our Company' },
    { token: '{{quotationNumber}}', label: 'Quotation No.' },
    { token: '{{quotationDate}}', label: 'Quotation Date' },
    { token: '{{totalAmount}}', label: 'Grand Total' },
    { token: '{{validUntilLine}}', label: 'Valid Until Line' },
    { token: '{{gstSuffix}}', label: 'Our GSTIN' }
  ]
});

export const parseWhatsAppTemplateOption = (option) => {
  if (!option) return null;
  let body = '';
  let isDefault = false;

  try {
    const parsed = JSON.parse(option.value || '{}');
    if (parsed && typeof parsed === 'object') {
      body = String(parsed.body || '');
      isDefault = Boolean(parsed.isDefault);
    } else {
      body = String(option.value || '');
    }
  } catch {
    body = String(option.value || '');
  }

  return {
    _id: option._id,
    category: option.category,
    label: option.label || 'Untitled Format',
    body,
    isDefault
  };
};

export const serializeWhatsAppTemplateValue = ({ body = '', isDefault = false }) =>
  JSON.stringify({
    body: String(body || '').trim(),
    isDefault: Boolean(isDefault)
  });

export const sortWhatsAppTemplates = (options = []) =>
  options
    .map(parseWhatsAppTemplateOption)
    .filter(Boolean)
    .sort((a, b) => {
      if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
      return a.label.localeCompare(b.label);
    });

export const pickDefaultWhatsAppTemplate = (templates = []) =>
  templates.find((t) => t.isDefault) || templates[0] || null;

const formatReadableDate = (val) => {
  if (!val) return '';
  const dt = new Date(val);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};

export const buildTemplateVariableMap = (type, record = {}, company = null) => {
  const ourCompany =
    record?.companySnapshot?.name ||
    company?.name ||
    record?.companyId?.name ||
    'Our Company';

  if (type === WA_TEMPLATE_CATEGORIES.QUOTATION) {
    const validUntilStr = formatReadableDate(record?.validUntil);
    const gstNo = record?.companySnapshot?.gstNumber || company?.gstNumber || '';
    return {
      customerName:
        record?.customerSnapshot?.contactPerson ||
        record?.customerSnapshot?.customerName ||
        'Sir/Madam',
      companyName: record?.customerSnapshot?.customerName || 'Your Company',
      ourCompany,
      gstSuffix: gstNo ? ` (GSTIN: ${gstNo})` : '',
      quotationNumber: record?.customRefNo || record?.quotationNumber || 'Quotation',
      quotationDate: formatReadableDate(record?.quotationDate || record?.createdAt),
      totalAmount: Number(record?.grandTotal || 0).toFixed(2),
      validUntil: validUntilStr,
      validUntilLine: validUntilStr ? `- *Valid Until:* ${validUntilStr}` : ''
    };
  }

  if (type === WA_TEMPLATE_CATEGORIES.FOLLOWUP) {
    const leadRef = record?.leadId && typeof record.leadId === 'object' ? record.leadId : null;
    const custRef =
      record?.customerId && typeof record.customerId === 'object' ? record.customerId : null;
    return {
      customerName:
        leadRef?.contactPerson ||
        custRef?.contactPerson ||
        leadRef?.customerOrCompanyName ||
        custRef?.customerName ||
        'Sir/Madam',
      companyName:
        leadRef?.customerOrCompanyName || custRef?.customerName || 'your enquiry',
      ourCompany,
      leadNumber: leadRef?.leadNumber || custRef?.customerCode || '',
      scheduledDate: formatReadableDate(record?.scheduledAt) || 'scheduled date',
      reminderNote: record?.reminderNote || 'our recent discussion'
    };
  }

  return {
    customerName:
      record?.contactPerson ||
      record?.customerOrCompanyName ||
      record?.companyName ||
      record?.customerName ||
      'Sir/Madam',
    companyName:
      record?.customerOrCompanyName ||
      record?.companyName ||
      record?.customerName ||
      'your company',
    ourCompany,
    leadNumber:
      record?.leadNumber ||
      record?.customerCode ||
      (record?.contactSerialNumber ? `#${record.contactSerialNumber}` : ''),
    status: record?.status || 'New Enquiry',
    city: record?.city || record?.state || ''
  };
};

export const renderWhatsAppTemplate = (body = '', vars = {}) => {
  const replaced = String(body || '').replace(/\{\{(\w+)\}\}/g, (_, key) =>
    vars[key] !== undefined && vars[key] !== null ? String(vars[key]) : ''
  );

  return replaced
    .split('\n')
    .filter((line, idx, arr) => {
      const trimmed = line.trim();
      // Collapse consecutive empty lines caused by optional tokens like {{validUntilLine}}
      if (!trimmed && idx > 0 && !arr[idx - 1].trim()) return false;
      return true;
    })
    .join('\n')
    .trim();
};

export const normalizeWhatsAppDigits = (raw = '') => {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
};

export const buildWhatsAppWebUrl = (mobileNumber = '', message = '') => {
  const digits = normalizeWhatsAppDigits(mobileNumber);
  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return digits && digits.length >= 10
    ? `https://wa.me/${digits}${query}`
    : `https://wa.me/${query}`;
};

