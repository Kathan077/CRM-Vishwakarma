import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  CreditCard,
  FileText,
  Globe,
  Hash,
  ImagePlus,
  Landmark,
  Mail,
  MapPin,
  Phone,
  Save,
  ShieldCheck,
  Upload
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import Loader from '../../components/common/Loader.jsx';
import FormInput from '../../components/forms/FormInput.jsx';
import FormSelect from '../../components/forms/FormSelect.jsx';
import FormTextarea from '../../components/forms/FormTextarea.jsx';
import VerticalForm, { VerticalFormSection } from '../../components/forms/VerticalForm.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import { INDIAN_STATES } from '../../config/constants.js';
import { ROUTES } from '../../config/routes.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useToast } from '../../hooks/useToast.js';
import { companyService } from '../../services/companyService.js';
import { resolveAssetUrl } from '../../utils/formatters.js';
import { isValidEmail, isValidGstin } from '../../utils/validators.js';
import './CompanyFormPage.css';

const INITIAL_FORM = {
  name: '',
  codePrefix: '',
  gstNumber: '',
  phone: '',
  email: '',
  website: '',
  street: '',
  city: '',
  state: '',
  pincode: '',
  bankName: '',
  accountName: '',
  accountNumber: '',
  ifscCode: '',
  swiftCode: '',
  branch: '',
  quotationSeriesPrefix: '',
  quotationStartNumber: 1,
  defaultDeliveryTime: '4-6 Weeks',
  termsAndConditions:
    '1. Prices are valid for 15 days from quotation date.\n2. GST extra as applicable.',
  isActive: true
};

const FORM_SECTIONS = [
  { id: 'sec-identity', step: '01', label: 'Business & GST Identity' },
  { id: 'sec-logo', step: '02', label: 'Company Logo' },
  { id: 'sec-address', step: '03', label: 'Registered Address' },
  { id: 'sec-banking', step: '04', label: 'Bank & Quotation Terms' }
];

export default function CompanyFormPage() {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [logoPath, setLogoPath] = useState('');
  const [headerImagePath, setHeaderImagePath] = useState('');
  const [footerImagePath, setFooterImagePath] = useState('');
  const [selectedLogoFile, setSelectedLogoFile] = useState(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState('');
  const [loading, setLoading] = useState(isEditMode);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingLetterhead, setUploadingLetterhead] = useState('');

  useEffect(() => {
    if (!isEditMode) return;
    let active = true;

    const loadCompany = async () => {
      setLoading(true);
      try {
        const company = await companyService.getCompany(id);
        if (!active) return;
        setForm({
          name: company.name || '',
          codePrefix: company.codePrefix || '',
          gstNumber: company.gstNumber || '',
          phone: company.phone || '',
          email: company.email || '',
          website: company.website || '',
          street: company.address?.street || '',
          city: company.address?.city || '',
          state: company.address?.state || '',
          pincode: company.address?.pincode || '',
          bankName: company.bankDetails?.bankName || '',
          accountName: company.bankDetails?.accountName || '',
          accountNumber: company.bankDetails?.accountNumber || '',
          ifscCode: company.bankDetails?.ifscCode || '',
          swiftCode: company.bankDetails?.swiftCode || '',
          branch: company.bankDetails?.branch || '',
          quotationSeriesPrefix: company.quotationSeriesPrefix || '',
          quotationStartNumber: company.quotationStartNumber || 1,
          defaultDeliveryTime: company.defaultDeliveryTime || '4-6 Weeks',
          termsAndConditions: company.termsAndConditions || '',
          isActive: company.isActive ?? true
        });
        setLogoPath(company.logoPath || '');
        setHeaderImagePath(company.headerImagePath || '');
        setFooterImagePath(company.footerImagePath || '');
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to load company');
        navigate(ROUTES.COMPANIES);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadCompany();
    return () => {
      active = false;
    };
  }, [id, isEditMode, navigate, toast]);

  useEffect(() => {
    return () => {
      if (logoPreviewUrl) URL.revokeObjectURL(logoPreviewUrl);
    };
  }, [logoPreviewUrl]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    const nextVal = type === 'checkbox' ? checked : value;
    setForm((prev) => ({ ...prev, [name]: nextVal }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleLogoPick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (logoPreviewUrl) URL.revokeObjectURL(logoPreviewUrl);
    setSelectedLogoFile(file);
    setLogoPreviewUrl(URL.createObjectURL(file));
  };

  const handleUploadLogoNow = async () => {
    if (!selectedLogoFile || !isEditMode) return;
    setUploadingLogo(true);
    try {
      const updated = await companyService.uploadLogo(id, selectedLogoFile);
      setLogoPath(updated.logoPath || '');
      setSelectedLogoFile(null);
      if (logoPreviewUrl) URL.revokeObjectURL(logoPreviewUrl);
      setLogoPreviewUrl('');
      await refreshProfile();
      toast.success('Company logo uploaded successfully');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to upload logo');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleUploadLetterhead = async (slot, e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !isEditMode) return;
    setUploadingLetterhead(slot);
    try {
      const updated = await companyService.uploadLetterhead(id, slot, file);
      setHeaderImagePath(updated.headerImagePath || '');
      setFooterImagePath(updated.footerImagePath || '');
      await refreshProfile();
      toast.success(`Company ${slot} letterhead uploaded.`);
    } catch (err) {
      toast.error(err.response?.data?.message || `Failed to upload ${slot} letterhead.`);
    } finally {
      setUploadingLetterhead('');
    }
  };

  const handleRemoveLetterhead = async (slot) => {
    if (!isEditMode) return;
    setUploadingLetterhead(slot);
    try {
      const updated = await companyService.removeLetterhead(id, slot);
      setHeaderImagePath(updated.headerImagePath || '');
      setFooterImagePath(updated.footerImagePath || '');
      await refreshProfile();
      toast.success(`Company ${slot} letterhead removed.`);
    } catch (err) {
      toast.error(err.response?.data?.message || `Failed to remove ${slot} letterhead.`);
    } finally {
      setUploadingLetterhead('');
    }
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = 'Company name is required';
    if (!form.codePrefix.trim() || form.codePrefix.trim().length < 2) {
      nextErrors.codePrefix = 'Code prefix must be 2–6 characters (e.g. VP1)';
    }
    if (!isValidGstin(form.gstNumber)) {
      nextErrors.gstNumber = 'Enter a valid 15-character GSTIN (e.g. 24AAACV1111A1Z1)';
    }
    if (!isValidEmail(form.email)) {
      nextErrors.email = 'Enter a valid email address';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      toast.error('Please fix the highlighted fields');
      return;
    }

    const payload = {
      name: form.name.trim(),
      codePrefix: form.codePrefix.trim().toUpperCase(),
      gstNumber: form.gstNumber.trim().toUpperCase(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      website: form.website.trim(),
      address: {
        street: form.street.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        pincode: form.pincode.trim()
      },
      bankDetails: {
        bankName: form.bankName.trim(),
        accountName: form.accountName.trim(),
        accountNumber: form.accountNumber.trim(),
        ifscCode: form.ifscCode.trim().toUpperCase(),
        swiftCode: form.swiftCode.trim().toUpperCase(),
        branch: form.branch.trim()
      },
      quotationSeriesPrefix: form.quotationSeriesPrefix.trim().toUpperCase(),
      quotationStartNumber: Math.max(1, Number(form.quotationStartNumber || 1)),
      defaultDeliveryTime: form.defaultDeliveryTime.trim() || '4-6 Weeks',
      termsAndConditions: form.termsAndConditions.trim(),
      ...(isEditMode ? { isActive: form.isActive } : {})
    };

    setSaving(true);
    try {
      let savedCompany;
      if (isEditMode) {
        savedCompany = await companyService.updateCompany(id, payload);
      } else {
        savedCompany = await companyService.createCompany(payload);
        if (selectedLogoFile && savedCompany?._id) {
          await companyService.uploadLogo(savedCompany._id, selectedLogoFile);
        }
      }
      await refreshProfile();
      toast.success(
        isEditMode
          ? 'Company configuration updated'
          : 'New company environment created'
      );
      navigate(ROUTES.COMPANIES);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save company');
    } finally {
      setSaving(false);
    }
  };

  const scrollToSection = (sectionId) => {
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (loading) return <Loader label="Loading company configuration..." />;

  const displayedLogo = logoPreviewUrl || resolveAssetUrl(logoPath);
  const previewAddress = [form.street, form.city, form.state, form.pincode]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="section-stack">
      <PageHeader
        title={isEditMode ? 'Edit Company Configuration' : 'Add New Company'}
        subtitle="All business & GST details below automatically populate this company's PDF quotations"
        actions={
          <Button
            variant="secondary"
            icon={ArrowLeft}
            onClick={() => navigate(ROUTES.COMPANIES)}
          >
            Back to Companies
          </Button>
        }
      />

      <div className="company-form-workspace">
        {/* Left: Strictly Single-Column Vertical Form (PDF Section 6) */}
        <VerticalForm
          onSubmit={handleSubmit}
          footer={
            <>
              <Button
                variant="secondary"
                onClick={() => navigate(ROUTES.COMPANIES)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" icon={Save} loading={saving}>
                {isEditMode ? 'Save Changes' : 'Create Company'}
              </Button>
            </>
          }
        >
          <VerticalFormSection
            id="sec-identity"
            icon={Building2}
            title="Business & GST Identity"
            description="Core company registration details used on invoices and quotations"
          >
            <FormInput
              name="name"
              label="Company Name"
              icon={Building2}
              placeholder="Enter registered company name"
              value={form.name}
              onChange={handleChange}
              required
              error={errors.name}
            />
            <FormInput
              name="codePrefix"
              label="Document Code Prefix"
              icon={Hash}
              placeholder="e.g. VP1"
              maxLength={6}
              value={form.codePrefix}
              onChange={handleChange}
              helperText="Used to number quotations and orders (e.g. QT-VP1-0001)"
              required
              error={errors.codePrefix}
            />
            <FormInput
              name="gstNumber"
              label="GST Registration Number (GSTIN)"
              icon={ShieldCheck}
              placeholder="e.g. 24AAACV1111A1Z1"
              maxLength={15}
              value={form.gstNumber}
              onChange={handleChange}
              required
              error={errors.gstNumber}
            />
            <FormInput
              name="phone"
              label="Business Phone Number"
              icon={Phone}
              placeholder="Enter contact phone number"
              value={form.phone}
              onChange={handleChange}
            />
            <FormInput
              name="email"
              type="email"
              label="Business Email Address"
              icon={Mail}
              placeholder="Enter official company email"
              value={form.email}
              onChange={handleChange}
              error={errors.email}
            />
            <FormInput
              name="website"
              label="Website"
              icon={Globe}
              placeholder="https://example.com"
              value={form.website}
              onChange={handleChange}
            />
          </VerticalFormSection>

          <VerticalFormSection
            id="sec-logo"
            icon={ImagePlus}
            title="Company Logo"
            description="Displayed on the header of generated PDF quotations (PNG, JPG, WEBP up to 2MB)"
          >
            <div className="company-logo-dropzone">
              <div className="company-logo-preview-frame">
                {displayedLogo ? (
                  <img
                    src={displayedLogo}
                    alt="Company logo preview"
                    className="company-logo-preview-img"
                  />
                ) : (
                  <Building2 size={28} className="company-logo-empty-icon" />
                )}
              </div>

              <div className="company-logo-upload-controls">
                <label className="company-file-picker-btn">
                  <ImagePlus size={15} />
                  <span>{selectedLogoFile ? selectedLogoFile.name : 'Choose Logo File'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleLogoPick}
                    hidden
                  />
                </label>

                <p className="company-logo-hint">
                  Recommended: Transparent PNG or crisp white-background logo
                </p>

                {isEditMode && selectedLogoFile && (
                  <Button
                    variant="primary"
                    size="sm"
                    icon={Upload}
                    loading={uploadingLogo}
                    onClick={handleUploadLogoNow}
                  >
                    Upload Logo Now
                  </Button>
                )}
              </div>
            </div>

            {isEditMode && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 14, marginTop: 14 }}>
                {[
                  { slot: 'header', label: 'Optional Header Letterhead Banner', path: headerImagePath },
                  { slot: 'footer', label: 'Optional Footer Letterhead Banner', path: footerImagePath }
                ].map(({ slot, label, path }) => (
                  <div
                    key={slot}
                    style={{
                      padding: 12,
                      borderRadius: 12,
                      border: '1px solid rgba(15, 53, 84, 0.12)',
                      background: 'rgba(248, 250, 252, 0.72)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8
                    }}
                  >
                    <strong style={{ fontSize: '0.8rem', color: '#0f172a' }}>{label}</strong>
                    {path ? (
                      <img
                        src={resolveAssetUrl(path)}
                        alt={label}
                        style={{ width: '100%', maxHeight: 56, objectFit: 'contain', background: '#fff', borderRadius: 6, padding: 4 }}
                      />
                    ) : (
                      <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        Uses standard printed {slot} chrome when blank
                      </span>
                    )}
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <label className="company-file-picker-btn" style={{ cursor: 'pointer' }}>
                        <Upload size={13} />
                        <span>{uploadingLetterhead === slot ? 'Uploading...' : path ? 'Replace Image' : 'Upload Image'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => handleUploadLetterhead(slot, e)}
                          disabled={uploadingLetterhead === slot}
                          hidden
                        />
                      </label>
                      {path && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={uploadingLetterhead === slot}
                          onClick={() => handleRemoveLetterhead(slot)}
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </VerticalFormSection>

          <VerticalFormSection
            id="sec-address"
            icon={MapPin}
            title="Registered Address"
            description="Determines intra-state (CGST+SGST) vs. inter-state (IGST) quotation taxes"
          >
            <FormTextarea
              name="street"
              label="Street / Industrial Plot Address"
              placeholder="Enter street, plot number, GIDC estate"
              value={form.street}
              onChange={handleChange}
              rows={2}
            />
            <FormInput
              name="city"
              label="City"
              icon={MapPin}
              placeholder="Enter city"
              value={form.city}
              onChange={handleChange}
            />
            <FormSelect
              name="state"
              label="State"
              placeholder="Select state"
              options={INDIAN_STATES}
              value={form.state}
              onChange={handleChange}
            />
            <FormInput
              name="pincode"
              label="Pincode"
              icon={Hash}
              placeholder="Enter 6-digit pincode"
              maxLength={10}
              value={form.pincode}
              onChange={handleChange}
            />
          </VerticalFormSection>

          <VerticalFormSection
            id="sec-banking"
            icon={Landmark}
            title="Bank Details & Quotation Terms"
            description="Printed at the bottom of every PDF quotation generated by this company"
          >
            <FormInput
              name="bankName"
              label="Bank Name"
              icon={Landmark}
              placeholder="Enter bank name"
              value={form.bankName}
              onChange={handleChange}
            />
            <FormInput
              name="accountName"
              label="Account Holder Name"
              icon={Building2}
              placeholder="Enter bank account name"
              value={form.accountName}
              onChange={handleChange}
            />
            <FormInput
              name="accountNumber"
              label="Account Number"
              icon={CreditCard}
              placeholder="Enter bank account number"
              value={form.accountNumber}
              onChange={handleChange}
            />
            <FormInput
              name="ifscCode"
              label="IFSC Code"
              icon={Hash}
              placeholder="e.g. HDFC0001234"
              maxLength={11}
              value={form.ifscCode}
              onChange={handleChange}
            />
            <FormInput
              name="swiftCode"
              label="SWIFT Code (For Export Quotations)"
              icon={Globe}
              placeholder="e.g. HDFCINBB"
              maxLength={15}
              value={form.swiftCode}
              onChange={handleChange}
            />
            <FormInput
              name="branch"
              label="Branch Name"
              icon={MapPin}
              placeholder="Enter bank branch"
              value={form.branch}
              onChange={handleChange}
            />
            <FormInput
              name="quotationSeriesPrefix"
              label="Quotation Series Prefix (Optional)"
              icon={Hash}
              placeholder="Leave blank for QT-PREFIX (e.g. VPP/26-27/)"
              value={form.quotationSeriesPrefix}
              onChange={handleChange}
            />
            <FormInput
              name="quotationStartNumber"
              label="Quotation Starting Number"
              type="number"
              min={1}
              value={form.quotationStartNumber}
              onChange={handleChange}
            />
            <FormInput
              name="defaultDeliveryTime"
              label="Standard Delivery Time"
              icon={FileText}
              placeholder="e.g. 4-6 Weeks"
              value={form.defaultDeliveryTime}
              onChange={handleChange}
            />
            <FormTextarea
              name="termsAndConditions"
              label="Default Quotation Terms & Conditions"
              placeholder="Enter terms & conditions for quotations"
              value={form.termsAndConditions}
              onChange={handleChange}
              rows={4}
            />
            {isEditMode && (
              <label className="company-active-toggle">
                <input
                  type="checkbox"
                  name="isActive"
                  checked={form.isActive}
                  onChange={handleChange}
                />
                <span>Company environment is active</span>
              </label>
            )}
          </VerticalFormSection>
        </VerticalForm>

        {/* Right Sticky Rail: Section Navigator + Live PDF Quotation Preview */}
        <aside className="company-form-aside">
          <div className="company-aside-card">
            <p className="company-aside-eyebrow">FORM SECTIONS</p>
            <nav className="company-section-nav" aria-label="Form sections">
              {FORM_SECTIONS.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  className="company-section-nav-btn"
                  onClick={() => scrollToSection(sec.id)}
                >
                  <span className="company-section-step">{sec.step}</span>
                  <span>{sec.label}</span>
                </button>
              ))}
            </nav>
          </div>

          <div className="company-aside-card">
            <div className="company-preview-head">
              <FileText size={15} />
              <span>LIVE QUOTATION HEADER PREVIEW</span>
            </div>

            <div className="company-quote-preview-sheet">
              <div className="quote-preview-top">
                {displayedLogo ? (
                  <img
                    src={displayedLogo}
                    alt="Preview logo"
                    className="quote-preview-logo"
                  />
                ) : (
                  <div className="quote-preview-logo-fallback">
                    {form.codePrefix?.toUpperCase() || 'VP'}
                  </div>
                )}
                <span className="quote-preview-tag">
                  QT-{form.codePrefix?.toUpperCase() || 'VP1'}-0001
                </span>
              </div>

              <h4 className="quote-preview-name">
                {form.name || 'Company Name'}
              </h4>
              <p className="quote-preview-gst">
                GSTIN: {form.gstNumber?.toUpperCase() || '24AAACV0000A1Z0'}
              </p>
              <p className="quote-preview-meta">
                {previewAddress || 'Street, City, State, Pincode'}
              </p>
              <p className="quote-preview-meta">
                {form.phone || '+91-0000000000'} &bull; {form.email || 'email@company.com'}
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
