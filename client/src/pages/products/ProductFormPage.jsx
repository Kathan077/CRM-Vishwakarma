import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Barcode,
  Box,
  Hash,
  IndianRupee,
  Save
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import CompanyScopePrompt from '../../components/common/CompanyScopePrompt.jsx';
import Loader from '../../components/common/Loader.jsx';
import FormInput from '../../components/forms/FormInput.jsx';
import FormSelect from '../../components/forms/FormSelect.jsx';
import FormTextarea from '../../components/forms/FormTextarea.jsx';
import VerticalForm, { VerticalFormSection } from '../../components/forms/VerticalForm.jsx';
import TechnicalSpecsBuilder, {
  cloneSubSections,
  normalizeSubSections
} from '../../components/quotations/TechnicalSpecsBuilder.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import { GST_RATES, PRODUCT_UNITS } from '../../config/constants.js';
import { ROUTES } from '../../config/routes.js';
import { useCompany } from '../../hooks/useCompany.js';
import { useToast } from '../../hooks/useToast.js';
import { productService } from '../../services/productService.js';
import { formatINR } from '../../utils/formatters.js';
import './ProductFormPage.css';

const INITIAL_FORM = {
  name: '',
  sku: '',
  hsnCode: '',
  description: '',
  subSections: [],
  unit: 'Pcs',
  basePrice: '',
  gstRate: '18',
  isActive: true
};

export default function ProductFormPage() {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const { activeCompany, isAllCompaniesMode } = useCompany();
  const toast = useToast();

  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [specPresets, setSpecPresets] = useState([]);
  const [loading, setLoading] = useState(isEditMode);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setLoading(false);
      return;
    }

    let active = true;
    const loadProduct = async () => {
      setLoading(isEditMode);
      try {
        const [presetsList, p] = await Promise.all([
          productService.listSpecPresets().catch(() => []),
          isEditMode ? productService.getProduct(id) : Promise.resolve(null)
        ]);
        if (!active) return;
        setSpecPresets(presetsList || []);
        if (p) {
          setForm({
            name: p.name || '',
            sku: p.sku || '',
            hsnCode: p.hsnCode || '',
            description: p.description || '',
            subSections: cloneSubSections(p.subSections),
            unit: p.unit || 'Pcs',
            basePrice: String(p.basePrice ?? ''),
            gstRate: String(p.gstRate ?? 18),
            isActive: p.isActive !== false
          });
        }
      } catch (err) {
        if (!active) return;
        toast.error(err.message || 'Unable to load product.');
        navigate(ROUTES.PRODUCTS, { replace: true });
      } finally {
        if (active) setLoading(false);
      }
    };

    loadProduct();
    return () => {
      active = false;
    };
  }, [isEditMode, isAllCompaniesMode, activeCompany?._id, id, navigate, toast]);

  const handleSaveSpecPreset = async (presetPayload) => {
    try {
      const saved = await productService.createSpecPreset({
        ...presetPayload,
        hsnCode: form.hsnCode.trim()
      });
      setSpecPresets((prev) => {
        const others = prev.filter((item) => String(item._id) !== String(saved._id));
        return [...others, saved].sort((a, b) => a.title.localeCompare(b.title));
      });
      toast.success(`"${saved.title}" saved to specification presets dropdown!`);
    } catch (err) {
      toast.error(err.message || 'Unable to save preset.');
    }
  };

  const handleField = (field) => (event) => {
    const value =
      event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((prev) => ({
      ...prev,
      [field]: field === 'sku' ? value.toUpperCase().replace(/\s+/g, '-') : value
    }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim() || form.name.trim().length < 2) {
      next.name = 'Product name is required (min 2 characters).';
    }
    if (!form.sku.trim() || form.sku.trim().length < 2) {
      next.sku = 'Product SKU / code is required (min 2 characters).';
    }
    const price = Number(form.basePrice);
    if (form.basePrice === '' || Number.isNaN(price) || price < 0) {
      next.basePrice = 'Base price must be zero or a positive number.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      toast.error('Please review highlighted fields.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        sku: form.sku.trim().toUpperCase(),
        hsnCode: form.hsnCode.trim(),
        description: form.description.trim(),
        subSections: normalizeSubSections(form.subSections),
        unit: form.unit || 'Pcs',
        basePrice: Number(form.basePrice),
        gstRate: Number(form.gstRate),
        isActive: form.isActive
      };

      if (isEditMode) {
        await productService.updateProduct(id, payload);
        toast.success(`Product "${payload.name}" updated.`);
      } else {
        await productService.createProduct(payload);
        toast.success(`Product "${payload.name}" added to catalog.`);
      }
      navigate(ROUTES.PRODUCTS);
    } catch (err) {
      toast.error(err.message || 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  };

  const numericBase = Math.max(0, Number(form.basePrice || 0));
  const numericGst = Math.max(0, Number(form.gstRate || 0));
  const gstAmount = (numericBase * numericGst) / 100;
  const totalInclGst = numericBase + gstAmount;

  if (isAllCompaniesMode) {
    return (
      <div className="product-form-page">
        <PageHeader
          title={isEditMode ? 'Edit Product' : 'Add Product'}
          subtitle="Select a company first to configure SKUs and pricing"
        />
        <CompanyScopePrompt moduleName="Product Catalog" />
      </div>
    );
  }

  if (loading) {
    return <Loader label="Loading product details..." />;
  }

  return (
    <div className="product-form-page">
      <PageHeader
        title={isEditMode ? 'Edit Product SKU' : 'Add New Product'}
        subtitle={`Configure SKU pricing, HSN & GST slab inside ${activeCompany?.name || 'your company'}`}
        actions={
          <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(ROUTES.PRODUCTS)}>
            Back to Catalog
          </Button>
        }
      />

      <div className="product-form-workspace">
        <VerticalForm onSubmit={handleSubmit}>
          <VerticalFormSection
            step="01"
            title="Product Identity & HSN Details"
            description="Details shown as line items in Quotations, PDFs, and Confirmed Orders."
          >
            <FormInput
              name="name"
              label="Product Name"
              icon={Box}
              value={form.name}
              onChange={handleField('name')}
              placeholder="e.g. HDPE Heavy Duty Pipe 110mm"
              required
              error={errors.name}
            />

            <FormInput
              name="sku"
              label="SKU / Item Code"
              icon={Barcode}
              value={form.sku}
              onChange={handleField('sku')}
              placeholder="e.g. HDPE-110-PN6"
              required
              helperText="Unique uppercase item code inside this company."
              error={errors.sku}
            />

            <FormInput
              name="hsnCode"
              label="HSN / SAC Code"
              icon={Hash}
              value={form.hsnCode}
              onChange={handleField('hsnCode')}
              placeholder="e.g. 39172110"
            />

            <TechnicalSpecsBuilder
              subSections={form.subSections}
              presets={specPresets}
              defaultPresetTitle={form.name}
              onSavePreset={handleSaveSpecPreset}
              onChange={(nextSubSections) =>
                setForm((prev) => ({ ...prev, subSections: nextSubSections }))
              }
              title="Technical Specifications (Auto-loaded in Quotations)"
            />

            <FormTextarea
              name="description"
              label="Product Overview / Notes (Optional)"
              value={form.description}
              onChange={handleField('description')}
              placeholder="General technical note printed below specification groups"
              rows={2}
            />
          </VerticalFormSection>

          <VerticalFormSection
            step="02"
            title="Pricing, Unit & GST Rate"
            description="Used to automatically calculate item totals and tax in quotations."
          >
            <FormSelect
              name="unit"
              label="Unit of Measurement"
              value={form.unit}
              onChange={handleField('unit')}
              options={PRODUCT_UNITS}
              allowCustom
              required
            />

            <FormInput
              name="basePrice"
              label={`Base Price (INR per ${form.unit || 'Unit'})`}
              icon={IndianRupee}
              type="number"
              min="0"
              step="0.01"
              value={form.basePrice}
              onChange={handleField('basePrice')}
              placeholder="0.00"
              required
              error={errors.basePrice}
            />

            <FormSelect
              name="gstRate"
              label="GST Tax Slab (%)"
              value={form.gstRate}
              onChange={handleField('gstRate')}
              options={GST_RATES}
              required
            />

            <label className="product-active-toggle">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={handleField('isActive')}
              />
              <span>Active product (available when creating new Quotations)</span>
            </label>
          </VerticalFormSection>

          <div className="product-form-submit-bar">
            <Button variant="secondary" onClick={() => navigate(ROUTES.PRODUCTS)}>
              Cancel
            </Button>
            <Button type="submit" icon={Save} loading={saving}>
              {isEditMode ? 'Save Product' : 'Add Product'}
            </Button>
          </div>
        </VerticalForm>

        {/* Right Sticky Pricing Breakdown Preview */}
        <aside className="product-preview-aside" aria-label="Tax calculation preview">
          <div className="product-preview-card">
            <span className="product-preview-kicker">Quote Line Preview</span>
            <h3>{form.name.trim() || 'Product Name'}</h3>
            <div className="product-preview-badges">
              <span>{form.sku.trim() || 'SKU-CODE'}</span>
              {form.hsnCode.trim() && <span>HSN {form.hsnCode.trim()}</span>}
            </div>

            {normalizeSubSections(form.subSections).length > 0 && (
              <div className="product-preview-specs">
                {normalizeSubSections(form.subSections).map((sec, idx) => (
                  <div key={idx} className="product-preview-spec-group">
                    {sec.heading && (
                      <div className="product-preview-spec-head">
                        {sec.heading.endsWith(':') ? sec.heading : `${sec.heading}:`}
                      </div>
                    )}
                    {sec.specs.map((sp, sIdx) => (
                      <div key={sIdx} className="product-preview-spec-line">
                        {sp.label && <span>{sp.label}: </span>}
                        <strong>{sp.value}</strong>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}

            <div className="product-preview-breakdown">
              <div>
                <span>Base Rate / {form.unit || 'Pcs'}</span>
                <strong>{formatINR(numericBase)}</strong>
              </div>
              <div>
                <span>GST ({numericGst}%)</span>
                <strong>{formatINR(gstAmount)}</strong>
              </div>
              <div>
                <span>CGST + SGST Split</span>
                <strong>
                  {formatINR(gstAmount / 2)} + {formatINR(gstAmount / 2)}
                </strong>
              </div>
              <div className="is-total-row">
                <span>Incl. Tax Price</span>
                <strong>{formatINR(totalInclGst)}</strong>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

