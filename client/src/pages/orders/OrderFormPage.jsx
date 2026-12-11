import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Box,
  Building2,
  CheckCircle2,
  FilePlus2,
  FileText,
  PackageCheck,
  Plus,
  Trash2,
  UserCheck
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import CompanyScopePrompt from '../../components/common/CompanyScopePrompt.jsx';
import GlassSelect from '../../components/common/GlassSelect.jsx';
import Loader from '../../components/common/Loader.jsx';
import FormField from '../../components/forms/FormField.jsx';
import FormInput from '../../components/forms/FormInput.jsx';
import FormSelect from '../../components/forms/FormSelect.jsx';
import FormTextarea from '../../components/forms/FormTextarea.jsx';
import VerticalForm, { VerticalFormSection } from '../../components/forms/VerticalForm.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import { GST_RATES, PRODUCT_UNITS, ROLES } from '../../config/constants.js';
import { ROUTES } from '../../config/routes.js';
import { useAuth } from '../../hooks/useAuth.js';
import { usePageScope } from '../../hooks/usePageScope.js';
import { useToast } from '../../hooks/useToast.js';
import { customerService } from '../../services/customerService.js';
import { orderService } from '../../services/orderService.js';
import { productService } from '../../services/productService.js';
import { quotationService } from '../../services/quotationService.js';
import { userService } from '../../services/userService.js';
import { formatINR } from '../../utils/formatters.js';
import { calculateQuotationPreviewTotals } from '../../utils/gstCalculator.js';
import './OrderFormPage.css';

const createEmptyLine = () => ({
  productId: null,
  productName: '',
  hsnCode: '',
  description: '',
  quantity: 1,
  unit: 'SET',
  unitPrice: 0,
  discountPercent: 0,
  gstRate: 18
});

export default function OrderFormPage() {
  const { searchParams, navigate, notifySaved, activeCompany, isAllCompaniesMode } =
    usePageScope();
  const initialQuoteId = searchParams.get('quotationId') || '';
  const { user: actor } = useAuth();
  const toast = useToast();

  const isSalesEmployee = actor?.role === ROLES.SALES_EMPLOYEE;

  const [mode, setMode] = useState(initialQuoteId ? 'quotation' : 'quotation');
  const [quotations, setQuotations] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [employees, setEmployees] = useState([]);

  const [selectedQuotationId, setSelectedQuotationId] = useState(initialQuoteId);
  const [customerId, setCustomerId] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [items, setItems] = useState([createEmptyLine()]);
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [remarks, setRemarks] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setLoading(false);
      return;
    }

    let active = true;
    const loadRefs = async () => {
      setLoading(true);
      try {
        const [quoteData, custData, prodData, empList] = await Promise.all([
          quotationService.listQuotations({ page: 1, limit: 150 }).catch(() => ({ items: [] })),
          customerService.listCustomers({ page: 1, limit: 150 }).catch(() => ({ items: [] })),
          productService.listProducts({ page: 1, limit: 150, isActive: 'true' }).catch(() => ({ items: [] })),
          isSalesEmployee
            ? Promise.resolve([])
            : userService.listCompanyEmployees(activeCompany._id).catch(() => [])
        ]);
        if (!active) return;

        const eligibleQuotes = (quoteData.items || []).filter(
          (q) => q.status !== 'REJECTED'
        );
        setQuotations(eligibleQuotes);
        setCustomers(custData.items || []);
        setProducts(prodData.items || []);
        setEmployees(empList || []);

        if (initialQuoteId) {
          const matched = eligibleQuotes.find((q) => q._id === initialQuoteId);
          if (matched) {
            setDeliveryAddress(matched.customerSnapshot?.address || '');
          }
        }
      } catch (err) {
        if (active) toast.error(err.message || 'Unable to load order form references.');
      } finally {
        if (active) setLoading(false);
      }
    };

    loadRefs();
    return () => {
      active = false;
    };
  }, [isAllCompaniesMode, activeCompany?._id, isSalesEmployee, initialQuoteId, toast]);

  const selectedQuotation = useMemo(
    () => quotations.find((q) => String(q._id) === String(selectedQuotationId)) || null,
    [quotations, selectedQuotationId]
  );

  const selectedCustomer = useMemo(
    () => customers.find((c) => String(c._id) === String(customerId)) || null,
    [customers, customerId]
  );

  const directTotals = useMemo(
    () =>
      calculateQuotationPreviewTotals({
        items,
        companyState: activeCompany?.address?.state || '',
        customerState: selectedCustomer?.state || ''
      }),
    [items, activeCompany?.address?.state, selectedCustomer?.state]
  );

  const handleSelectQuotation = (qId) => {
    setSelectedQuotationId(qId);
    const match = quotations.find((q) => String(q._id) === String(qId));
    if (match?.customerSnapshot?.address) {
      setDeliveryAddress(match.customerSnapshot.address);
    }
  };

  const handleSelectCustomer = (cId) => {
    setCustomerId(cId);
    const match = customers.find((c) => String(c._id) === String(cId));
    if (match?.address) {
      setDeliveryAddress([match.address, match.city, match.state].filter(Boolean).join(', '));
    }
  };

  const handleAddCatalogProduct = () => {
    if (!selectedProductId) return;
    const prod = products.find((p) => String(p._id) === String(selectedProductId));
    if (!prod) return;

    const line = {
      productId: prod._id,
      productName: prod.name,
      hsnCode: prod.hsnCode || '',
      description: prod.description || '',
      quantity: 1,
      unit: prod.unit || 'SET',
      unitPrice: Number(prod.basePrice || 0),
      discountPercent: 0,
      gstRate: Number(prod.gstRate ?? 18)
    };

    setItems((prev) => {
      const onlyBlank =
        prev.length === 1 && !prev[0].productName.trim() && Number(prev[0].unitPrice || 0) === 0;
      return onlyBlank ? [line] : [...prev, line];
    });
    setSelectedProductId('');
  };

  const handleItemChange = (index, field, value) => {
    setItems((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (mode === 'quotation') {
      if (!selectedQuotationId) {
        toast.error('Please pick a quotation to confirm as an order.');
        return;
      }
    } else {
      if (!customerId) {
        toast.error('Please select a customer for this direct order.');
        return;
      }
      const validLines = items.filter((it) => it.productName.trim().length > 0);
      if (validLines.length === 0) {
        toast.error('Please add at least one product line item.');
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        expectedDeliveryDate: expectedDeliveryDate || null,
        deliveryAddress: deliveryAddress.trim(),
        remarks: remarks.trim()
      };

      if (!isSalesEmployee && assignedTo) {
        payload.assignedTo = assignedTo;
      }

      if (mode === 'quotation') {
        payload.quotationId = selectedQuotationId;
      } else {
        payload.customerId = customerId;
        payload.items = items
          .filter((it) => it.productName.trim().length > 0)
          .map((it) => ({
            productId: it.productId || null,
            productName: it.productName.trim(),
            hsnCode: String(it.hsnCode || '').trim(),
            description: String(it.description || '').trim(),
            quantity: Number(it.quantity),
            unit: it.unit || 'SET',
            unitPrice: Number(it.unitPrice || 0),
            discountPercent: Number(it.discountPercent || 0),
            gstRate: Number(it.gstRate ?? 18)
          }));
      }

      const created = await orderService.createOrder(payload);
      toast.success(`Order ${created.orderNumber} confirmed!`);
      notifySaved(created);
      navigate(`/orders/${created._id}`);
    } catch (err) {
      toast.error(err.message || 'Unable to confirm order.');
    } finally {
      setSaving(false);
    }
  };

  const quotationOptions = useMemo(
    () =>
      quotations.map((q) => ({
        value: q._id,
        label: `${q.customerSnapshot?.customerName || 'Buyer'} — ${formatINR(q.grandTotal)}`,
        badge: q.customRefNo || q.quotationNumber
      })),
    [quotations]
  );

  const customerOptions = useMemo(
    () => customers.map((c) => ({ value: c._id, label: `${c.customerName} (${c.contactPerson})` })),
    [customers]
  );

  const productOptions = useMemo(
    () =>
      products.map((p) => ({
        value: p._id,
        label: `${p.name} — ${formatINR(p.basePrice)}`,
        badge: p.sku
      })),
    [products]
  );

  const employeeOptions = useMemo(
    () => [
      { value: '', label: 'Assign to Me (Default)' },
      ...employees.map((e) => ({ value: e._id, label: e.name }))
    ],
    [employees]
  );

  if (isAllCompaniesMode) {
    return (
      <div className="order-form-page">
        <PageHeader title="Confirm Order" subtitle="Select a company first" />
        <CompanyScopePrompt moduleName="Order Management" />
      </div>
    );
  }

  if (loading) {
    return <Loader label="Loading order builder..." />;
  }

  const summarySource = mode === 'quotation' && selectedQuotation ? selectedQuotation : null;
  const summaryTotal = summarySource ? summarySource.grandTotal : directTotals.grandTotal;
  const summaryTaxable = summarySource
    ? summarySource.totalTaxableAmount
    : directTotals.totalTaxableAmount;
  const summaryGst = summarySource ? summarySource.totalGst : directTotals.totalGst;
  const summaryBuyer = summarySource
    ? summarySource.customerSnapshot?.customerName
    : selectedCustomer?.customerName;

  return (
    <div className="order-form-page">
      <PageHeader
        title="Confirm New Order"
        subtitle={`Create an order from an Approved Quotation or Direct Sale inside ${
          activeCompany?.name || 'your company'
        }`}
        actions={
          <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(ROUTES.ORDERS)}>
            Back to Orders
          </Button>
        }
      />

      <div className="order-form-workspace">
        <VerticalForm onSubmit={handleSubmit}>
          <VerticalFormSection
            step="01"
            title="Order Source & Buyer Selection"
            description="Convert an existing Quotation automatically or create a Direct Sales Order."
          >
            <div className="order-mode-tabs" role="group" aria-label="Order source mode">
              <button
                type="button"
                className={`order-mode-tab ${mode === 'quotation' ? 'is-active' : ''}`}
                onClick={() => setMode('quotation')}
              >
                <FileText size={15} />
                <span>From Quotation</span>
              </button>
              <button
                type="button"
                className={`order-mode-tab ${mode === 'direct' ? 'is-active' : ''}`}
                onClick={() => setMode('direct')}
              >
                <PackageCheck size={15} />
                <span>Direct Sales Order</span>
              </button>
            </div>

            {mode === 'quotation' ? (
              <FormSelect
                name="quotationId"
                label="Select Quotation"
                icon={FileText}
                value={selectedQuotationId}
                onChange={(e) => handleSelectQuotation(e.target.value)}
                options={quotationOptions}
                placeholder="Pick an approved or active quotation..."
                required
                helperText="Items, pricing, and GST totals copy automatically and mark the quote as Accepted."
              />
            ) : (
              <FormSelect
                name="customerId"
                label="Select Customer"
                icon={Building2}
                value={customerId}
                onChange={(e) => handleSelectCustomer(e.target.value)}
                options={customerOptions}
                placeholder="Choose buyer from directory..."
                required
              />
            )}
          </VerticalFormSection>

          {mode === 'direct' && (
            <VerticalFormSection
              step="02"
              title="Order Line Items"
              description="Add catalog SKUs or custom machine items."
            >
              <div className="order-catalog-bar">
                <div className="order-catalog-select">
                  <GlassSelect
                    icon={Box}
                    value={selectedProductId}
                    onChange={setSelectedProductId}
                    options={productOptions}
                    placeholder="Pick catalog product..."
                    fullWidth
                  />
                </div>
                <Button variant="secondary" icon={FilePlus2} onClick={handleAddCatalogProduct}>
                  Add Product
                </Button>
                <Button
                  variant="ghost"
                  icon={Plus}
                  onClick={() => setItems((prev) => [...prev, createEmptyLine()])}
                >
                  Custom
                </Button>
              </div>

              <div className="order-items-stack">
                {items.map((row, idx) => (
                  <div key={idx} className="order-item-row-card">
                    <div className="order-item-row-top">
                      <span>Item #{idx + 1}</span>
                      {items.length > 1 && (
                        <button
                          type="button"
                          className="order-item-remove"
                          onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>

                    <FormInput
                      name={`o-name-${idx}`}
                      label="Product Name"
                      value={row.productName}
                      onChange={(e) => handleItemChange(idx, 'productName', e.target.value)}
                      required
                    />

                    <div className="order-item-nums">
                      <FormInput
                        name={`o-qty-${idx}`}
                        label="Qty"
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={row.quantity}
                        onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                      />
                      <FormSelect
                        name={`o-unit-${idx}`}
                        label="Unit"
                        value={row.unit}
                        onChange={(e) => handleItemChange(idx, 'unit', e.target.value)}
                        options={PRODUCT_UNITS}
                        required
                      />
                      <FormInput
                        name={`o-rate-${idx}`}
                        label="Rate (INR)"
                        type="number"
                        min="0"
                        step="0.01"
                        value={row.unitPrice}
                        onChange={(e) => handleItemChange(idx, 'unitPrice', e.target.value)}
                      />
                      <FormSelect
                        name={`o-gst-${idx}`}
                        label="GST %"
                        value={String(row.gstRate ?? 18)}
                        onChange={(e) => handleItemChange(idx, 'gstRate', Number(e.target.value))}
                        options={GST_RATES}
                        required
                      />
                    </div>
                  </div>
                ))}
              </div>
            </VerticalFormSection>
          )}

          <VerticalFormSection
            step={mode === 'direct' ? '03' : '02'}
            title="Delivery Schedule & Ownership"
            description="Set dispatch address, expected delivery target, and account owner."
          >
            <FormField label="Expected Delivery Date" htmlFor="ord-delivery-date">
              <input
                id="ord-delivery-date"
                type="date"
                value={expectedDeliveryDate}
                onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                className="order-date-input"
              />
            </FormField>

            <FormTextarea
              name="deliveryAddress"
              label="Delivery / Dispatch Address"
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              placeholder="Factory / shipping destination address"
              rows={2}
            />

            {!isSalesEmployee && (
              <FormSelect
                name="assignedTo"
                label="Order Owner (Executive)"
                icon={UserCheck}
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                options={employeeOptions}
              />
            )}

            <FormTextarea
              name="remarks"
              label="Production / Dispatch Remarks"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Advance PO reference, packaging preference, or special dispatch instructions"
              rows={3}
            />
          </VerticalFormSection>

          <div className="order-form-submit-bar">
            <Button variant="secondary" onClick={() => navigate(ROUTES.ORDERS)}>
              Cancel
            </Button>
            <Button type="submit" icon={CheckCircle2} loading={saving}>
              Confirm Order
            </Button>
          </div>
        </VerticalForm>

        {/* Right Sticky Order Summary Card */}
        <aside className="order-summary-aside" aria-label="Order confirmation summary">
          <div className="order-summary-card">
            <span className="order-summary-kicker">Order Summary</span>
            <h3>{summaryBuyer || 'Select Buyer / Quote'}</h3>
            {summarySource && (
              <span className="order-summary-ref">
                Ref: {summarySource.customRefNo || summarySource.quotationNumber}
              </span>
            )}

            <div className="order-summary-breakdown">
              <div>
                <span>Line Items</span>
                <strong>
                  {summarySource ? summarySource.items?.length || 0 : items.length}
                </strong>
              </div>
              <div>
                <span>Taxable Total</span>
                <strong>{formatINR(summaryTaxable)}</strong>
              </div>
              <div>
                <span>Total GST</span>
                <strong>{formatINR(summaryGst)}</strong>
              </div>
              <div className="is-grand">
                <span>Order Total</span>
                <strong>{formatINR(summaryTotal)}</strong>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

