import { ApiError } from '../utils/ApiError.js';

const SHARED_SOURCE_DEFAULTS = Object.freeze([
  'Cold Call',
  'Direct',
  'Exhibition',
  'IndiaMART',
  'Other',
  'Referral',
  'TradeIndia',
  'Website',
  'WhatsApp'
]);

const STARTER_DEFAULTS = Object.freeze({
  CONTACT_SOURCE: SHARED_SOURCE_DEFAULTS,
  INDUSTRY_TYPE: [
    'Pipe & Profile Extrusion',
    'Blown Film & Packaging',
    'Sheet & Thermoforming',
    'Woven Sack & Raffia',
    'Plastic Recycling',
    'Masterbatch & Compounding',
    'Cable & Wire Extrusion',
    'Injection & Blow Moulding',
    'Other'
  ],
  LEAD_SOURCE: SHARED_SOURCE_DEFAULTS,
  PAYMENT_TERM: [
    '50% advance along with Order & Balance 50% against Performa Invoice before dispatch.',
    '30% advance with Purchase Order, 40% during manufacturing & 30% before dispatch.',
    '100% Advance against Proforma Invoice before dispatch.',
    '100% Irrevocable Letter of Credit (L/C) at Sight / Export Wire Transfer.'
  ],
  COMMERCIAL_TERM: [
    {
      label: 'Standard Domestic Machinery (Ex-Works)',
      value: [
        'Price: Prices quoted are basic, Unpacked, Ex – Works Ahmedabad.',
        'Packing Charge: 3% for wooden box or otherwise at actual.',
        'Tax: GST 18% taxes are extra as applicable',
        'Freight: Extra at actual (On To pay basis). We cannot be held responsible for any delay in transit by transporters.',
        'Transit Insurance: To be arranged and borne by you.',
        'Installation & Commissioning: Installation of machines at your cost. We will charge Rs. 3500 per day plus travel, lodging and food expenses.',
        'Warranty: Free replacement of components having manufacturing defect for 12 months from dispatch (normal wear & tear and electrical parts excluded).',
        'Validity: This offer is valid for 30 days from date of submission.',
        'Cancellation: Order once placed cannot be cancelled; advance stands forfeited.',
        'Jurisdiction: Subject to Ahmedabad Jurisdiction Only.'
      ].join('\n')
    },
    {
      label: 'Spare Parts / Screw & Barrel Supply',
      value: [
        'Price: Basic price Ex-Works Ahmedabad; packing & forwarding extra at actual.',
        'Tax: GST 18% extra as applicable.',
        'Payment: 50% Advance with PO & Balance 50% prior to dispatch.',
        'Delivery: Within 2-3 weeks from receipt of advance payment & technical drawing confirmation.',
        'Dispatch & Insurance: Freight to-pay basis; transit risk & insurance on buyer account.',
        'Jurisdiction: Subject to Ahmedabad Jurisdiction Only.'
      ].join('\n')
    },
    {
      label: 'Export Machinery / Irrevocable L/C',
      value: [
        'Price: FOB Mundra / Nhava Sheva Seaport, India (USD / INR as agreed).',
        'Packing: Seaworthy Export Fumigated Wooden Crates included as specified.',
        'Payment: 40% Advance via Wire Transfer (T/T) & 60% against Irrevocable L/C at Sight / Scan Copy of B/L.',
        'Inspection: Pre-dispatch video & dimensional inspection at our Ahmedabad works.',
        'Warranty: 12 months from Bill of Lading date against manufacturing defects.',
        'Jurisdiction: Arbitration under Indian Commercial Law, Ahmedabad.'
      ].join('\n')
    }
  ],
  CLOSING_NOTE: [
    {
      label: 'Standard Valued Order Closing',
      value: [
        'We hope and trust that our offer is in line with your requirement and we now look forward to the pleasure of receiving your valuable order.',
        'Thanking you and assuring you of our best product quality and services at all times.'
      ].join('\n')
    },
    {
      label: 'Spare Parts / Quick Dispatch Closing',
      value: [
        'Looking forward to your confirmation and valued purchase order for prompt dispatch.',
        'Thanking you and assuring you of our best service and quality at all times.'
      ].join('\n')
    }
  ],
  WA_TEMPLATE_LEAD: [
    {
      label: 'Pre-Format: Enquiry Welcome',
      value: JSON.stringify({
        isDefault: true,
        body: [
          'Hello {{customerName}},',
          'Greetings from *{{ourCompany}}*!',
          'Thank you for your enquiry ({{leadNumber}}) for {{companyName}}.',
          'Our team has received your requirement and would be happy to share technical details and our best offer.',
          'Please let us know a convenient time to connect.'
        ].join('\n')
      })
    },
    {
      label: 'Requirement & Catalog Request',
      value: JSON.stringify({
        isDefault: false,
        body: [
          'Hello {{customerName}},',
          'Warm regards from *{{ourCompany}}*.',
          'Regarding your enquiry ({{leadNumber}}) — could you please share your required output capacity, material details, or target specifications so we can prepare an accurate proposal for you?'
        ].join('\n')
      })
    }
  ],
  WA_TEMPLATE_FOLLOWUP: [
    {
      label: 'Pre-Format: Follow-Up Reminder',
      value: JSON.stringify({
        isDefault: true,
        body: [
          'Hello {{customerName}},',
          'Greetings from *{{ourCompany}}*.',
          'This is a gentle follow-up regarding {{companyName}} ({{leadNumber}}).',
          'Scheduled Note: {{reminderNote}}',
          'Kindly let us know if you have any updates or need any further information.'
        ].join('\n')
      })
    },
    {
      label: 'Quotation / Decision Check-In',
      value: JSON.stringify({
        isDefault: false,
        body: [
          'Hello {{customerName}},',
          'Following up from *{{ourCompany}}* regarding our discussion on {{scheduledDate}}.',
          'Please let us know if we can proceed with the next steps or schedule a quick call today.'
        ].join('\n')
      })
    }
  ],
  WA_TEMPLATE_QUOTATION: [
    {
      label: 'Pre-Format: Official Quotation Offer',
      value: JSON.stringify({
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
      })
    },
    {
      label: 'Revised Offer / Final Price Note',
      value: JSON.stringify({
        isDefault: false,
        body: [
          'Hello {{customerName}},',
          'Greetings from *{{ourCompany}}*.',
          'As discussed, please review Quotation *{{quotationNumber}}* dated {{quotationDate}} for *INR {{totalAmount}}*.',
          'Looking forward to your valuable purchase order and confirmation.'
        ].join('\n')
      })
    }
  ]
});

const escapeRegex = (val = '') => String(val).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ensureCategorySeeded = async (MasterOption, category) => {
  const defaults = STARTER_DEFAULTS[category] || [];
  if (defaults.length === 0) return;

  const existing = await MasterOption.find({ category }).select('label').lean();
  const existingSet = new Set(existing.map((o) => String(o.label || '').toLowerCase()));
  const missing = defaults
    .map((entry) =>
      typeof entry === 'string'
        ? { label: entry, value: entry }
        : { label: entry.label, value: entry.value }
    )
    .filter((entry) => !existingSet.has(entry.label.toLowerCase()))
    .map((entry) => ({
      category,
      label: entry.label,
      value: entry.value,
      isActive: true
    }));

  if (missing.length > 0) {
    await MasterOption.insertMany(missing, { ordered: false }).catch(() => {});
  }
};

const SOURCE_CATEGORIES = new Set(['CONTACT_SOURCE', 'LEAD_SOURCE']);

const getSiblingSourceCategory = (category) =>
  category === 'CONTACT_SOURCE' ? 'LEAD_SOURCE' : category === 'LEAD_SOURCE' ? 'CONTACT_SOURCE' : null;

export const mirrorUnifiedSourceChange = async (
  MasterOption,
  { category, op, oldLabel = '', newLabel = '', actorId = null }
) => {
  const sibling = getSiblingSourceCategory(category);
  if (!sibling) return;

  if (op === 'create' && newLabel) {
    const exists = await MasterOption.findOne({
      category: sibling,
      label: { $regex: `^${escapeRegex(newLabel)}$`, $options: 'i' }
    }).lean();
    if (!exists) {
      await MasterOption.create({
        category: sibling,
        label: newLabel,
        value: newLabel,
        isActive: true,
        createdBy: actorId || null
      }).catch(() => {});
    }
    return;
  }

  if (op === 'update' && newLabel) {
    const target = oldLabel || newLabel;
    const updated = await MasterOption.findOneAndUpdate(
      {
        category: sibling,
        label: { $regex: `^${escapeRegex(target)}$`, $options: 'i' }
      },
      { $set: { label: newLabel, value: newLabel, isActive: true } }
    );
    if (!updated) {
      await mirrorUnifiedSourceChange(MasterOption, {
        category,
        op: 'create',
        newLabel,
        actorId
      });
    }
    return;
  }

  if (op === 'delete' && oldLabel) {
    await MasterOption.deleteMany({
      category: sibling,
      label: { $regex: `^${escapeRegex(oldLabel)}$`, $options: 'i' }
    });
  }
};

export const ensureSourcesSynced = async (MasterOption) => {
  await Promise.all([
    ensureCategorySeeded(MasterOption, 'CONTACT_SOURCE'),
    ensureCategorySeeded(MasterOption, 'LEAD_SOURCE')
  ]);

  const allSources = await MasterOption.find({
    category: { $in: ['CONTACT_SOURCE', 'LEAD_SOURCE'] },
    isActive: true
  })
    .select('category label')
    .lean();

  const contactSet = new Set(
    allSources.filter((s) => s.category === 'CONTACT_SOURCE').map((s) => s.label.toLowerCase())
  );
  const leadSet = new Set(
    allSources.filter((s) => s.category === 'LEAD_SOURCE').map((s) => s.label.toLowerCase())
  );

  const missingSync = [];
  for (const doc of allSources) {
    const key = doc.label.toLowerCase();
    if (doc.category === 'LEAD_SOURCE' && !contactSet.has(key)) {
      contactSet.add(key);
      missingSync.push({ category: 'CONTACT_SOURCE', label: doc.label, value: doc.label, isActive: true });
    } else if (doc.category === 'CONTACT_SOURCE' && !leadSet.has(key)) {
      leadSet.add(key);
      missingSync.push({ category: 'LEAD_SOURCE', label: doc.label, value: doc.label, isActive: true });
    }
  }

  if (missingSync.length > 0) {
    await MasterOption.insertMany(missingSync, { ordered: false }).catch(() => {});
  }
};

const ensureCompanyBankSeeded = async (MasterOption, activeCompany) => {
  const bank = activeCompany?.bankDetails;
  if (!bank || (!bank.bankName && !bank.accountNumber)) return;

  const existingCount = await MasterOption.countDocuments({ category: 'BANK_DETAIL' });
  if (existingCount > 0) return;

  const title = bank.bankName
    ? `${bank.bankName}${bank.branch ? ` - ${bank.branch}` : ''}${
        bank.accountNumber ? ` (${bank.accountNumber})` : ''
      }`
    : 'Primary Company Bank';

  await MasterOption.create({
    category: 'BANK_DETAIL',
    label: title,
    value: JSON.stringify({
      accountName: bank.accountName || activeCompany.name || '',
      accountType: bank.accountType || 'Current Account',
      bankName: bank.bankName || '',
      branch: bank.branch || '',
      accountNumber: bank.accountNumber || '',
      ifscCode: bank.ifscCode || '',
      swiftCode: bank.swiftCode || '',
      branchAddress: bank.branchAddress || ''
    }),
    isActive: true
  }).catch(() => {});
};

export const listMasterOptions = async (tenantModels, query = {}, activeCompany = null) => {
  const { MasterOption } = tenantModels;
  const requestedCategory = query.category ? String(query.category).trim().toUpperCase() : '';
  const categories = requestedCategory
    ? [requestedCategory]
    : [...Object.keys(STARTER_DEFAULTS), 'BANK_DETAIL'];

  if (!requestedCategory || SOURCE_CATEGORIES.has(requestedCategory)) {
    await ensureSourcesSynced(MasterOption);
  }
  if (!requestedCategory || requestedCategory === 'BANK_DETAIL') {
    await ensureCompanyBankSeeded(MasterOption, activeCompany);
  }
  await Promise.all(
    categories
      .filter((cat) => !SOURCE_CATEGORIES.has(cat) && cat !== 'BANK_DETAIL')
      .map((cat) => ensureCategorySeeded(MasterOption, cat))
  );

  const filter = { isActive: true };
  if (requestedCategory) {
    filter.category = requestedCategory;
  }

  const items = await MasterOption.find(filter)
    .sort({ category: 1, label: 1 })
    .lean();

  const grouped = {
    CONTACT_SOURCE: [],
    INDUSTRY_TYPE: [],
    LEAD_SOURCE: [],
    PAYMENT_TERM: [],
    COMMERCIAL_TERM: [],
    BANK_DETAIL: [],
    CLOSING_NOTE: [],
    WA_TEMPLATE_LEAD: [],
    WA_TEMPLATE_FOLLOWUP: [],
    WA_TEMPLATE_QUOTATION: []
  };

  for (const item of items) {
    if (grouped[item.category]) {
      grouped[item.category].push(item);
    }
  }

  return { items, grouped };
};

const isWhatsAppTemplateCategory = (category = '') =>
  String(category).startsWith('WA_TEMPLATE_');

const parseWhatsAppTemplateValue = (rawValue = '') => {
  try {
    const parsed = JSON.parse(rawValue);
    if (parsed && typeof parsed === 'object') {
      return { body: String(parsed.body || ''), isDefault: Boolean(parsed.isDefault) };
    }
  } catch {
    // Plain text fallback
  }
  return { body: String(rawValue || ''), isDefault: false };
};

const syncDefaultTemplateFlag = async (MasterOption, category, rawValue, excludeId = null) => {
  if (!isWhatsAppTemplateCategory(category)) return;
  const { isDefault } = parseWhatsAppTemplateValue(rawValue);
  if (!isDefault) return;

  const query = { category };
  if (excludeId) query._id = { $ne: excludeId };
  const siblings = await MasterOption.find(query);
  await Promise.all(
    siblings.map((doc) => {
      const parsed = parseWhatsAppTemplateValue(doc.value);
      if (!parsed.isDefault) return null;
      doc.value = JSON.stringify({ ...parsed, isDefault: false });
      return doc.save();
    })
  );
};

export const createMasterOption = async (tenantModels, { category, label, value }, actor) => {
  const { MasterOption } = tenantModels;
  const cleanLabel = String(label || '').trim();
  const cleanValue = String(value !== undefined ? value : cleanLabel).trim() || cleanLabel;
  if (!cleanLabel) {
    throw new ApiError(400, 'Option name is required');
  }

  const existing = await MasterOption.findOne({
    category,
    label: { $regex: `^${escapeRegex(cleanLabel)}$`, $options: 'i' }
  }).lean();

  if (existing) {
    throw new ApiError(409, `"${existing.label}" already exists in this list`);
  }

  await syncDefaultTemplateFlag(MasterOption, category, cleanValue);

  const created = await MasterOption.create({
    category,
    label: cleanLabel,
    value: cleanValue,
    isActive: true,
    createdBy: actor?._id || null
  });

  if (SOURCE_CATEGORIES.has(category)) {
    await mirrorUnifiedSourceChange(MasterOption, {
      category,
      op: 'create',
      newLabel: cleanLabel,
      actorId: actor?._id || null
    });
  }

  return created;
};

export const updateMasterOption = async (tenantModels, optionId, { label, value }) => {
  const { MasterOption } = tenantModels;
  const option = await MasterOption.findById(optionId);
  if (!option) {
    throw new ApiError(404, 'Master option not found');
  }

  const cleanLabel = String(label || '').trim();
  const cleanValue =
    value !== undefined
      ? String(value).trim() || cleanLabel
      : ['COMMERCIAL_TERM', 'BANK_DETAIL', 'CLOSING_NOTE'].includes(option.category) ||
          isWhatsAppTemplateCategory(option.category)
        ? option.value
        : cleanLabel;
  if (!cleanLabel) {
    throw new ApiError(400, 'Option name is required');
  }

  const duplicate = await MasterOption.findOne({
    _id: { $ne: optionId },
    category: option.category,
    label: { $regex: `^${escapeRegex(cleanLabel)}$`, $options: 'i' }
  }).lean();

  if (duplicate) {
    throw new ApiError(409, `"${duplicate.label}" already exists in this list`);
  }

  await syncDefaultTemplateFlag(MasterOption, option.category, cleanValue, optionId);

  const previousLabel = option.label;
  option.label = cleanLabel;
  option.value = cleanValue;
  await option.save();

  if (SOURCE_CATEGORIES.has(option.category)) {
    await mirrorUnifiedSourceChange(MasterOption, {
      category: option.category,
      op: 'update',
      oldLabel: previousLabel,
      newLabel: cleanLabel
    });
  }

  return option;
};

export const deleteMasterOption = async (tenantModels, optionId) => {
  const { MasterOption } = tenantModels;
  const deleted = await MasterOption.findByIdAndDelete(optionId);
  if (!deleted) {
    throw new ApiError(404, 'Master option not found');
  }
  if (SOURCE_CATEGORIES.has(deleted.category)) {
    await mirrorUnifiedSourceChange(MasterOption, {
      category: deleted.category,
      op: 'delete',
      oldLabel: deleted.label
    });
  }
  return deleted;
};

