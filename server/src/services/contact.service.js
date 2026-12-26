import jwt from 'jsonwebtoken';
import { ASSIGNMENT_MODES, COUNTER_KEYS, ROLES } from '../config/constants.js';
import { env } from '../config/env.js';
import { ACTIONS, MODULES } from '../config/permissions.js';
import { getTenantModels } from '../config/tenantDbManager.js';
import { hasModulePermission } from '../middleware/permission.middleware.js';
import { ApiError } from '../utils/ApiError.js';
import { convertToCsv } from '../utils/csvHelper.js';
import {
  buildPaginationMeta,
  buildSearchRegex,
  parsePaginationParams
} from '../utils/paginationHelper.js';
import {
  buildAssigneeScopeOr,
  hasAssigneeAccess,
  normalizeAssigneeIds,
  resolveAutoAssignedEmployeeDetails,
  verifyCompanyEmployee,
  verifyCompanyEmployees
} from './leadAssignment.service.js';
import { ensureSourcesSynced, mirrorUnifiedSourceChange } from './masterOption.service.js';
import { getUsersMapByIds } from './user.service.js';

const DEFAULT_MASTER_OPTIONS = Object.freeze({
  CONTACT_SOURCE: [
    'Cold Call',
    'Direct',
    'Exhibition',
    'IndiaMART',
    'Other',
    'Referral',
    'TradeIndia',
    'Website',
    'WhatsApp'
  ],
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
  ]
});

const cleanVCardValue = (val = '') =>
  String(val)
    .replace(/[\r\n]+/g, ' ')
    .replace(/[;\\]/g, ' ')
    .trim();

const normalizeCountryCode = (cc = '+91') => {
  const digits = String(cc || '+91').replace(/\D/g, '');
  return digits ? `+${digits}` : '+91';
};

export const normalizePhoneEntry = (countryCode = '+91', rawNumber = '') => {
  let cleanNum = String(rawNumber || '').trim();
  let cc = normalizeCountryCode(countryCode);

  if (cleanNum.startsWith('+')) {
    const match = cleanNum.match(/^(\+\d{1,4})[\s-]*(.+)$/);
    if (match) {
      cc = normalizeCountryCode(match[1]);
      cleanNum = match[2].trim();
    }
  }

  const numDigits = cleanNum.replace(/\D/g, '');
  const ccDigits = cc.replace(/\D/g, '');
  let coreDigits = numDigits.replace(/^0+/, '');
  if (ccDigits === '91' && coreDigits.length > 10 && coreDigits.startsWith('91')) {
    coreDigits = coreDigits.slice(-10);
  } else if (coreDigits.length > 10 && ccDigits && coreDigits.startsWith(ccDigits)) {
    coreDigits = coreDigits.slice(ccDigits.length);
  }

  return {
    countryCode: cc,
    number: cleanNum,
    formatted: cleanNum ? `${cc} ${cleanNum}`.trim() : '',
    keys: coreDigits ? [...new Set([coreDigits, `${ccDigits}${coreDigits}`])] : []
  };
};

const prepareContactData = (payload = {}, existing = null) => {
  const next = { ...payload };
  delete next.creationDate;

  // Build primary phone entries from array or legacy flat mobileNumber
  let primaryEntries = [];
  if (Array.isArray(payload.mobileNumbers) && payload.mobileNumbers.length > 0) {
    primaryEntries = payload.mobileNumbers
      .map((p) => normalizePhoneEntry(p.countryCode || payload.countryCode || '+91', p.number))
      .filter((p) => p.number);
  } else if (payload.mobileNumber !== undefined) {
    const parsed = normalizePhoneEntry(
      payload.countryCode || existing?.countryCode || '+91',
      payload.mobileNumber
    );
    if (parsed.number) primaryEntries = [parsed];
  } else if (existing) {
    const fallbackArr =
      Array.isArray(existing.mobileNumbers) && existing.mobileNumbers.length > 0
        ? existing.mobileNumbers
        : [{ countryCode: existing.countryCode || '+91', number: existing.mobileNumber || '' }];
    primaryEntries = fallbackArr
      .map((p) => normalizePhoneEntry(p.countryCode || '+91', p.number))
      .filter((p) => p.number);
  }

  const additionalContactsRaw =
    payload.additionalContacts !== undefined
      ? payload.additionalContacts
      : existing?.additionalContacts || [];

  const additionalContacts = (additionalContactsRaw || [])
    .filter((p) => String(p?.name || '').trim())
    .map((p) => ({
      name: String(p.name).trim(),
      designation: String(p.designation || '').trim(),
      email: String(p.email || '').trim().toLowerCase(),
      mobileNumbers: (p.mobileNumbers || [])
        .map((m) => normalizePhoneEntry(m.countryCode || '+91', m.number))
        .filter((m) => m.number)
        .map((m) => ({ countryCode: m.countryCode, number: m.number }))
    }));

  const normalizedPhonesSet = new Set();
  const seenKeyMap = new Map();

  const registerPhoneKeys = (entry, displayLabel) => {
    for (const k of entry.keys) {
      if (seenKeyMap.has(k) && seenKeyMap.get(k) !== displayLabel) {
        throw new ApiError(
          400,
          `Duplicate mobile number "${entry.formatted || entry.number}" entered twice in this form.`
        );
      }
      normalizedPhonesSet.add(k);
    }
    entry.keys.forEach((k) => seenKeyMap.set(k, displayLabel));
  };

  primaryEntries.forEach((entry, idx) => registerPhoneKeys(entry, `primary-${idx}`));
  additionalContacts.forEach((person, pIdx) => {
    person.mobileNumbers.forEach((m, mIdx) => {
      const parsed = normalizePhoneEntry(m.countryCode, m.number);
      registerPhoneKeys(parsed, `add-${pIdx}-${mIdx}`);
    });
  });

  if (primaryEntries.length > 0) {
    next.countryCode = primaryEntries[0].countryCode;
    next.mobileNumber =
      primaryEntries[0].countryCode === '+91' && !primaryEntries[0].number.startsWith('+')
        ? primaryEntries[0].number
        : `${primaryEntries[0].countryCode} ${primaryEntries[0].number}`.trim();
    next.mobileNumbers = primaryEntries.map((p) => ({
      countryCode: p.countryCode,
      number: p.number
    }));
  }

  next.additionalContacts = additionalContacts;
  next.normalizedPhones = [...normalizedPhonesSet];

  // Sync Source of Contact Details (multi-select array) and legacy single `source`
  if (payload.sourceDetails !== undefined) {
    const cleanSources = [
      ...new Set(
        (payload.sourceDetails || [])
          .map((s) => String(s || '').trim())
          .filter(Boolean)
      )
    ];
    next.sourceDetails = cleanSources;
    if (!payload.source) {
      next.source = cleanSources[0] || 'Direct';
    }
  } else if (payload.source !== undefined) {
    const cleanSource = String(payload.source || 'Direct').trim() || 'Direct';
    next.source = cleanSource;
    if (!existing?.sourceDetails?.length) {
      next.sourceDetails = [cleanSource];
    }
  } else if (!existing) {
    next.sourceDetails = ['Direct'];
    next.source = 'Direct';
  }

  // Sync Industry Types (multi-select array) and legacy single `industryType`
  if (payload.industryTypes !== undefined) {
    const cleanIndustries = [
      ...new Set(
        (payload.industryTypes || [])
          .map((s) => String(s || '').trim())
          .filter(Boolean)
      )
    ];
    next.industryTypes = cleanIndustries;
    if (!payload.industryType) {
      next.industryType = cleanIndustries.join(', ');
    }
  } else if (payload.industryType !== undefined) {
    const cleanIndustry = String(payload.industryType || '').trim();
    next.industryType = cleanIndustry;
    next.industryTypes = cleanIndustry
      ? [
          ...new Set(
            cleanIndustry
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          )
        ]
      : [];
  }

  // Handle "Same as Company Address" auto-mirror
  const effectiveSameAsCompany =
    payload.sameAsCompanyAddress !== undefined
      ? Boolean(payload.sameAsCompanyAddress)
      : Boolean(existing?.sameAsCompanyAddress);
  if (effectiveSameAsCompany) {
    next.sameAsCompanyAddress = true;
    next.factoryAddress =
      payload.address !== undefined ? String(payload.address || '').trim() : existing?.address || '';
  }

  return next;
};

const assertNoDuplicatePhones = async (Contact, normalizedPhones = [], excludeId = null) => {
  if (!normalizedPhones || normalizedPhones.length === 0) return;

  const query = {
    status: { $ne: 'ARCHIVED' },
    normalizedPhones: { $in: normalizedPhones }
  };
  if (excludeId) {
    query._id = { $ne: excludeId };
  }

  const conflict = await Contact.findOne(query)
    .select('contactNumber companyName contactPerson mobileNumber')
    .lean();

  if (conflict) {
    const refTag = conflict.contactNumber ? ` (#${conflict.contactNumber})` : '';
    throw new ApiError(
      409,
      `Duplicate mobile number blocked: already saved under "${conflict.companyName}"${refTag} (${conflict.mobileNumber}).`
    );
  }
};

const getNextContactNumber = async (CounterModel, ContactModel) => {
  const existingCounter = await CounterModel.findOne({ key: COUNTER_KEYS.CONTACT }).lean();
  let doc;
  if (!existingCounter) {
    const countExisting = await ContactModel.countDocuments();
    const startAt = Math.max(1000, 1000 + countExisting);
    doc = await CounterModel.findOneAndUpdate(
      { key: COUNTER_KEYS.CONTACT },
      { $setOnInsert: { seq: startAt + 1 } },
      { new: true, upsert: true }
    );
  } else {
    doc = await CounterModel.findOneAndUpdate(
      { key: COUNTER_KEYS.CONTACT },
      { $inc: { seq: 1 } },
      { new: true, upsert: true }
    );
  }
  return String(doc.seq);
};

export const buildVCardString = (contacts = []) => {
  const cards = [];

  for (const c of contacts) {
    const company = cleanVCardValue(c.companyName || '');
    const person = cleanVCardValue(c.contactPerson || company || 'Contact');
    const title = cleanVCardValue(c.designation || '');
    const email = cleanVCardValue(c.email || '');
    const website = cleanVCardValue(c.website || '');

    const primaryPhones =
      Array.isArray(c.mobileNumbers) && c.mobileNumbers.length > 0
        ? c.mobileNumbers.map((p) => `${p.countryCode || '+91'}${p.number}`.replace(/\s+/g, ''))
        : [String(c.mobileNumber || '').trim()].filter(Boolean);

    const fullName =
      company && company.toLowerCase() !== person.toLowerCase()
        ? `${person} (${company})`
        : person;

    cards.push(
      [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `FN:${fullName}`,
        `N:${person};;;;`,
        ...(company ? [`ORG:${company}`] : []),
        ...(title ? [`TITLE:${title}`] : []),
        ...primaryPhones.map((ph) => `TEL;TYPE=CELL:${ph}`),
        ...(email ? [`EMAIL;TYPE=WORK:${email}`] : []),
        ...(website ? [`URL:${website}`] : []),
        'END:VCARD'
      ].join('\r\n')
    );

    if (Array.isArray(c.additionalContacts)) {
      for (const addP of c.additionalContacts) {
        const addName = cleanVCardValue(addP.name || '');
        const addPhones = (addP.mobileNumbers || [])
          .map((p) => `${p.countryCode || '+91'}${p.number}`.replace(/\s+/g, ''))
          .filter(Boolean);
        if (!addName || addPhones.length === 0) continue;

        const addFullName =
          company && company.toLowerCase() !== addName.toLowerCase()
            ? `${addName} (${company})`
            : addName;
        cards.push(
          [
            'BEGIN:VCARD',
            'VERSION:3.0',
            `FN:${addFullName}`,
            `N:${addName};;;;`,
            ...(company ? [`ORG:${company}`] : []),
            ...(addP.designation ? [`TITLE:${cleanVCardValue(addP.designation)}`] : []),
            ...addPhones.map((ph) => `TEL;TYPE=CELL:${ph}`),
            ...(addP.email ? [`EMAIL;TYPE=WORK:${cleanVCardValue(addP.email)}`] : []),
            'END:VCARD'
          ].join('\r\n')
        );
      }
    }
  }

  return cards.join('\r\n');
};

const resolvePhoneSyncContacts = async (tenantModels, payload = {}, actor) => {
  const { Contact } = tenantModels;
  const filter = {};
  if (actor.role === ROLES.SALES_EMPLOYEE) {
    filter.$and = filter.$and || [];
    filter.$and.push({ $or: [...buildAssigneeScopeOr(actor._id), { createdBy: actor._id }] });
  }

  if (payload.mode === 'selected') {
    if (!Array.isArray(payload.contactIds) || payload.contactIds.length === 0) {
      throw new ApiError(400, 'Select at least one contact to sync to phone');
    }
    filter._id = { $in: payload.contactIds };
  } else if (payload.mode === 'unsynced') {
    filter.status = { $ne: 'ARCHIVED' };
    filter.phoneSyncedBy = { $ne: actor._id };
  } else {
    filter.status = { $ne: 'ARCHIVED' };
  }

  const contacts = await Contact.find(filter)
    .select('_id companyName contactPerson designation mobileNumber mobileNumbers additionalContacts email website status')
    .sort({ createdAt: -1 })
    .limit(500)
    .lean();

  if (contacts.length === 0) {
    if (payload.mode === 'unsynced') {
      const hasAnyActive = await Contact.exists({ status: { $ne: 'ARCHIVED' } });
      throw new ApiError(
        400,
        hasAnyActive
          ? 'All active contacts are already synced to your phone.'
          : 'No active contacts found in this company yet.'
      );
    }
    throw new ApiError(400, 'No matching contacts found to sync.');
  }

  return contacts;
};

const hydrateContactsWithUsers = async (contacts, actorId = null) => {
  const userMap = await getUsersMapByIds(
    contacts.flatMap((c) => [c.assignedTo, ...(c.assignedToIds || []), c.createdBy, c.enteredBy])
  );
  return contacts.map((contact) => {
    const resolvedEnteredById = contact.enteredBy || contact.createdBy;
    const ids = normalizeAssigneeIds(contact.assignedTo, contact.assignedToIds);
    const assignedToUsers = ids.map((id) => userMap.get(id)).filter(Boolean);
    const primaryUser =
      (contact.assignedTo ? userMap.get(String(contact.assignedTo)) || null : null) ||
      assignedToUsers[0] ||
      null;
    return {
      ...contact,
      sourceDetails:
        Array.isArray(contact.sourceDetails) && contact.sourceDetails.length > 0
          ? contact.sourceDetails
          : contact.source
            ? [contact.source]
            : ['Direct'],
      assignedToIds: ids,
      assignedToUser: primaryUser,
      assignedToUsers: assignedToUsers.length > 0 ? assignedToUsers : primaryUser ? [primaryUser] : [],
      enteredByUser: resolvedEnteredById ? userMap.get(String(resolvedEnteredById)) || null : null,
      createdByUser: userMap.get(String(contact.createdBy)) || null,
      isSyncedByMe:
        Boolean(actorId) &&
        Array.isArray(contact.phoneSyncedBy) &&
        contact.phoneSyncedBy.some((uid) => String(uid) === String(actorId))
    };
  });
};

const buildContactListFilter = (query = {}, actor) => {
  const filter = {};
  if (actor.role === ROLES.SALES_EMPLOYEE) {
    filter.$and = filter.$and || [];
    filter.$and.push({ $or: [...buildAssigneeScopeOr(actor._id), { createdBy: actor._id }] });
  } else if (query.assignedTo) {
    filter.$and = filter.$and || [];
    filter.$and.push({ $or: buildAssigneeScopeOr(query.assignedTo) });
  }

  if (query.unconvertedOnly === 'true') {
    filter.status = { $in: ['NEW', 'QUALIFIED'] };
    filter.convertedLeadId = null;
  } else if (query.status) {
    filter.status = query.status;
  }

  if (query.labelId) {
    filter.labelIds = query.labelId;
  }
  if (query.enteredBy) {
    filter.enteredBy = query.enteredBy;
  }
  if (query.sourceDetail) {
    const sourceValues = String(query.sourceDetail)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (sourceValues.length > 0) {
      filter.$and = filter.$and || [];
      filter.$and.push({
        $or: [{ sourceDetails: { $in: sourceValues } }, { source: { $in: sourceValues } }]
      });
    }
  }
  if (query.industryType) {
    const indRegex = buildSearchRegex(query.industryType);
    filter.$and = filter.$and || [];
    filter.$and.push({
      $or: [{ industryTypes: indRegex }, { industryType: indRegex }]
    });
  }
  if (query.country) {
    filter.country = buildSearchRegex(query.country);
  }
  if (query.phoneSyncStatus === 'unsynced') {
    filter.phoneSyncedBy = { $ne: actor._id };
  } else if (query.phoneSyncStatus === 'synced') {
    filter.phoneSyncedBy = actor._id;
  }
  if (query.city) filter.city = buildSearchRegex(query.city);
  if (query.state) filter.state = buildSearchRegex(query.state);

  if (query.search) {
    const regex = buildSearchRegex(query.search);
    const digitsOnly = String(query.search).replace(/\D/g, '');
    const searchCondition = {
      $or: [
        { contactNumber: regex },
        { companyName: regex },
        { contactPerson: regex },
        { designation: regex },
        { mobileNumber: regex },
        ...(digitsOnly.length >= 4 ? [{ normalizedPhones: { $regex: digitsOnly } }] : []),
        { 'additionalContacts.name': regex },
        { 'additionalContacts.mobileNumbers.number': regex },
        { email: regex },
        { city: regex },
        { state: regex },
        { country: regex },
        { industryType: regex },
        { industryTypes: regex },
        { gstNumber: regex }
      ]
    };

    filter.$and = filter.$and || [];
    filter.$and.push(searchCondition);
  }

  return filter;
};

export const listContacts = async (tenantModels, query = {}, actor) => {
  const { Contact } = tenantModels;
  const { page, limit, skip, sort } = parsePaginationParams(query);
  const filter = buildContactListFilter(query, actor);

  const activeBaseFilter = { status: { $ne: 'ARCHIVED' } };
  if (actor.role === ROLES.SALES_EMPLOYEE) {
    activeBaseFilter.$or = [...buildAssigneeScopeOr(actor._id), { createdBy: actor._id }];
  }

  const [contacts, total, unsyncedCount, syncedCount] = await Promise.all([
    Contact.find(filter)
      .populate('labelIds', 'name color')
      .populate('convertedLeadId', 'leadNumber status')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Contact.countDocuments(filter),
    Contact.countDocuments({ ...activeBaseFilter, phoneSyncedBy: { $ne: actor._id } }),
    Contact.countDocuments({ ...activeBaseFilter, phoneSyncedBy: actor._id })
  ]);

  const meta = buildPaginationMeta(total, page, limit);
  const totalActiveCount = syncedCount + unsyncedCount;
  return {
    items: await hydrateContactsWithUsers(contacts, actor._id),
    meta: { ...meta, unsyncedCount, syncedCount, totalActiveCount }
  };
};

export const exportContactsCsv = async (tenantModels, query = {}, actor) => {
  const { Contact } = tenantModels;
  const filter = buildContactListFilter(query, actor);

  const rowsRaw = await Contact.find(filter)
    .populate('labelIds', 'name')
    .sort({ createdAt: -1 })
    .limit(5000)
    .lean();

  const hydrated = await hydrateContactsWithUsers(rowsRaw, actor._id);

  const rows = hydrated.map((c) => ({
    contactNumber: c.contactNumber || '',
    creationDate: c.creationDate ? new Date(c.creationDate).toISOString().slice(0, 10) : '',
    sourceDetails: (c.sourceDetails || []).join(', '),
    enteredBy: c.enteredByUser?.name || '',
    companyName: c.companyName || '',
    contactPerson: c.contactPerson || '',
    designation: c.designation || '',
    mobileNumbers:
      Array.isArray(c.mobileNumbers) && c.mobileNumbers.length > 0
        ? c.mobileNumbers.map((m) => `${m.countryCode} ${m.number}`).join(' | ')
        : c.mobileNumber || '',
    email: c.email || '',
    additionalContacts: (c.additionalContacts || [])
      .map(
        (p) =>
          `${p.name}${p.designation ? ` (${p.designation})` : ''}: ${(p.mobileNumbers || [])
            .map((m) => `${m.countryCode} ${m.number}`)
            .join('/')}`
      )
      .join(' ; '),
    website: c.website || '',
    address: c.address || '',
    factoryAddress: c.sameAsCompanyAddress ? c.address || '' : c.factoryAddress || '',
    city: c.city || '',
    state: c.state || '',
    country: c.country || 'India',
    industryType: c.industryType || '',
    gstNumber: c.gstNumber || '',
    status: c.status || 'NEW',
    notes: c.notes || ''
  }));

  return convertToCsv(rows, [
    { header: 'Customer No.', key: 'contactNumber' },
    { header: 'Creation Date', key: 'creationDate' },
    { header: 'Source of Contact Details', key: 'sourceDetails' },
    { header: 'Details Enter By', key: 'enteredBy' },
    { header: 'Company Name', key: 'companyName' },
    { header: 'Contact Person', key: 'contactPerson' },
    { header: 'Designation', key: 'designation' },
    { header: 'Mobile No. with Country Code', key: 'mobileNumbers' },
    { header: 'Email', key: 'email' },
    { header: 'Additional Contact Persons', key: 'additionalContacts' },
    { header: 'Website', key: 'website' },
    { header: 'Company Address', key: 'address' },
    { header: 'Factory Address', key: 'factoryAddress' },
    { header: 'City', key: 'city' },
    { header: 'State', key: 'state' },
    { header: 'Country', key: 'country' },
    { header: 'Industry Type', key: 'industryType' },
    { header: 'GST No.', key: 'gstNumber' },
    { header: 'Status', key: 'status' },
    { header: 'Note', key: 'notes' }
  ]);
};

export const listContactOptions = async (tenantModels) => {
  const { MasterOption } = tenantModels;
  await ensureSourcesSynced(MasterOption);
  const existing = await MasterOption.find({
    category: { $in: ['CONTACT_SOURCE', 'INDUSTRY_TYPE'] },
    isActive: true
  })
    .sort({ label: 1 })
    .lean();

  const existingSet = new Set(existing.map((opt) => `${opt.category}::${opt.label.toLowerCase()}`));
  const missingDocs = [];
  for (const [category, labels] of Object.entries(DEFAULT_MASTER_OPTIONS)) {
    for (const label of labels) {
      if (!existingSet.has(`${category}::${label.toLowerCase()}`)) {
        missingDocs.push({ category, label, value: label, isActive: true });
      }
    }
  }

  if (missingDocs.length > 0) {
    await MasterOption.insertMany(missingDocs, { ordered: false }).catch(() => {});
  }

  const all = await MasterOption.find({
    category: { $in: ['CONTACT_SOURCE', 'INDUSTRY_TYPE'] },
    isActive: true
  })
    .sort({ label: 1 })
    .lean();

  return {
    sources: all.filter((o) => o.category === 'CONTACT_SOURCE').map((o) => o.label),
    industries: all.filter((o) => o.category === 'INDUSTRY_TYPE').map((o) => o.label)
  };
};

export const createContactOption = async (tenantModels, { category, label }, actor) => {
  const { MasterOption } = tenantModels;
  const cleanLabel = String(label || '').trim();
  if (!cleanLabel) {
    throw new ApiError(400, 'Option label is required');
  }

  const existing = await MasterOption.findOne({
    category,
    label: { $regex: `^${cleanLabel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' }
  }).lean();

  if (existing) {
    if (category === 'CONTACT_SOURCE') {
      await mirrorUnifiedSourceChange(MasterOption, {
        category,
        op: 'create',
        newLabel: existing.label,
        actorId: actor._id
      });
    }
    return existing;
  }

  const created = await MasterOption.create({
    category,
    label: cleanLabel,
    value: cleanLabel,
    createdBy: actor._id
  });

  if (category === 'CONTACT_SOURCE') {
    await mirrorUnifiedSourceChange(MasterOption, {
      category,
      op: 'create',
      newLabel: cleanLabel,
      actorId: actor._id
    });
  }

  return created;
};

const escapeRegex = (val = '') => String(val).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const buildExactNameRegex = (value = '') => {
  const parts = String(value || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return null;
  return new RegExp(`^${parts.map(escapeRegex).join('\\s+')}$`, 'i');
};

const formatExistingContactSummary = (match) => {
  if (!match) return '';
  const ref = match.contactNumber ? ` (#${match.contactNumber})` : '';
  const person = match.contactPerson ? `, ${match.contactPerson}` : '';
  const mobile = match.mobileNumber ? ` · ${match.mobileNumber}` : '';
  return `"${match.companyName}"${ref}${person}${mobile}`;
};

const formatPhoneDuplicateMessage = (match) => {
  const ref = match.contactNumber ? ` (#${match.contactNumber})` : '';
  const personPart = match.contactPerson ? `${match.contactPerson} · ` : '';
  return `Already saved under "${match.companyName}"${ref} (${personPart}${match.mobileNumber}). Change this mobile number to save.`;
};

const formatSoftNameWarningMessage = (fieldLabel, value, matches = []) => {
  const first = matches[0];
  const summary = formatExistingContactSummary(first);
  const moreSuffix = matches.length > 1 ? ` +${matches.length - 1} more` : '';
  return `${fieldLabel} "${value}" already exists (${summary}${moreSuffix}). You can change it (e.g. "${value} 2") or proceed to save.`;
};

export const checkPhoneDuplicate = async (tenantModels, payload = {}) => {
  const { Contact } = tenantModels;
  const parsed = normalizePhoneEntry(payload.countryCode || '+91', payload.number || '');
  if (parsed.keys.length === 0) {
    return { duplicate: false };
  }

  const query = {
    status: { $ne: 'ARCHIVED' },
    normalizedPhones: { $in: parsed.keys }
  };
  if (payload.excludeContactId) {
    query._id = { $ne: payload.excludeContactId };
  }

  const match = await Contact.findOne(query)
    .select('contactNumber companyName contactPerson mobileNumber')
    .lean();

  return match
    ? {
        duplicate: true,
        hardBlock: true,
        existingContact: match,
        message: formatPhoneDuplicateMessage(match)
      }
    : { duplicate: false, hardBlock: false };
};

export const checkContactDuplicates = async (tenantModels, payload = {}) => {
  const { Contact } = tenantModels;
  const baseQuery = { status: { $ne: 'ARCHIVED' } };
  if (payload.excludeContactId) {
    baseQuery._id = { $ne: payload.excludeContactId };
  }

  const phoneInputs = Array.isArray(payload.phones)
    ? payload.phones
    : payload.number
      ? [{ countryCode: payload.countryCode || '+91', number: payload.number }]
      : [];

  const phoneKeys = Array.from(
    new Set(
      phoneInputs.flatMap((entry) =>
        normalizePhoneEntry(entry?.countryCode || '+91', entry?.number || '').keys
      )
    )
  );

  const cleanCompanyName = String(payload.companyName || '').trim().replace(/\s+/g, ' ');
  const cleanContactPerson = String(payload.contactPerson || '').trim().replace(/\s+/g, ' ');
  const companyRegex = cleanCompanyName.length >= 2 ? buildExactNameRegex(cleanCompanyName) : null;
  const personRegex = cleanContactPerson.length >= 2 ? buildExactNameRegex(cleanContactPerson) : null;

  const selectFields = 'contactNumber companyName contactPerson mobileNumber';

  const [phoneMatch, companyMatches, contactPersonMatches] = await Promise.all([
    phoneKeys.length > 0
      ? Contact.findOne({ ...baseQuery, normalizedPhones: { $in: phoneKeys } })
          .select(selectFields)
          .lean()
      : Promise.resolve(null),
    companyRegex
      ? Contact.find({ ...baseQuery, companyName: companyRegex })
          .select(selectFields)
          .limit(5)
          .lean()
      : Promise.resolve([]),
    personRegex
      ? Contact.find({ ...baseQuery, contactPerson: personRegex })
          .select(selectFields)
          .limit(5)
          .lean()
      : Promise.resolve([])
  ]);

  return {
    phoneDuplicate: Boolean(phoneMatch),
    phoneHardBlock: Boolean(phoneMatch),
    phoneExisting: phoneMatch || null,
    phoneMessage: phoneMatch ? formatPhoneDuplicateMessage(phoneMatch) : '',
    companyNameDuplicate: companyMatches.length > 0,
    companyNameSoftWarning: companyMatches.length > 0,
    companyMatches,
    companyNameMessage:
      companyMatches.length > 0
        ? formatSoftNameWarningMessage('Company name', cleanCompanyName, companyMatches)
        : '',
    contactPersonDuplicate: contactPersonMatches.length > 0,
    contactPersonSoftWarning: contactPersonMatches.length > 0,
    contactPersonMatches,
    contactPersonMessage:
      contactPersonMatches.length > 0
        ? formatSoftNameWarningMessage('Contact person', cleanContactPerson, contactPersonMatches)
        : ''
  };
};

export const getContactById = async (tenantModels, contactId, actor) => {
  const { Contact } = tenantModels;
  const contact = await Contact.findById(contactId)
    .populate('labelIds', 'name color description')
    .populate('convertedLeadId', 'leadNumber status customerOrCompanyName')
    .lean();

  if (!contact) {
    throw new ApiError(404, 'Contact not found');
  }

  if (
    actor.role === ROLES.SALES_EMPLOYEE &&
    !hasAssigneeAccess(contact, actor._id) &&
    String(contact.createdBy || '') !== String(actor._id) &&
    String(contact.enteredBy || '') !== String(actor._id)
  ) {
    throw new ApiError(403, 'Access denied to this contact');
  }

  const [hydrated] = await hydrateContactsWithUsers([contact], actor._id);
  return hydrated;
};

export const createPhoneSyncLink = async (tenantModels, payload, actor, activeCompany) => {
  const contacts = await resolvePhoneSyncContacts(tenantModels, payload, actor);
  const contactIds = contacts.map((c) => String(c._id));

  const token = jwt.sign(
    {
      purpose: 'contact_vcf_sync',
      dbName: activeCompany.dataDbName || activeCompany.dbName,
      codePrefix: activeCompany.codePrefix || 'CRM',
      userId: String(actor._id),
      contactIds
    },
    env.jwtAccessSecret,
    { expiresIn: '15m' }
  );

  return {
    token,
    downloadPath: `/api/v1/contacts/phone-sync/${token}.vcf`,
    count: contacts.length,
    expiresInSeconds: 900,
    previewContacts: contacts.slice(0, 6)
  };
};

export const downloadPhoneSyncVcfDirect = async (tenantModels, payload, actor, activeCompany) => {
  const { Contact } = tenantModels;
  const contacts = await resolvePhoneSyncContacts(tenantModels, payload, actor);
  const ids = contacts.map((c) => c._id);

  await Contact.updateMany(
    { _id: { $in: ids } },
    { $addToSet: { phoneSyncedBy: actor._id }, $set: { lastPhoneSyncedAt: new Date() } }
  );

  const prefix = String(activeCompany.codePrefix || 'CRM').replace(/[^a-zA-Z0-9_-]/g, '');
  return {
    vcfContent: buildVCardString(contacts),
    filename: `${prefix}-contacts-${contacts.length}.vcf`,
    count: contacts.length
  };
};

export const downloadPhoneSyncVcfByToken = async (tokenFile = '') => {
  const token = String(tokenFile).replace(/\.vcf$/i, '').trim();
  if (!token) {
    throw new ApiError(400, 'Missing phone sync token');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtAccessSecret);
  } catch {
    throw new ApiError(401, 'Phone sync QR link expired or invalid. Generate a fresh QR from CRM.');
  }

  if (decoded?.purpose !== 'contact_vcf_sync' || !decoded.dbName || !Array.isArray(decoded.contactIds)) {
    throw new ApiError(401, 'Invalid phone sync token payload');
  }

  const { Contact } = getTenantModels(decoded.dbName);
  const contacts = await Contact.find({ _id: { $in: decoded.contactIds } })
    .select('_id companyName contactPerson designation mobileNumber mobileNumbers additionalContacts email website')
    .lean();

  if (contacts.length === 0) {
    throw new ApiError(404, 'No contacts available for this sync link');
  }

  await Contact.updateMany(
    { _id: { $in: contacts.map((c) => c._id) } },
    { $addToSet: { phoneSyncedBy: decoded.userId }, $set: { lastPhoneSyncedAt: new Date() } }
  );

  const prefix = String(decoded.codePrefix || 'CRM').replace(/[^a-zA-Z0-9_-]/g, '');
  return {
    vcfContent: buildVCardString(contacts),
    filename: `${prefix}-contacts-${contacts.length}.vcf`,
    count: contacts.length
  };
};

export const createContact = async (tenantModels, payload, actor, activeCompany) => {
  const { Contact, Counter } = tenantModels;
  const prepared = prepareContactData(payload);

  await assertNoDuplicatePhones(Contact, prepared.normalizedPhones, null);

  let assignedTo = prepared.assignedTo || null;
  let assignedToIds = [];
  let assignmentMode = ASSIGNMENT_MODES.MANUAL;

  if (Array.isArray(prepared.assignedToIds) && prepared.assignedToIds.length > 0) {
    const cleanIds = normalizeAssigneeIds(assignedTo, prepared.assignedToIds);
    await verifyCompanyEmployees(cleanIds, activeCompany._id);
    assignedTo = cleanIds[0];
    assignedToIds = cleanIds;
  } else if (assignedTo) {
    await verifyCompanyEmployee(assignedTo, activeCompany._id);
    assignedToIds = [String(assignedTo)];
  } else {
    const geoMatch = await resolveAutoAssignedEmployeeDetails(
      tenantModels,
      { state: prepared.state, city: prepared.city },
      activeCompany._id
    );
    if (geoMatch) {
      assignedTo = geoMatch.assignedTo;
      assignedToIds = (geoMatch.assignedToIds || []).map(String);
      assignmentMode = ASSIGNMENT_MODES.AUTO;
    } else if (actor.role === ROLES.SALES_EMPLOYEE) {
      assignedTo = actor._id;
      assignedToIds = [String(actor._id)];
    }
  }

  let enteredBy = actor._id;
  if (actor.role !== ROLES.SALES_EMPLOYEE && prepared.enteredBy) {
    await verifyCompanyEmployee(prepared.enteredBy, activeCompany._id);
    enteredBy = prepared.enteredBy;
  }

  const contactNumber = await getNextContactNumber(Counter, Contact);

  const contact = await Contact.create({
    ...prepared,
    contactNumber,
    creationDate: new Date(),
    enteredBy,
    assignedTo,
    assignedToIds,
    assignmentMode,
    status: prepared.status || 'NEW',
    convertedLeadId: null,
    convertedAt: null,
    createdBy: actor._id
  });

  return getContactById(tenantModels, contact._id, { ...actor, role: ROLES.SUPER_ADMIN });
};

export const updateContact = async (tenantModels, contactId, payload, actor, activeCompany) => {
  const { Contact } = tenantModels;
  const existing = await Contact.findById(contactId);
  if (!existing) {
    throw new ApiError(404, 'Contact not found');
  }

  if (
    actor.role === ROLES.SALES_EMPLOYEE &&
    !hasAssigneeAccess(existing, actor._id) &&
    String(existing.createdBy || '') !== String(actor._id) &&
    String(existing.enteredBy || '') !== String(actor._id)
  ) {
    throw new ApiError(403, 'Access denied to update this contact');
  }

  const prepared = prepareContactData(payload, existing);
  if (prepared.normalizedPhones && prepared.normalizedPhones.length > 0) {
    await assertNoDuplicatePhones(Contact, prepared.normalizedPhones, contactId);
  }

  const hasAssignedToIdsInput = Array.isArray(prepared.assignedToIds);
  const existingIdsStr = normalizeAssigneeIds(existing.assignedTo, existing.assignedToIds).join(',');
  const nextExplicitIds = hasAssignedToIdsInput
    ? normalizeAssigneeIds(prepared.assignedTo, prepared.assignedToIds)
    : prepared.assignedTo
      ? [String(prepared.assignedTo)]
      : null;

  const isAssigneeChanging =
    (prepared.assignedTo !== undefined &&
      String(prepared.assignedTo || '') !== String(existing.assignedTo || '')) ||
    (nextExplicitIds !== null && nextExplicitIds.join(',') !== existingIdsStr);

  if (isAssigneeChanging) {
    if (!hasModulePermission(actor, MODULES.CONTACTS, ACTIONS.ASSIGN)) {
      throw new ApiError(403, 'Permission denied: requires assign access on contacts');
    }
    if (nextExplicitIds && nextExplicitIds.length > 0) {
      await verifyCompanyEmployees(nextExplicitIds, activeCompany._id);
      prepared.assignedTo = nextExplicitIds[0];
      prepared.assignedToIds = nextExplicitIds;
      prepared.assignmentMode = ASSIGNMENT_MODES.MANUAL;
    } else if (prepared.assignedTo === null || prepared.assignedTo === '') {
      prepared.assignedTo = null;
      prepared.assignedToIds = [];
    }
  }

  const nextAssignedTo =
    prepared.assignedTo !== undefined ? prepared.assignedTo || null : existing.assignedTo;
  const nextState = prepared.state !== undefined ? prepared.state : existing.state;
  const nextCity = prepared.city !== undefined ? prepared.city : existing.city;

  if (!nextAssignedTo && nextState) {
    const geoMatch = await resolveAutoAssignedEmployeeDetails(
      tenantModels,
      { state: nextState, city: nextCity },
      activeCompany._id
    );
    if (geoMatch) {
      prepared.assignedTo = geoMatch.assignedTo;
      prepared.assignedToIds = (geoMatch.assignedToIds || []).map(String);
      prepared.assignmentMode = ASSIGNMENT_MODES.AUTO;
    }
  }

  if (prepared.enteredBy && actor.role === ROLES.SALES_EMPLOYEE) {
    delete prepared.enteredBy;
  } else if (prepared.enteredBy) {
    await verifyCompanyEmployee(prepared.enteredBy, activeCompany._id);
  }

  Object.assign(existing, prepared);
  await existing.save();

  return getContactById(tenantModels, existing._id, actor);
};

export const deleteContact = async (tenantModels, contactId) => {
  const { Contact, Lead } = tenantModels;
  const contact = await Contact.findByIdAndDelete(contactId);
  if (!contact) {
    throw new ApiError(404, 'Contact not found');
  }

  if (contact.convertedLeadId) {
    await Lead.updateOne({ _id: contact.convertedLeadId }, { $set: { contactId: null } });
  }

  return contact;
};
