import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  Barcode,
  Box,
  Check,
  ChevronDown,
  ChevronRight,
  Eye,
  Image,
  IndianRupee,
  Landmark,
  Maximize2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Target,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import CompanyScopePrompt from '../../components/common/CompanyScopePrompt.jsx';
import GlassSelect from '../../components/common/GlassSelect.jsx';
import Loader from '../../components/common/Loader.jsx';
import FormField from '../../components/forms/FormField.jsx';
import FormInput from '../../components/forms/FormInput.jsx';
import FormSelect from '../../components/forms/FormSelect.jsx';
import FormTextarea from '../../components/forms/FormTextarea.jsx';
import QuotationDocumentPreview from '../../components/quotations/QuotationDocumentPreview.jsx';
import CommercialTermsEditor from '../../components/quotations/CommercialTermsEditor.jsx';
import {
  DEFAULT_DIAMETER,
  buildDiameterHeading,
  getMainHeadingOptions,
  stripDiameterPrefix
} from '../../config/quotationComponents.js';
import TechnicalSpecsBuilder, {
  cloneSubSections,
  normalizeSubSections
} from '../../components/quotations/TechnicalSpecsBuilder.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import {
  DEFAULT_COMMERCIAL_TERMS,
  DEFAULT_DELIVERY_TIME,
  DEFAULT_PAYMENT_TERMS,
  GST_RATES,
  INDIAN_STATES,
  PRODUCT_UNITS
} from '../../config/constants.js';
import { MODULES } from '../../config/permissions.js';
import { ROUTES } from '../../config/routes.js';
import vishwakarmaLogo from '../../assets/images/vishwakarma-logo.png';
import { useAuth } from '../../hooks/useAuth.js';
import { usePageScope } from '../../hooks/usePageScope.js';
import { usePermission } from '../../hooks/usePermission.js';
import { useToast } from '../../hooks/useToast.js';
import { companyService } from '../../services/companyService.js';
import { leadService } from '../../services/leadService.js';
import { masterOptionService } from '../../services/masterOptionService.js';
import { productService } from '../../services/productService.js';
import { quotationService } from '../../services/quotationService.js';
import { formatINR, resolveAssetUrl } from '../../utils/formatters.js';
import { calculateQuotationPreviewTotals } from '../../utils/gstCalculator.js';
import './QuotationFormPage.css';

function toDateInput(val) {
  const d = val ? new Date(val) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function addDaysToInput(baseDateStr, days = 30) {
  const d = baseDateStr ? new Date(baseDateStr) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function parseValidityDays(labelStr = '30 Days') {
  const match = String(labelStr || '').match(/\d+/);
  const parsed = match ? Number(match[0]) : 30;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 30;
}

const VALIDITY_DAY_OPTIONS = [
  { value: '7 Days', label: '7 Days' },
  { value: '15 Days', label: '15 Days' },
  { value: '30 Days', label: '30 Days' },
  { value: '45 Days', label: '45 Days' },
  { value: '60 Days', label: '60 Days' },
  { value: '90 Days', label: '90 Days' }
];

const snapshotFromLead = (lead) => {
  const linkedContact =
    lead?.contactId && typeof lead.contactId === 'object' ? lead.contactId : null;
  return {
    customerName: lead?.customerOrCompanyName || linkedContact?.companyName || '',
    contactPerson: lead?.contactPerson || linkedContact?.contactPerson || '',
    mobileNumber: lead?.mobileNumber || '',
    email: lead?.email || '',
    address: lead?.address || linkedContact?.address || '',
    city: lead?.city || linkedContact?.city || '',
    state: lead?.state || linkedContact?.state || '',
    gstNumber: lead?.gstNumber || linkedContact?.gstNumber || ''
  };
};

const DEFAULT_CLOSING_NOTE =
  'We hope and trust that our offer is in line with your requirement and we now look forward to the pleasure of receiving your valuable order.\nThanking you and assuring you of our best product quality and services at all times.';

const buildBankDetailsSnapshot = (sourceBank = {}, fallbackCompanyName = '') => ({
  accountName: sourceBank?.accountName || fallbackCompanyName || '',
  accountType: sourceBank?.accountType || 'Current Account',
  bankName: sourceBank?.bankName || '',
  branch: sourceBank?.branch || '',
  accountNumber: sourceBank?.accountNumber || '',
  ifscCode: sourceBank?.ifscCode || '',
  swiftCode: sourceBank?.swiftCode || '',
  branchAddress: sourceBank?.branchAddress || ''
});

const parseBankTemplateValue = (rawValue, fallbackCompanyName = '') => {
  if (!rawValue) return buildBankDetailsSnapshot({}, fallbackCompanyName);
  try {
    const parsed = typeof rawValue === 'string' ? JSON.parse(rawValue) : rawValue;
    return buildBankDetailsSnapshot(parsed, fallbackCompanyName);
  } catch {
    return buildBankDetailsSnapshot({}, fallbackCompanyName);
  }
};

const createEmptyLine = () => ({
  productId: null,
  diameter: DEFAULT_DIAMETER,
  headingType: '',
  productName: '',
  sku: '',
  hsnCode: '',
  description: '',
  subSections: [],
  quantity: 1,
  unit: 'SET',
  unitPrice: '',
  discountPercent: 0,
  gstRate: 18,
  saveToCatalog: true
});

export default function QuotationFormPage() {
  const { params, searchParams, navigate, notifySaved, activeCompany, isAllCompaniesMode } =
    usePageScope();
  const { id } = params;
  const reviseFromId = searchParams.get('reviseFrom') || '';
  const reviseModeParam = searchParams.get('mode') === 'bal' ? 'BALANCE_PI' : 'REQUOTE';
  const initialLeadId = searchParams.get('leadId') || '';
  const isEditMode = Boolean(id);
  const isRevisionMode = !isEditMode && Boolean(reviseFromId);
  const sourceQuoteId = isEditMode ? id : reviseFromId;
  const { user: actor } = useAuth();
  const { can } = usePermission();
  const toast = useToast();
  const canEditCompany = can(MODULES.COMPANIES, 'edit');

  const [leads, setLeads] = useState([]);
  const [products, setProducts] = useState([]);
  const [specPresets, setSpecPresets] = useState([]);
  const [paymentTermsOptions, setPaymentTermsOptions] = useState([]);
  const [savingPaymentTerm, setSavingPaymentTerm] = useState(false);
  const [commercialTermsTemplates, setCommercialTermsTemplates] = useState([]);
  const [closingTemplates, setClosingTemplates] = useState([]);
  const [bankTemplates, setBankTemplates] = useState([]);
  const [newCommTitle, setNewCommTitle] = useState('');
  const [savingCommTpl, setSavingCommTpl] = useState(false);
  const [revisionBanner, setRevisionBanner] = useState(null);
  const [revisionType, setRevisionType] = useState(() =>
    isRevisionMode ? reviseModeParam : 'STANDARD'
  );
  const [showDiscount, setShowDiscount] = useState(false);

  const [customRefNo, setCustomRefNo] = useState('');
  const [quotationNumber, setQuotationNumber] = useState('');
  const [quotationDate, setQuotationDate] = useState(() => toDateInput());
  const [validForLabel, setValidForLabel] = useState('30 Days');
  const [validUntil, setValidUntil] = useState(() => addDaysToInput(toDateInput(), 30));

  const [customerId, setCustomerId] = useState('');
  const [leadId, setLeadId] = useState('');
  const [customerSnapshot, setCustomerSnapshot] = useState({
    customerName: '',
    contactPerson: '',
    mobileNumber: '',
    email: '',
    address: '',
    city: '',
    state: '',
    gstNumber: ''
  });

  const [items, setItems] = useState([createEmptyLine()]);
  const [packingPercent, setPackingPercent] = useState('0');
  const [receivedAmount, setReceivedAmount] = useState('0');
  const [paymentTerms, setPaymentTerms] = useState(DEFAULT_PAYMENT_TERMS);
  const [deliveryTime, setDeliveryTime] = useState(DEFAULT_DELIVERY_TIME);
  const [termsAndConditions, setTermsAndConditions] = useState(DEFAULT_COMMERCIAL_TERMS);
  const [closingNote, setClosingNote] = useState(DEFAULT_CLOSING_NOTE);
  const [signatoryName, setSignatoryName] = useState(actor?.name || '');
  const [signatoryPhone, setSignatoryPhone] = useState('');
  const [signatoryEmail, setSignatoryEmail] = useState('');
  const [bankDetails, setBankDetails] = useState(() => buildBankDetailsSnapshot());
  const [notes, setNotes] = useState('');
  const [logoDisplay, setLogoDisplay] = useState('logo');
  const [customLogoPath, setCustomLogoPath] = useState('');
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const [zoom, setZoom] = useState(0.72);
  const [showPage2, setShowPage2] = useState(true);
  const [activeStep, setActiveStep] = useState(1);
  const [showPreviewDrawer, setShowPreviewDrawer] = useState(false);
  const [editBuyerDetails, setEditBuyerDetails] = useState(false);
  const [showAdvancedMaster, setShowAdvancedMaster] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingMode, setSavingMode] = useState(null);

  useEffect(() => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setLoading(false);
      return;
    }

    let active = true;
    const loadAll = async () => {
      setLoading(true);
      try {
        const [leadData, prodData, specPresetsList, paymentTermsList, masterOptData, quoteData] =
          await Promise.all([
            leadService.listLeads({ page: 1, limit: 200 }).catch(() => ({ items: [] })),
            productService.listProducts({ page: 1, limit: 150, isActive: 'true' }).catch(() => ({ items: [] })),
            productService.listSpecPresets().catch(() => []),
            productService.listPaymentTerms().catch(() => []),
            masterOptionService.listOptions().catch(() => ({ items: [], grouped: {} })),
            sourceQuoteId ? quotationService.getQuotation(sourceQuoteId) : Promise.resolve(null)
          ]);

        if (!active) return;
        setLeads(leadData.items || []);
        setProducts(prodData.items || []);
        setSpecPresets(Array.isArray(specPresetsList) ? specPresetsList : []);
        setPaymentTermsOptions(Array.isArray(paymentTermsList) ? paymentTermsList : []);
        const groupedOpts = masterOptData?.grouped || {};
        setCommercialTermsTemplates(
          Array.isArray(groupedOpts.COMMERCIAL_TERM) ? groupedOpts.COMMERCIAL_TERM : []
        );
        setClosingTemplates(
          Array.isArray(groupedOpts.CLOSING_NOTE) ? groupedOpts.CLOSING_NOTE : []
        );
        setBankTemplates(
          Array.isArray(groupedOpts.BANK_DETAIL) ? groupedOpts.BANK_DETAIL : []
        );

        if (quoteData) {
          const loadedValidity = quoteData.validForLabel || '30 Days';
          if (isRevisionMode) {
            const isBalMode = reviseModeParam === 'BALANCE_PI';
            const existingMaxRev = Math.max(
              Number(quoteData.revisionNumber || 0),
              ...(quoteData.revisions || []).map((r) => Number(r.revisionNumber || 0))
            );
            const nextRev = existingMaxRev + 1;
            const baseNum = String(quoteData.quotationNumber || '').replace(
              /(?:-RE\d+|\/BAL(?:-\d+)?)$/i,
              ''
            );
            const existingBalCount = (quoteData.revisions || []).filter(
              (r) => r.revisionType === 'BALANCE_PI'
            ).length;
            const balSuffix = existingBalCount === 0 ? '/BAL' : `/BAL-${existingBalCount + 1}`;
            const nextQuoteNum = baseNum
              ? isBalMode
                ? `${baseNum}${balSuffix}`
                : `${baseNum}-RE${nextRev}`
              : '';
            const nextCustomRef = quoteData.customRefNo
              ? `${String(quoteData.customRefNo).replace(/(?:[/-]RE-?\d+|\/BAL(?:-\d+)?)$/i, '')}${
                  isBalMode ? balSuffix : `/RE-${nextRev}`
                }`
              : '';

            setQuotationNumber(nextQuoteNum);
            setCustomRefNo(nextCustomRef);
            setRevisionType(reviseModeParam);
            setRevisionBanner({
              isBalancePi: isBalMode,
              sourceLabel: quoteData.customRefNo || quoteData.quotationNumber,
              nextRev,
              nextQuoteNum
            });
            const today = toDateInput();
            setQuotationDate(today);
            setValidUntil(addDaysToInput(today, parseValidityDays(loadedValidity)));
          } else {
            setRevisionBanner(null);
            setRevisionType(quoteData.revisionType || 'STANDARD');
            setQuotationNumber(quoteData.quotationNumber || '');
            setCustomRefNo(quoteData.customRefNo || '');
            const qDate = toDateInput(quoteData.quotationDate || quoteData.createdAt);
            setQuotationDate(qDate);
            setValidUntil(
              quoteData.validUntil
                ? toDateInput(quoteData.validUntil)
                : addDaysToInput(qDate, parseValidityDays(loadedValidity))
            );
          }
          setValidForLabel(loadedValidity);
          setCustomerId(quoteData.customerId ? String(quoteData.customerId) : '');
          setLeadId(quoteData.leadId ? String(quoteData.leadId) : '');
          setShowDiscount(
            Boolean(
              quoteData.showDiscount ||
                (Array.isArray(quoteData.items) &&
                  quoteData.items.some((it) => Number(it.discountPercent || 0) > 0))
            )
          );
          setCustomerSnapshot({
            customerName: quoteData.customerSnapshot?.customerName || '',
            contactPerson: quoteData.customerSnapshot?.contactPerson || '',
            mobileNumber: quoteData.customerSnapshot?.mobileNumber || '',
            email: quoteData.customerSnapshot?.email || '',
            address: quoteData.customerSnapshot?.address || '',
            city: quoteData.customerSnapshot?.city || '',
            state: quoteData.customerSnapshot?.state || '',
            gstNumber: quoteData.customerSnapshot?.gstNumber || ''
          });
          setItems(
            Array.isArray(quoteData.items) && quoteData.items.length > 0
              ? quoteData.items.map((it) => ({
                  productId: it.productId || null,
                  productName: it.productName || '',
                  sku: it.sku || '',
                  hsnCode: it.hsnCode || '',
                  description: it.description || '',
                  subSections: cloneSubSections(it.subSections),
                  quantity: it.quantity ?? 1,
                  unit: it.unit || 'SET',
                  unitPrice: it.unitPrice ?? 0,
                  discountPercent: it.discountPercent ?? 0,
                  gstRate: it.gstRate ?? 18,
                  saveToCatalog: !it.productId
                }))
              : [createEmptyLine()]
          );
          setPackingPercent(String(quoteData.packingPercent ?? 0));
          setReceivedAmount(
            isRevisionMode && reviseModeParam !== 'BALANCE_PI'
              ? '0'
              : String(quoteData.receivedAmount ?? 0)
          );
          setPaymentTerms(quoteData.paymentTerms || DEFAULT_PAYMENT_TERMS);
          setDeliveryTime(quoteData.deliveryTime || activeCompany?.defaultDeliveryTime || DEFAULT_DELIVERY_TIME);
          setTermsAndConditions(
            quoteData.termsAndConditions ||
              activeCompany.termsAndConditions ||
              DEFAULT_COMMERCIAL_TERMS
          );
          setClosingNote(
            quoteData.closingNote && String(quoteData.closingNote).trim()
              ? quoteData.closingNote
              : DEFAULT_CLOSING_NOTE
          );
          setSignatoryName(quoteData.signatoryName || actor?.name || '');
          setSignatoryPhone(quoteData.signatoryPhone || activeCompany?.phone || '');
          setSignatoryEmail(quoteData.signatoryEmail || activeCompany?.email || '');
          setBankDetails(
            buildBankDetailsSnapshot(
              quoteData.companySnapshot?.bankDetails || activeCompany?.bankDetails,
              activeCompany?.name
            )
          );
          setNotes(quoteData.notes || '');
          setLogoDisplay('logo');
          setCustomLogoPath(quoteData.companySnapshot?.logoPath || activeCompany?.logoPath || '');
        } else {
          setRevisionBanner(null);
          setRevisionType('STANDARD');
          setShowDiscount(false);
          setCustomLogoPath(activeCompany?.logoPath || '');
          setDeliveryTime(activeCompany?.defaultDeliveryTime || DEFAULT_DELIVERY_TIME);
          setClosingNote(DEFAULT_CLOSING_NOTE);
          setSignatoryPhone(activeCompany?.phone || '');
          setSignatoryEmail(activeCompany?.email || '');
          setBankDetails(
            buildBankDetailsSnapshot(activeCompany?.bankDetails, activeCompany?.name)
          );
          if (activeCompany?.termsAndConditions && activeCompany.termsAndConditions.length > 140) {
            setTermsAndConditions(activeCompany.termsAndConditions);
          }

          if (initialLeadId) {
            const matchedLead = (leadData.items || []).find(
              (l) => String(l._id) === String(initialLeadId)
            );
            if (matchedLead) {
              setLeadId(String(matchedLead._id));
              setCustomerId('');
              setCustomerSnapshot(snapshotFromLead(matchedLead));
            }
          }
        }
      } catch (err) {
        if (!active) return;
        toast.error(err.message || 'Unable to load quotation builder data.');
        if (sourceQuoteId) navigate(ROUTES.QUOTATIONS, { replace: true });
      } finally {
        if (active) setLoading(false);
      }
    };

    loadAll();
    return () => {
      active = false;
    };
  }, [
    isAllCompaniesMode,
    activeCompany?._id,
    activeCompany?.termsAndConditions,
    sourceQuoteId,
    initialLeadId,
    isRevisionMode,
    reviseModeParam,
    actor?.name,
    navigate,
    toast
  ]);

  const emptySnapshot = {
    customerName: '',
    contactPerson: '',
    mobileNumber: '',
    email: '',
    address: '',
    city: '',
    state: '',
    gstNumber: ''
  };

  const handleQuotationDateChange = (nextDate) => {
    setQuotationDate(nextDate);
    setValidUntil(addDaysToInput(nextDate, parseValidityDays(validForLabel)));
  };

  const handleValidForChange = (nextLabel) => {
    setValidForLabel(nextLabel);
    setValidUntil(addDaysToInput(quotationDate, parseValidityDays(nextLabel)));
  };

  const handleSelectLead = (nextLeadId) => {
    setLeadId(nextLeadId);
    if (!nextLeadId) {
      setCustomerSnapshot(emptySnapshot);
      return;
    }
    setCustomerId('');
    const found = leads.find((l) => String(l._id) === String(nextLeadId));
    if (found) {
      setCustomerSnapshot(snapshotFromLead(found));
    }
  };

  const handleSnapshotChange = (field) => (event) => {
    const val = event.target.value;
    setCustomerSnapshot((prev) => ({
      ...prev,
      [field]: field === 'gstNumber' ? val.toUpperCase() : val
    }));
  };

  const handleItemChange = (index, field, value) => {
    setItems((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  };

  const handleItemHeadingMetaChange = (index, metaField, nextVal) => {
    setItems((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row;
        const normalizedVal =
          metaField === 'headingType' ? stripDiameterPrefix(nextVal) : nextVal;
        const nextRow = { ...row, [metaField]: normalizedVal };
        if (nextRow.headingType) {
          nextRow.productName = buildDiameterHeading(
            nextRow.diameter || DEFAULT_DIAMETER,
            nextRow.headingType
          );
        }
        return nextRow;
      })
    );
  };

  const handleSelectCatalogProduct = (nextProductId) => {
    if (!nextProductId) return;
    const prod = products.find((p) => String(p._id) === String(nextProductId));
    if (!prod) return;

    const newLine = {
      productId: prod._id,
      productName: prod.name,
      sku: prod.sku || '',
      hsnCode: prod.hsnCode || '',
      description: prod.description || '',
      subSections: cloneSubSections(prod.subSections),
      quantity: 1,
      unit: prod.unit || 'SET',
      unitPrice: Number(prod.basePrice || 0),
      discountPercent: 0,
      gstRate: Number(prod.gstRate ?? 18),
      saveToCatalog: false
    };

    setItems((prev) => {
      const onlyBlankFirst =
        prev.length === 1 &&
        !prev[0].productId &&
        !prev[0].productName.trim() &&
        Number(prev[0].unitPrice || 0) === 0;
      return onlyBlankFirst ? [newLine] : [...prev, newLine];
    });
    toast.success(`${prod.name} added from Product Catalog.`);
  };

  const handleSaveSpecPresetForRow = (row) => async (presetPayload) => {
    try {
      const saved = await productService.createSpecPreset({
        ...presetPayload,
        hsnCode: String(row.hsnCode || '').trim()
      });
      setSpecPresets((prev) => {
        const others = prev.filter((item) => String(item._id) !== String(saved._id));
        return [...others, saved].sort((a, b) => a.title.localeCompare(b.title));
      });
      toast.success(`"${saved.title}" saved to specification presets dropdown!`);
    } catch (err) {
      toast.error(err.message || 'Unable to save technical spec preset.');
    }
  };

  const handleSavePaymentTerm = async () => {
    const cleaned = String(paymentTerms || '').trim();
    if (cleaned.length < 3) {
      toast.error('Please enter at least 3 characters for Payment Terms.');
      return;
    }
    setSavingPaymentTerm(true);
    try {
      await productService.createPaymentTerm(cleaned);
      setPaymentTermsOptions((prev) => {
        if (prev.some((opt) => opt.toLowerCase() === cleaned.toLowerCase())) return prev;
        return [...prev, cleaned];
      });
      setPaymentTerms(cleaned);
      toast.success('Payment term saved to dropdown!');
    } catch (err) {
      toast.error(err.message || 'Unable to save payment term.');
    } finally {
      setSavingPaymentTerm(false);
    }
  };

  const handleSaveCommercialTemplate = async () => {
    const cleanTitle = String(newCommTitle || '').trim();
    const cleanBody = String(termsAndConditions || '').trim();
    if (cleanTitle.length < 2) {
      toast.error('Please enter a Template Name (min 2 characters).');
      return;
    }
    if (cleanBody.length < 10) {
      toast.error('Commercial Terms & Conditions text is too short to save.');
      return;
    }
    setSavingCommTpl(true);
    try {
      const created = await masterOptionService.createOption(
        'COMMERCIAL_TERM',
        cleanTitle,
        cleanBody
      );
      setCommercialTermsTemplates((prev) =>
        [...prev, created].sort((a, b) => a.label.localeCompare(b.label))
      );
      setNewCommTitle('');
      toast.success(`"${created.label}" saved to Commercial T&C Master!`);
    } catch (err) {
      toast.error(err.message || 'Unable to save T&C template.');
    } finally {
      setSavingCommTpl(false);
    }
  };

  const handleAddCustomRow = () => {
    setItems((prev) => [...prev, createEmptyLine()]);
  };

  const handleRemoveRow = (index) => {
    if (items.length <= 1) {
      if (items[0]?.productId || items[0]?.productName.trim()) {
        setItems([createEmptyLine()]);
        return;
      }
      toast.info('Quotation must contain at least one item.');
      return;
    }
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const previewItems = useMemo(
    () =>
      showDiscount
        ? items
        : items.map((it) => ({
            ...it,
            discountPercent: 0
          })),
    [items, showDiscount]
  );

  const previewTotals = useMemo(
    () =>
      calculateQuotationPreviewTotals({
        items: previewItems,
        companyState: activeCompany?.address?.state || '',
        customerState: customerSnapshot.state || '',
        packingPercent: Number(packingPercent || 0),
        receivedAmount: Number(receivedAmount || 0)
      }),
    [previewItems, activeCompany?.address?.state, customerSnapshot.state, packingPercent, receivedAmount]
  );

  const handleLogoUploadInBuilder = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeCompany?._id) return;
    setUploadingLogo(true);
    try {
      const updatedComp = await companyService.uploadLogo(activeCompany._id, file);
      setCustomLogoPath(updatedComp.logoPath || '');
      if (logoDisplay === 'text') setLogoDisplay('logo');
      toast.success('Company logo updated and applied to quotation.');
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to upload logo.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const livePreviewDocument = useMemo(
    () => ({
      quotationNumber: quotationNumber || `${activeCompany?.codePrefix || 'VP'}/PRO/DRAFT`,
      customRefNo: customRefNo.trim(),
      quotationDate,
      validForLabel,
      validUntil,
      revisionType,
      showDiscount,
      companySnapshot: {
        ...(activeCompany || {}),
        logoPath: customLogoPath || activeCompany?.logoPath || '',
        headerImagePath: activeCompany?.headerImagePath || '',
        footerImagePath: activeCompany?.footerImagePath || '',
        bankDetails,
        logoDisplay
      },
      customerSnapshot,
      ...previewTotals,
      paymentTerms,
      deliveryTime,
      termsAndConditions,
      closingNote,
      signatoryName,
      signatoryPhone,
      signatoryEmail
    }),
    [
      quotationNumber,
      activeCompany,
      customLogoPath,
      bankDetails,
      logoDisplay,
      customRefNo,
      quotationDate,
      validForLabel,
      validUntil,
      revisionType,
      showDiscount,
      customerSnapshot,
      previewTotals,
      paymentTerms,
      deliveryTime,
      termsAndConditions,
      closingNote,
      signatoryName,
      signatoryPhone,
      signatoryEmail
    ]
  );

  const handleSave = async (targetStatus) => {
    if (!leadId && !(isEditMode && customerId)) {
      toast.error('Please select a Lead for this quotation.');
      return;
    }

    const validItems = items.filter((it) => it.productName.trim().length > 0);
    if (validItems.length === 0) {
      toast.error('Please enter at least one product or particular.');
      return;
    }

    if (validItems.some((it) => Number(it.quantity) <= 0)) {
      toast.error('All item quantities must be greater than zero.');
      return;
    }

    setSavingMode(targetStatus || 'SAVE');
    try {
      const payload = {
        customerId: leadId ? null : customerId || null,
        leadId: leadId || null,
        customRefNo: customRefNo.trim(),
        quotationDate,
        validForLabel: validForLabel.trim() || '30 Days',
        validUntil: validUntil || null,
        showDiscount,
        customerSnapshot,
        items: validItems.map((it) => ({
          productId: it.productId || null,
          productName: it.productName.trim(),
          sku: String(it.sku || '')
            .trim()
            .toUpperCase()
            .replace(/\s+/g, '-'),
          hsnCode: String(it.hsnCode || '').trim(),
          description: String(it.description || '').trim(),
          subSections: normalizeSubSections(it.subSections),
          quantity: Number(it.quantity),
          unit: it.unit || 'SET',
          unitPrice: Number(it.unitPrice || 0),
          discountPercent: showDiscount ? Number(it.discountPercent || 0) : 0,
          gstRate: Number(it.gstRate ?? 18),
          saveToCatalog: it.productId ? false : it.saveToCatalog !== false
        })),
        packingPercent: Number(packingPercent || 0),
        receivedAmount: Number(receivedAmount || 0),
        paymentTerms: paymentTerms.trim(),
        deliveryTime: deliveryTime.trim(),
        termsAndConditions: termsAndConditions.trim(),
        closingNote: closingNote.trim(),
        signatoryName: signatoryName.trim(),
        signatoryPhone: signatoryPhone.trim(),
        signatoryEmail: signatoryEmail.trim(),
        bankDetails,
        logoDisplay,
        logoPath: customLogoPath || activeCompany?.logoPath || '',
        headerImagePath: activeCompany?.headerImagePath || '',
        footerImagePath: activeCompany?.footerImagePath || '',
        notes: notes.trim()
      };

      if (!isEditMode && reviseFromId) {
        payload.parentQuotationId = reviseFromId;
        payload.revisionType = reviseModeParam;
      }

      if (isEditMode) {
        if (targetStatus) payload.status = targetStatus;
        const updated = await quotationService.updateQuotation(id, payload);
        const addedCount = Array.isArray(updated?.autoAddedProducts)
          ? updated.autoAddedProducts.length
          : 0;
        const refLabel = updated.customRefNo || updated.quotationNumber;
        toast.success(
          addedCount > 0
            ? `Quotation ${refLabel} saved & ${addedCount} new product${addedCount > 1 ? 's' : ''} added to Products Catalog.`
            : `Quotation ${refLabel} saved.`
        );
        notifySaved(updated);
        navigate(`/quotations/${updated._id}`);
      } else {
        payload.status = targetStatus || 'DRAFT';
        const created = await quotationService.createQuotation(payload);
        const addedCount = Array.isArray(created?.autoAddedProducts)
          ? created.autoAddedProducts.length
          : 0;
        const refLabel = created.customRefNo || created.quotationNumber;
        toast.success(
          addedCount > 0
            ? `Quotation ${refLabel} created & ${addedCount} new product${addedCount > 1 ? 's' : ''} added to Products Catalog!`
            : `Quotation ${refLabel} created!`
        );
        notifySaved(created);
        navigate(`/quotations/${created._id}`);
      }
    } catch (err) {
      toast.error(err.message || 'Unable to save quotation.');
    } finally {
      setSavingMode(null);
    }
  };

  const leadOptions = useMemo(
    () =>
      leads.map((l) => ({
        value: l._id,
        label: `${l.customerOrCompanyName} (${l.contactPerson}${l.city ? ` · ${l.city}` : ''})`,
        badge: l.leadNumber
      })),
    [leads]
  );

  const addedCatalogIds = useMemo(
    () =>
      new Set(
        items.map((it) => it.productId).filter(Boolean).map(String)
      ),
    [items]
  );

  const productOptions = useMemo(
    () =>
      products
        .filter((p) => !addedCatalogIds.has(String(p._id)))
        .map((p) => ({
          value: p._id,
          label: `${p.name} — ${formatINR(p.basePrice)}`,
          badge: p.sku
        })),
    [products, addedCatalogIds]
  );

  if (isAllCompaniesMode) {
    return (
      <div className="qbuilder-page">
        <PageHeader
          title={isEditMode ? 'Edit Quotation' : 'Create Quotation Cum Proforma Invoice'}
          subtitle="Select a company first to generate branded GST quotations"
        />
        <CompanyScopePrompt moduleName="Quotations Builder" />
      </div>
    );
  }

  if (loading) {
    return <Loader label="Loading Quotation Cum Proforma Builder..." />;
  }

  return (
    <div className="qbuilder-page">
      <PageHeader
        title={
          isEditMode
            ? `Edit ${customRefNo || quotationNumber}`
            : isRevisionMode && revisionBanner
            ? revisionBanner.isBalancePi
              ? `Balance Proforma Invoice (/BAL)`
              : `Re-Quotation Revision RE-${revisionBanner.nextRev}`
            : 'New Quotation Cum Proforma Invoice'
        }
        subtitle={`Live A4 document preview synced for ${activeCompany?.name || 'your company'}`}
        actions={
          <div className="qbuilder-header-actions">
            <span className="qbuilder-tax-mode-chip">
              {previewTotals.isInterState ? 'Inter-State IGST' : 'Intra-State CGST + SGST'}
            </span>
            <span className="qbuilder-live-total-chip">
              Billing: {formatINR(previewTotals.grandTotal)}
            </span>
            <Button
              variant="secondary"
              icon={ArrowLeft}
              onClick={() => navigate(isEditMode ? `/quotations/${id}` : ROUTES.QUOTATIONS)}
            >
              Back
            </Button>
          </div>
        }
      />

      {/* Sticky Top Action Strip */}
      <div className="qbuilder-action-strip">
        <div className="qbuilder-action-left">
          <Button
            icon={Save}
            loading={savingMode === 'DRAFT' || savingMode === 'SAVE'}
            disabled={Boolean(savingMode)}
            onClick={() => handleSave(isEditMode ? undefined : 'DRAFT')}
          >
            {isEditMode ? 'Save Changes' : 'Save Draft'}
          </Button>

          <Button
            variant="secondary"
            icon={Send}
            loading={savingMode === 'PENDING_APPROVAL'}
            disabled={Boolean(savingMode)}
            onClick={() => handleSave('PENDING_APPROVAL')}
          >
            Submit for Approval
          </Button>
        </div>

        <div className="qbuilder-zoom-bar">
          <Button
            type="button"
            variant={showPreviewDrawer ? 'primary' : 'secondary'}
            icon={Eye}
            onClick={() => setShowPreviewDrawer((v) => !v)}
          >
            {showPreviewDrawer ? 'Close A4 Preview' : 'Preview A4 PDF'}
          </Button>
        </div>
      </div>

      {/* 3-Step Guided Stepper */}
      <nav className="qbuilder-stepper" aria-label="Quotation creation steps">
        {[
          {
            num: 1,
            title: 'Customer & Date',
            sub: customerSnapshot.customerName || 'Pick Lead & Validity'
          },
          {
            num: 2,
            title: `Products & Specs (${items.length})`,
            sub: `${formatINR(previewTotals.totalTaxableAmount || 0)} taxable`
          },
          {
            num: 3,
            title: 'Terms & Finish',
            sub: 'Payment, T&C, Bank'
          }
        ].map((step) => {
          const isActive = activeStep === step.num;
          const isDone = activeStep > step.num;
          return (
            <button
              key={step.num}
              type="button"
              className={`qbuilder-step-pill ${isActive ? 'is-active' : ''} ${
                isDone ? 'is-done' : ''
              }`}
              onClick={() => setActiveStep(step.num)}
            >
              <span className="qbuilder-step-num">
                {isDone ? <Check size={14} /> : step.num}
              </span>
              <span className="qbuilder-step-text">
                <strong>{step.title}</strong>
                <small>{step.sub}</small>
              </span>
            </button>
          );
        })}
      </nav>

      {/* Revision Mode Notice */}
      {isRevisionMode && revisionBanner && (
        <div className="qbuilder-revision-banner">
          <RefreshCw size={16} />
          <div>
            <strong>
              {revisionBanner.isBalancePi
                ? `Creating Balance Proforma Invoice (/BAL) from ${revisionBanner.sourceLabel}`
                : `Creating Re-Quotation Revision RE-${revisionBanner.nextRev} from ${revisionBanner.sourceLabel}`}
            </strong>
            <span>
              Auto-number will be saved as {revisionBanner.nextQuoteNum}.{' '}
              {revisionBanner.isBalancePi
                ? 'Enter Received amount below to print Balance Payable clearly on the PI.'
                : 'All previous products, specifications & buyer details have been pre-loaded cleanly.'}
            </span>
          </div>
        </div>
      )}

      {/* Full-Width Focused Builder Stage */}
      <div className="qbuilder-main-stage">
        <div className="qbuilder-left-col">
          {/* STEP 1: Customer / Lead Selection & Basic Quote Info */}
          {activeStep === 1 && (
            <>
              <section className="qbuilder-card">
                <header className="qbuilder-card-head">
                  <span className="qbuilder-card-step">01</span>
                  <div style={{ flex: 1 }}>
                    <h3>Select Lead / Customer *</h3>
                    <p>
                      Pick the enquiry Lead — buyer name, GSTIN, address &amp; state auto-fill
                      automatically.
                    </p>
                  </div>
                  {(leadId || customerSnapshot.customerName) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      icon={Pencil}
                      onClick={() => setEditBuyerDetails((v) => !v)}
                    >
                      {editBuyerDetails ? 'Hide Details' : 'Edit Buyer Details'}
                    </Button>
                  )}
                </header>

                <FormSelect
                  name="leadId"
                  label="Select Lead *"
                  icon={Target}
                  value={leadId}
                  onChange={(e) => handleSelectLead(e.target.value)}
                  options={leadOptions}
                  placeholder="Search & pick a Lead..."
                  searchPlaceholder="Search by lead no, company or person..."
                  required
                  helperText={
                    isEditMode && !leadId && customerId
                      ? 'Legacy quotation linked to Customer — optionally select a Lead above to attach.'
                      : 'All quotations must be linked to an enquiry Lead.'
                  }
                />

                {(leadId || customerSnapshot.customerName) && !editBuyerDetails && (
                  <div className="qbuilder-buyer-summary">
                    <div>
                      <strong>{customerSnapshot.customerName || '—'}</strong>
                      <span>
                        Attn: {customerSnapshot.contactPerson || '—'} &bull;{' '}
                        {customerSnapshot.mobileNumber || '—'}
                      </span>
                    </div>
                    <div>
                      <span>
                        {[customerSnapshot.address, customerSnapshot.state]
                          .filter(Boolean)
                          .join(', ') || 'No address'}
                      </span>
                      <small>GSTIN: {customerSnapshot.gstNumber || 'Not provided'}</small>
                    </div>
                  </div>
                )}

                {editBuyerDetails && (
                  <>
                    <div className="qbuilder-fields-grid-2">
                      <FormInput
                        name="snapName"
                        label="Consignee Name (M/S.)"
                        value={customerSnapshot.customerName}
                        onChange={handleSnapshotChange('customerName')}
                        placeholder="M/S. Company Name"
                      />

                      <FormInput
                        name="snapAttn"
                        label="Kind Attn (Contact Person)"
                        value={customerSnapshot.contactPerson}
                        onChange={handleSnapshotChange('contactPerson')}
                        placeholder="Contact Person"
                      />

                      <FormInput
                        name="snapPhone"
                        label="Mobile Number"
                        value={customerSnapshot.mobileNumber}
                        onChange={handleSnapshotChange('mobileNumber')}
                        placeholder="+91-..."
                      />

                      <FormInput
                        name="snapEmail"
                        label="Buyer Email"
                        value={customerSnapshot.email}
                        onChange={handleSnapshotChange('email')}
                        placeholder="buyer@company.com"
                      />

                      <FormInput
                        name="snapGst"
                        label="Buyer GST No."
                        value={customerSnapshot.gstNumber}
                        onChange={handleSnapshotChange('gstNumber')}
                        placeholder="Optional 15-char GSTIN"
                        maxLength={15}
                      />

                      <FormSelect
                        name="snapState"
                        label="Buyer State (GST Calculation)"
                        value={customerSnapshot.state}
                        onChange={(e) =>
                          setCustomerSnapshot((prev) => ({ ...prev, state: e.target.value }))
                        }
                        options={INDIAN_STATES}
                        placeholder="Select state..."
                      />
                    </div>

                    <FormTextarea
                      name="snapAddress"
                      label="Consignee Address"
                      value={customerSnapshot.address}
                      onChange={handleSnapshotChange('address')}
                      placeholder="Plot / Industrial area, City, Pincode"
                      rows={2}
                    />
                  </>
                )}
              </section>

              <section className="qbuilder-card">
                <header className="qbuilder-card-head">
                  <span className="qbuilder-card-step">02</span>
                  <div>
                    <h3>Quotation Date &amp; Validity</h3>
                    <p>Reference number is auto-generated unless you enter a custom one.</p>
                  </div>
                </header>

                <div className="qbuilder-fields-grid-2">
                  <FormField label="Quotation Date" htmlFor="qb-date">
                    <input
                      id="qb-date"
                      type="date"
                      value={quotationDate}
                      onChange={(e) => handleQuotationDateChange(e.target.value)}
                      className="qbuilder-native-input"
                    />
                  </FormField>

                  <FormSelect
                    name="validForLabel"
                    label="Validity (Days)"
                    value={validForLabel}
                    onChange={(e) => handleValidForChange(e.target.value)}
                    options={VALIDITY_DAY_OPTIONS}
                    placeholder="Select or type validity days..."
                    allowCustom
                  />

                  <FormInput
                    name="customRefNo"
                    label="Custom Ref No. (Optional)"
                    value={customRefNo}
                    onChange={(e) => setCustomRefNo(e.target.value)}
                    placeholder={quotationNumber || 'Auto-generated if blank'}
                  />

                  <FormField label="Valid Until Date" htmlFor="qb-valid-until">
                    <input
                      id="qb-valid-until"
                      type="date"
                      value={validUntil}
                      readOnly
                      className="qbuilder-native-input is-readonly"
                    />
                  </FormField>
                </div>
              </section>
            </>
          )}

          {/* STEP 2: Particulars / Technical Goods Description */}
          {activeStep === 2 && (
          <section className="qbuilder-card">
            <header className="qbuilder-card-head qbuilder-items-head">
              <div className="qbuilder-head-left">
                <span className="qbuilder-card-step">02</span>
                <div>
                  <h3>Particulars &amp; Technical Specifications ({items.length})</h3>
                  <p>Pick from catalog or add custom lines with detailed machine specs.</p>
                </div>
              </div>
              <div className="qbuilder-items-header-tools">
                <label className="qbuilder-discount-toggle">
                  <input
                    type="checkbox"
                    checked={showDiscount}
                    onChange={(e) => setShowDiscount(e.target.checked)}
                  />
                  <span>Show Discount %</span>
                </label>
                {showDiscount && (
                  <label
                    className="qbuilder-discount-quick-input"
                    title="Apply discount % to all items (or customize per product below)"
                  >
                    <span>Discount %</span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      placeholder="0"
                      value={
                        items.length > 0 &&
                        items.every(
                          (it) =>
                            String(it.discountPercent ?? '') ===
                            String(items[0]?.discountPercent ?? '')
                        )
                          ? items[0]?.discountPercent ?? ''
                          : ''
                      }
                      onChange={(e) => {
                        const raw = e.target.value;
                        const nextPct =
                          raw === ''
                            ? ''
                            : Math.min(100, Math.max(0, Number(raw)));
                        setItems((prev) =>
                          prev.map((it) => ({ ...it, discountPercent: nextPct }))
                        );
                      }}
                    />
                  </label>
                )}
                <Button variant="secondary" size="sm" icon={Plus} onClick={handleAddCustomRow}>
                  Custom Row
                </Button>
              </div>
            </header>

            {/* Instant Catalog Product Picker (auto-adds & removes selected product from list) */}
            <div className="qbuilder-catalog-bar">
              <div className="qbuilder-catalog-select">
                <GlassSelect
                  icon={Box}
                  value=""
                  onChange={handleSelectCatalogProduct}
                  options={productOptions}
                  placeholder={
                    productOptions.length > 0
                      ? 'Pick Product from Catalog (auto-loads specs & removes from dropdown)...'
                      : products.length > 0
                      ? 'All catalog products added — delete a row to re-add or use Custom Row'
                      : 'No products in catalog yet — use Custom Row below'
                  }
                  fullWidth
                  ariaLabel="Select catalog product"
                />
              </div>
              <Button
                variant="secondary"
                icon={Plus}
                onClick={handleAddCustomRow}
              >
                Add Manual Row
              </Button>
            </div>

            {/* Line Item Cards */}
            <div className="qbuilder-items-list">
              {items.map((row, idx) => {
                const calc = previewTotals.items[idx] || {};
                return (
                  <div key={idx} className="qbuilder-item-box">
                    <div className="qbuilder-item-top">
                      <span className="qbuilder-item-num">
                        Sr. {String(idx + 1).padStart(2, '0')}
                      </span>
                      {row.productId ? (
                        <span className="qbuilder-catalog-badge">In Catalog</span>
                      ) : (
                        <label
                          className="qbuilder-save-catalog-toggle"
                          title="Automatically add this custom product to Products Catalog when quotation saves"
                        >
                          <input
                            type="checkbox"
                            checked={row.saveToCatalog !== false}
                            onChange={(e) =>
                              handleItemChange(idx, 'saveToCatalog', e.target.checked)
                            }
                          />
                          <span>Save to Products Catalog</span>
                        </label>
                      )}
                      <span className="qbuilder-item-total">
                        Taxable: {formatINR(calc.taxableAmount || 0)}
                      </span>
                      <button
                        type="button"
                        className="qbuilder-item-remove"
                        onClick={() => handleRemoveRow(idx)}
                        aria-label={`Remove item ${idx + 1}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    <div className="qbuilder-fields-grid-2">
                      <FormInput
                        name={`item-diameter-${idx}`}
                        label="Diameter (mm)"
                        value={row.diameter || ''}
                        onChange={(e) =>
                          handleItemHeadingMetaChange(idx, 'diameter', e.target.value)
                        }
                        placeholder="e.g. 45, 65, 110"
                      />

                      <FormSelect
                        name={`item-heading-type-${idx}`}
                        label="Main Heading Type"
                        value={
                          row.headingType
                            ? buildDiameterHeading(
                                row.diameter || DEFAULT_DIAMETER,
                                row.headingType
                              )
                            : ''
                        }
                        onChange={(e) =>
                          handleItemHeadingMetaChange(idx, 'headingType', e.target.value)
                        }
                        options={getMainHeadingOptions(row.diameter || DEFAULT_DIAMETER)}
                        placeholder="Select main heading..."
                        allowCustom
                      />
                    </div>

                    <FormInput
                      name={`item-name-${idx}`}
                      label="Item / Product Title"
                      value={row.productName}
                      onChange={(e) => handleItemChange(idx, 'productName', e.target.value)}
                      placeholder="e.g. Ø45MM SCREW BARREL SET"
                      required
                    />

                    <div className="qbuilder-fields-grid-2">
                      <FormInput
                        name={`item-sku-${idx}`}
                        label="SKU / Code (Optional)"
                        icon={Barcode}
                        value={row.sku || ''}
                        onChange={(e) =>
                          handleItemChange(
                            idx,
                            'sku',
                            e.target.value.toUpperCase().replace(/\s+/g, '-')
                          )
                        }
                        placeholder="Auto-generated if blank"
                        disabled={Boolean(row.productId)}
                      />

                      <FormInput
                        name={`item-hsn-${idx}`}
                        label="HSN / SAC (Optional)"
                        value={row.hsnCode}
                        onChange={(e) => handleItemChange(idx, 'hsnCode', e.target.value)}
                        placeholder="e.g. 8477"
                      />
                    </div>

                    <div
                      className={`qbuilder-item-nums-grid ${showDiscount ? 'has-discount' : ''}`}
                    >
                      <FormInput
                        name={`item-qty-${idx}`}
                        label="Qty"
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={row.quantity}
                        onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                      />

                      <FormSelect
                        name={`item-unit-${idx}`}
                        label="Unit"
                        value={row.unit}
                        onChange={(e) => handleItemChange(idx, 'unit', e.target.value)}
                        options={PRODUCT_UNITS}
                        allowCustom
                        required
                      />

                      <FormInput
                        name={`item-rate-${idx}`}
                        label="Unit Price (INR)"
                        icon={IndianRupee}
                        type="number"
                        min="0"
                        step="0.01"
                        value={row.unitPrice}
                        onChange={(e) => handleItemChange(idx, 'unitPrice', e.target.value)}
                        placeholder="0.00"
                        required
                      />

                      {showDiscount && (
                        <FormInput
                          name={`item-disc-${idx}`}
                          label="Disc %"
                          type="number"
                          min="0"
                          max="100"
                          step="0.1"
                          value={row.discountPercent}
                          onChange={(e) => handleItemChange(idx, 'discountPercent', e.target.value)}
                        />
                      )}

                      <FormSelect
                        name={`item-gst-${idx}`}
                        label="GST %"
                        value={String(row.gstRate ?? 18)}
                        onChange={(e) => handleItemChange(idx, 'gstRate', Number(e.target.value))}
                        options={GST_RATES}
                        required
                      />
                    </div>

                    <TechnicalSpecsBuilder
                      compact
                      subSections={row.subSections || []}
                      onChange={(nextSub) => handleItemChange(idx, 'subSections', nextSub)}
                      presets={specPresets}
                      defaultPresetTitle={row.productName}
                      onSavePreset={handleSaveSpecPresetForRow(row)}
                      title="Technical Specifications (e.g. SCREW, BARREL)"
                    />

                    <FormTextarea
                      name={`item-desc-${idx}`}
                      label="Product Remarks / Notes (Optional)"
                      value={row.description}
                      onChange={(e) => handleItemChange(idx, 'description', e.target.value)}
                      placeholder="Optional extra technical note printed below specifications"
                      rows={2}
                    />
                  </div>
                );
              })}
            </div>
          </section>
          )}

          {/* STEP 3: Payment, Commercial Terms & Master Settings */}
          {activeStep === 3 && (
            <>
              <section className="qbuilder-card">
                <header className="qbuilder-card-head">
                  <span className="qbuilder-card-step">03</span>
                  <div>
                    <h3>Payment, Delivery &amp; Charges</h3>
                    <p>Configure payment schedule, delivery lead time, and packing charges.</p>
                  </div>
                </header>

                <div className="qbuilder-fields-stack">
                  <div className="qbuilder-payment-terms-box">
                    <FormSelect
                      name="paymentTermsPreset"
                      label="Payment Terms"
                      value={
                        paymentTermsOptions.find(
                          (opt) =>
                            opt.toLowerCase() === String(paymentTerms || '').trim().toLowerCase()
                        ) || ''
                      }
                      onChange={(e) => {
                        if (e.target.value) setPaymentTerms(e.target.value);
                      }}
                      options={paymentTermsOptions.map((term) => ({ value: term, label: term }))}
                      placeholder="Select saved payment term or customize below..."
                      searchPlaceholder="Search saved payment terms..."
                    />
                    <div className="qbuilder-payment-custom-row">
                      <input
                        id="paymentTerms"
                        name="paymentTerms"
                        type="text"
                        className="qbuilder-native-input"
                        value={paymentTerms}
                        onChange={(e) => setPaymentTerms(e.target.value)}
                        placeholder="Type or customize payment terms..."
                      />
                      {paymentTerms.trim() &&
                      !paymentTermsOptions.some(
                        (opt) => opt.toLowerCase() === paymentTerms.trim().toLowerCase()
                      ) ? (
                        <button
                          type="button"
                          className="qbuilder-save-dropdown-btn"
                          onClick={handleSavePaymentTerm}
                          disabled={savingPaymentTerm}
                        >
                          <Save size={13} />
                          <span>{savingPaymentTerm ? 'Saving...' : 'Save to Dropdown'}</span>
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <div className="qbuilder-fields-grid-3">
                    <FormInput
                      name="deliveryTime"
                      label="Delivery Time"
                      value={deliveryTime}
                      onChange={(e) => setDeliveryTime(e.target.value)}
                    />

                    <FormInput
                      name="packingPercent"
                      label="Packing & Forwarding (%)"
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      value={packingPercent}
                      onChange={(e) => setPackingPercent(e.target.value)}
                      helperText={`Adds ${formatINR(previewTotals.packingAmount)} before GST`}
                    />

                    <FormInput
                      name="receivedAmount"
                      label="Advance / Received (INR)"
                      type="number"
                      min="0"
                      step="0.01"
                      value={receivedAmount}
                      onChange={(e) => setReceivedAmount(e.target.value)}
                      helperText={`Balance: ${formatINR(previewTotals.balanceAmount)}`}
                    />
                  </div>
                </div>
              </section>

              <section className="qbuilder-card">
                <header className="qbuilder-card-head qbuilder-items-head">
                  <div className="qbuilder-head-left">
                    <span className="qbuilder-card-step">T&amp;C</span>
                    <div>
                      <h3>Commercial Terms &amp; Conditions</h3>
                      <p>Edit each clause cleanly below, or load/save a template from Master.</p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={RotateCcw}
                    onClick={() => setTermsAndConditions(DEFAULT_COMMERCIAL_TERMS)}
                  >
                    Reset Standard Terms
                  </Button>
                </header>

                <div className="qbuilder-payment-terms-box">
                  <FormSelect
                    name="commercialTermsTemplate"
                    label="Load Commercial T&C Template (Optional)"
                    value={
                      commercialTermsTemplates.find(
                        (tpl) =>
                          String(tpl.value || '').trim() ===
                          String(termsAndConditions || '').trim()
                      )?._id || ''
                    }
                    onChange={(e) => {
                      const found = commercialTermsTemplates.find(
                        (tpl) => String(tpl._id) === String(e.target.value)
                      );
                      if (found) setTermsAndConditions(found.value || '');
                    }}
                    options={commercialTermsTemplates.map((tpl) => ({
                      value: tpl._id,
                      label: tpl.label
                    }))}
                    placeholder="Select saved Commercial T&C from Master or edit below..."
                    searchPlaceholder="Search T&C template (Domestic, Export, Spare Parts)..."
                  />
                  <div className="qbuilder-payment-custom-row">
                    <input
                      type="text"
                      value={newCommTitle}
                      onChange={(e) => setNewCommTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSaveCommercialTemplate();
                        }
                      }}
                      placeholder="Optional: Type a template name to save current T&C to Master..."
                      className="qbuilder-native-input"
                    />
                    {newCommTitle.trim().length >= 2 && (
                      <button
                        type="button"
                        className="qbuilder-inline-save-btn"
                        onClick={handleSaveCommercialTemplate}
                        disabled={savingCommTpl}
                      >
                        <Save size={13} />
                        <span>{savingCommTpl ? 'Saving...' : 'Save to Master'}</span>
                      </button>
                    )}
                  </div>
                </div>

                <CommercialTermsEditor
                  value={termsAndConditions}
                  onChange={setTermsAndConditions}
                />
              </section>

              {/* Collapsible Master / Signatory / Bank / Logo Settings */}
              <section className="qbuilder-card qbuilder-accordion-card">
                <button
                  type="button"
                  className="qbuilder-accordion-trigger"
                  onClick={() => setShowAdvancedMaster((v) => !v)}
                >
                  <div className="qbuilder-head-left">
                    <span className="qbuilder-card-step">+</span>
                    <div style={{ textAlign: 'left' }}>
                      <h3>Signatory, Bank Details, Closing &amp; Logo (Optional)</h3>
                      <p>Pre-filled from Company Master — click to customize for this quote.</p>
                    </div>
                  </div>
                  {showAdvancedMaster ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                </button>

                {showAdvancedMaster && (
                  <div className="qbuilder-accordion-body">
                    <div className="qbuilder-fields-grid-2">
                      <FormInput
                        name="signatoryName"
                        label="Authorized Signatory Name"
                        value={signatoryName}
                        onChange={(e) => setSignatoryName(e.target.value)}
                        placeholder="e.g. Darshan Gajjar"
                      />

                      <FormInput
                        name="signatoryPhone"
                        label="Signatory Mob."
                        value={signatoryPhone}
                        onChange={(e) => setSignatoryPhone(e.target.value)}
                        placeholder="e.g. +91-7202074499"
                      />

                      <FormInput
                        name="signatoryEmail"
                        label="Signatory Email"
                        value={signatoryEmail}
                        onChange={(e) => setSignatoryEmail(e.target.value)}
                        placeholder="e.g. info@company.com"
                      />

                      <FormInput
                        name="notes"
                        label="Internal Notes (Not printed on PDF)"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Optional internal note for team / approver"
                      />
                    </div>

                    <div className="qbuilder-logo-box">
                      <div className="qbuilder-logo-preview">
                        <img
                          src={
                            customLogoPath || activeCompany?.logoPath
                              ? resolveAssetUrl(customLogoPath || activeCompany.logoPath)
                              : vishwakarmaLogo
                          }
                          alt={activeCompany?.name || 'Brand Logo'}
                        />
                      </div>
                      <div className="qbuilder-logo-controls">
                        <span className="qbuilder-logo-label">
                          <Image size={13} />
                          <span>Header Brand &amp; Logo Option</span>
                        </span>
                        <div className="qbuilder-logo-modes">
                          {[{ key: 'logo', label: 'Logo' }].map((opt) => (
                            <button
                              key={opt.key}
                              type="button"
                              className={`qbuilder-logo-mode-btn ${
                                logoDisplay === opt.key ? 'is-active' : ''
                              }`}
                              onClick={() => setLogoDisplay(opt.key)}
                            >
                              {opt.label}
                            </button>
                          ))}
                          {canEditCompany && (
                            <label className="qbuilder-logo-upload-btn">
                              <Upload size={12} />
                              <span>{uploadingLogo ? 'Uploading...' : 'Upload Logo'}</span>
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                                hidden
                                disabled={uploadingLogo}
                                onChange={handleLogoUploadInBuilder}
                              />
                            </label>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="qbuilder-payment-terms-box">
                      <div className="qbuilder-fields-grid-2">
                        <div>
                          <FormSelect
                            name="closingNoteMaster"
                            label="Closing Message (Master Selection)"
                            value={
                              closingTemplates.find(
                                (tpl) =>
                                  String(tpl.value || '').trim() ===
                                  String(closingNote || '').trim()
                              )?._id ||
                              (String(closingNote || '').trim() ? '__CUSTOM_CLOSING__' : '')
                            }
                            onChange={(e) => {
                              const val = String(e.target.value || '');
                              if (val === '__CUSTOM_CLOSING__') return;
                              const found = closingTemplates.find(
                                (tpl) => String(tpl._id) === val
                              );
                              if (found) setClosingNote(found.value || DEFAULT_CLOSING_NOTE);
                            }}
                            options={[
                              ...closingTemplates.map((tpl) => ({
                                value: tpl._id,
                                label: tpl.label
                              })),
                              ...(String(closingNote || '').trim() &&
                              !closingTemplates.some(
                                (tpl) =>
                                  String(tpl.value || '').trim() ===
                                  String(closingNote || '').trim()
                              )
                                ? [
                                    {
                                      value: '__CUSTOM_CLOSING__',
                                      label: 'Saved Quote Message (Current)'
                                    }
                                  ]
                                : [])
                            ]}
                            placeholder="Select Closing Message from Master..."
                            searchPlaceholder="Search closing message (Standard, Export, Spare)..."
                          />
                          <div
                            style={{
                              marginTop: '6px',
                              fontSize: '0.76rem',
                              color: '#475569',
                              lineHeight: 1.4,
                              background: 'rgba(255,255,255,0.75)',
                              padding: '8px 10px',
                              borderRadius: '10px',
                              border: '1px solid rgba(15, 53, 84, 0.08)'
                            }}
                          >
                            {closingNote || DEFAULT_CLOSING_NOTE}
                          </div>
                        </div>

                        <div>
                          {(() => {
                            const companyDefaultBank = buildBankDetailsSnapshot(
                              activeCompany?.bankDetails,
                              activeCompany?.name
                            );
                            const bankDropdownItems = [
                              ...bankTemplates.map((tpl) => ({
                                value: String(tpl._id),
                                label: tpl.label || 'Saved Bank Account',
                                snapshot: parseBankTemplateValue(tpl.value, activeCompany?.name)
                              })),
                              {
                                value: '__COMPANY_DEFAULT__',
                                label: companyDefaultBank.bankName
                                  ? `Company Default (${companyDefaultBank.bankName})`
                                  : 'Company Default Bank',
                                snapshot: companyDefaultBank
                              }
                            ];
                            const matchedBank = bankDropdownItems.find(
                              (item) =>
                                String(item.snapshot.accountNumber || '').trim() ===
                                  String(bankDetails.accountNumber || '').trim() &&
                                String(item.snapshot.bankName || '').trim() ===
                                  String(bankDetails.bankName || '').trim() &&
                                String(item.snapshot.ifscCode || '').trim() ===
                                  String(bankDetails.ifscCode || '').trim()
                            );
                            const hasCurrentBank = Boolean(
                              bankDetails.bankName || bankDetails.accountNumber
                            );
                            const finalOptions =
                              !matchedBank && hasCurrentBank
                                ? [
                                    ...bankDropdownItems,
                                    {
                                      value: '__SAVED_BANK__',
                                      label: `Saved Quote Bank (${bankDetails.bankName || bankDetails.accountNumber})`,
                                      snapshot: bankDetails
                                    }
                                  ]
                                : bankDropdownItems;
                            const selectedBankValue = matchedBank
                              ? matchedBank.value
                              : hasCurrentBank
                                ? '__SAVED_BANK__'
                                : '__COMPANY_DEFAULT__';

                            return (
                              <>
                                <FormSelect
                                  name="bankDetailsMaster"
                                  label="Bank Details (Master Selection)"
                                  value={selectedBankValue}
                                  onChange={(e) => {
                                    const found = finalOptions.find(
                                      (opt) => String(opt.value) === String(e.target.value)
                                    );
                                    if (found) setBankDetails(found.snapshot);
                                  }}
                                  options={finalOptions.map((opt) => ({
                                    value: opt.value,
                                    label: opt.label
                                  }))}
                                  placeholder="Select Bank Details from Master..."
                                  searchPlaceholder="Search bank account (HDFC, ICICI, Export...)..."
                                />
                                <div
                                  className="qbuilder-bank-panel"
                                  style={{ marginTop: '6px', padding: '9px 11px' }}
                                >
                                  <div className="qbuilder-bank-title" style={{ gap: '8px' }}>
                                    <Landmark size={15} />
                                    <div style={{ fontSize: '0.76rem', lineHeight: 1.45 }}>
                                      <strong style={{ display: 'block', fontSize: '0.78rem' }}>
                                        {bankDetails.accountName ||
                                          activeCompany?.name ||
                                          'Beneficiary'}{' '}
                                        &bull; {bankDetails.bankName || 'Company Bank'}
                                      </strong>
                                      <span style={{ color: '#475569' }}>
                                        A/C: {bankDetails.accountNumber || '—'} &bull; IFSC:{' '}
                                        {bankDetails.ifscCode || '—'}
                                        {bankDetails.branch ? ` • ${bankDetails.branch}` : ''}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </>
                            );
                          })()}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </section>
            </>
          )}

          {/* Step Footer Navigation & Live Totals Summary */}
          <div className="qbuilder-step-footer">
            <div className="qbuilder-step-totals">
              <span>
                Taxable: <strong>{formatINR(previewTotals.totalTaxableAmount || 0)}</strong>
              </span>
              <span>
                GST: <strong>{formatINR(previewTotals.totalGstAmount || 0)}</strong>
              </span>
              <span className="qbuilder-step-grand">
                Total: <strong>{formatINR(previewTotals.grandTotal || 0)}</strong>
              </span>
            </div>

            <div className="qbuilder-step-nav-btns">
              {activeStep > 1 && (
                <Button
                  type="button"
                  variant="secondary"
                  icon={ArrowLeft}
                  onClick={() => setActiveStep((s) => Math.max(1, s - 1))}
                >
                  Previous
                </Button>
              )}

              {activeStep < 3 ? (
                <Button
                  type="button"
                  onClick={() => setActiveStep((s) => Math.min(3, s + 1))}
                >
                  <span>
                    {activeStep === 1 ? 'Next: Products & Specs' : 'Next: Terms & Finish'}
                  </span>
                  <ArrowRight size={15} />
                </Button>
              ) : (
                <Button
                  type="button"
                  icon={Save}
                  loading={savingMode === 'DRAFT' || savingMode === 'SAVE'}
                  disabled={Boolean(savingMode)}
                  onClick={() => handleSave(isEditMode ? undefined : 'DRAFT')}
                >
                  {isEditMode ? 'Save Changes' : 'Save Draft'}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Toggleable Live A4 Document Preview Drawer (portaled above sidebar/topbar) */}
      {showPreviewDrawer &&
        createPortal(
          <div
            className="qbuilder-drawer-backdrop"
            onClick={() => setShowPreviewDrawer(false)}
            role="dialog"
            aria-modal="true"
            aria-label="Live A4 quotation preview"
          >
            <div className="qbuilder-drawer-panel" onClick={(e) => e.stopPropagation()}>
              <div className="qbuilder-preview-banner">
                <span>Live Proforma Preview — Official Layout</span>
                <div className="qbuilder-drawer-tools">
                  <button
                    type="button"
                    className={`qbuilder-page-toggle ${showPage2 ? 'is-active' : ''}`}
                    onClick={() => setShowPage2((prev) => !prev)}
                  >
                    {showPage2 ? 'All Pages' : 'Page 1 Only'}
                  </button>
                  <div className="qbuilder-zoom-controls">
                    <button
                      type="button"
                      className="qbuilder-zoom-btn"
                      onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.08).toFixed(2))))}
                      aria-label="Zoom out"
                    >
                      <ZoomOut size={14} />
                    </button>
                    <span className="qbuilder-zoom-val">{Math.round(zoom * 100)}%</span>
                    <button
                      type="button"
                      className="qbuilder-zoom-btn"
                      onClick={() => setZoom((z) => Math.min(1.05, Number((z + 0.08).toFixed(2))))}
                      aria-label="Zoom in"
                    >
                      <ZoomIn size={14} />
                    </button>
                  </div>
                  <button
                    type="button"
                    className="qbuilder-drawer-close"
                    onClick={() => setShowPreviewDrawer(false)}
                    aria-label="Close preview"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              <div className="qbuilder-preview-viewport">
                <QuotationDocumentPreview
                  quotation={livePreviewDocument}
                  zoom={zoom}
                  showPageBreak={showPage2}
                />
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

