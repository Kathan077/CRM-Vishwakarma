import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Calendar,
  FileText,
  MapPin,
  Phone,
  Save,
  Target,
  UserCheck
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import CompanyScopePrompt from '../../components/common/CompanyScopePrompt.jsx';
import GlassSelect from '../../components/common/GlassSelect.jsx';
import Loader from '../../components/common/Loader.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import { ORDER_STATUSES, ORDER_STATUS_META } from '../../config/constants.js';
import { MODULES } from '../../config/permissions.js';
import { ROUTES } from '../../config/routes.js';
import { usePageScope } from '../../hooks/usePageScope.js';
import { usePermission } from '../../hooks/usePermission.js';
import { useToast } from '../../hooks/useToast.js';
import { orderService } from '../../services/orderService.js';
import { formatDate, formatINR } from '../../utils/formatters.js';
import './OrderDetailPage.css';

const PROGRESS_STAGES = [
  'CONFIRMED',
  'IN_PRODUCTION',
  'READY_FOR_DISPATCH',
  'DISPATCHED',
  'DELIVERED'
];

export default function OrderDetailPage() {
  const { params, navigate, notifySaved, activeCompany, isAllCompaniesMode } = usePageScope();
  const { id } = params;
  const { can } = usePermission();
  const toast = useToast();

  const canEdit = can(MODULES.ORDERS, 'edit');

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  const [nextStatus, setNextStatus] = useState('CONFIRMED');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');
  const [remarks, setRemarks] = useState('');
  const [updating, setUpdating] = useState(false);

  const fetchOrder = useCallback(async () => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const data = await orderService.getOrder(id);
      setOrder(data);
      setNextStatus(data.orderStatus || 'CONFIRMED');
      setExpectedDeliveryDate(
        data.expectedDeliveryDate ? new Date(data.expectedDeliveryDate).toISOString().slice(0, 10) : ''
      );
      setRemarks(data.remarks || '');
    } catch (err) {
      toast.error(err.message || 'Unable to load order details.');
      navigate(ROUTES.ORDERS, { replace: true });
    } finally {
      setLoading(false);
    }
  }, [isAllCompaniesMode, activeCompany?._id, id, navigate, toast]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    if (!canEdit) return;
    setUpdating(true);
    try {
      const updated = await orderService.updateOrderStatus(id, {
        orderStatus: nextStatus,
        expectedDeliveryDate: expectedDeliveryDate || null,
        remarks: remarks.trim()
      });
      setOrder(updated);
      notifySaved(updated);
      toast.success(
        `Order updated to "${ORDER_STATUS_META[nextStatus]?.label || nextStatus}".`
      );
    } catch (err) {
      toast.error(err.message || 'Unable to update order status.');
    } finally {
      setUpdating(false);
    }
  };

  const statusOptions = useMemo(
    () =>
      ORDER_STATUSES.map((st) => ({
        value: st,
        label: ORDER_STATUS_META[st]?.label || st,
        dotColor: ORDER_STATUS_META[st]?.dotColor
      })),
    []
  );

  if (isAllCompaniesMode) {
    return (
      <div className="odetail-page">
        <PageHeader title="Order Details" subtitle="Select a company to view orders" />
        <CompanyScopePrompt moduleName="Order Management" />
      </div>
    );
  }

  if (loading || !order) {
    return <Loader label="Loading order details..." />;
  }

  const cust = order.customerId && typeof order.customerId === 'object' ? order.customerId : null;
  const quote =
    order.quotationId && typeof order.quotationId === 'object' ? order.quotationId : null;
  const lead = order.leadId && typeof order.leadId === 'object' ? order.leadId : null;
  const statusMeta = ORDER_STATUS_META[order.orderStatus] || ORDER_STATUS_META.CONFIRMED;
  const activeStageIdx = PROGRESS_STAGES.indexOf(order.orderStatus);

  return (
    <div className="odetail-page">
      <PageHeader
        title={`${order.orderNumber} — ${cust?.customerName || 'Order'}`}
        subtitle={`Order fulfillment & dispatch inside ${activeCompany?.name || 'your company'}`}
        actions={
          <div className="odetail-header-actions">
            {cust && (
              <Button
                variant="secondary"
                icon={Building2}
                onClick={() => navigate(`/customers/${cust._id}`)}
              >
                Customer 360°
              </Button>
            )}
            {quote && (
              <Button
                variant="secondary"
                icon={FileText}
                onClick={() => navigate(`/quotations/${quote._id}`)}
              >
                View Quotation
              </Button>
            )}
            <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(ROUTES.ORDERS)}>
              Back to Orders
            </Button>
          </div>
        }
      />

      {/* Order Hero & Production Stepper */}
      <section className="odetail-hero-card">
        <div className="odetail-hero-top">
          <div className="odetail-badges">
            <span className="odetail-code">{order.orderNumber}</span>
            <span className={`odetail-status-pill ${statusMeta.cls}`}>
              <span className="odetail-status-dot" />
              <span>{statusMeta.label}</span>
            </span>
            {lead && (
              <button
                type="button"
                className="odetail-ref-btn"
                onClick={() => navigate(`/leads/${lead._id}`)}
              >
                <Target size={12} />
                {lead.leadNumber}
              </button>
            )}
          </div>

          <div className="odetail-total-pill">Total: {formatINR(order.grandTotal)}</div>
        </div>

        <div className="odetail-meta-grid">
          {cust && (
            <span>
              <Phone size={14} />
              <span>
                {cust.contactPerson} · {cust.mobileNumber}
              </span>
            </span>
          )}
          <span>
            <Calendar size={14} />
            <span>
              Expected Delivery:{' '}
              <strong>
                {order.expectedDeliveryDate
                  ? formatDate(order.expectedDeliveryDate)
                  : 'Not scheduled'}
              </strong>
            </span>
          </span>
          <span>
            <UserCheck size={14} />
            <span>
              Owner: <strong>{order.assignedToUser?.name || order.createdByUser?.name || 'Team'}</strong>
            </span>
          </span>
          {order.deliveryAddress && (
            <span>
              <MapPin size={14} />
              <span>{order.deliveryAddress}</span>
            </span>
          )}
        </div>

        {/* Fulfillment Progress Bar */}
        {order.orderStatus !== 'CANCELLED' && (
          <div className="odetail-progress-track">
            {PROGRESS_STAGES.map((stage, idx) => {
              const isCurrent = stage === order.orderStatus;
              const isDone = activeStageIdx > idx;
              return (
                <div
                  key={stage}
                  className={`odetail-step ${isCurrent ? 'is-current' : ''} ${
                    isDone ? 'is-done' : ''
                  }`}
                >
                  <span className="odetail-step-num">{idx + 1}</span>
                  <span>{ORDER_STATUS_META[stage]?.label || stage}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="odetail-grid">
        {/* Status Control Panel */}
        {canEdit && (
          <form className="odetail-control-card" onSubmit={handleStatusUpdate}>
            <h3>Update Fulfillment Stage</h3>
            <p>Move order across production, dispatch, and final delivery.</p>

            <label className="odetail-field-lbl">Order Stage</label>
            <GlassSelect
              value={nextStatus}
              onChange={setNextStatus}
              options={statusOptions}
              fullWidth
              ariaLabel="Update order stage"
            />

            <label className="odetail-field-lbl" htmlFor="od-delivery">
              Expected Delivery Date
            </label>
            <input
              id="od-delivery"
              type="date"
              value={expectedDeliveryDate}
              onChange={(e) => setExpectedDeliveryDate(e.target.value)}
              className="odetail-input"
            />

            <label className="odetail-field-lbl" htmlFor="od-remarks">
              Dispatch / Production Remarks
            </label>
            <textarea
              id="od-remarks"
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="odetail-textarea"
              placeholder="Transport docket, batch info, or dispatch notes..."
            />

            <Button type="submit" icon={Save} loading={updating}>
              Update Order Status
            </Button>
          </form>
        )}

        {/* Order Line Items Card */}
        <section className="odetail-items-card">
          <h3>Confirmed Items ({order.items?.length || 0})</h3>

          <div className="odetail-table-scroll">
            <table className="odetail-items-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Product / Specs</th>
                  <th>Qty</th>
                  <th className="is-num">Rate</th>
                  <th className="is-num">Line Total</th>
                </tr>
              </thead>
              <tbody>
                {(order.items || []).map((item, idx) => (
                  <tr key={idx}>
                    <td>{String(idx + 1).padStart(2, '0')}</td>
                    <td>
                      <div className="odetail-item-name">
                        <strong>{item.productName}</strong>
                        {item.hsnCode && <span>HSN: {item.hsnCode}</span>}
                        {item.description && <p>{item.description}</p>}
                      </div>
                    </td>
                    <td>
                      {item.quantity} {item.unit || 'SET'}
                    </td>
                    <td className="is-num">{formatINR(item.unitPrice)}</td>
                    <td className="is-num">
                      <strong>{formatINR(item.lineTotal ?? item.taxableAmount)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <footer className="odetail-totals-footer">
            <div>
              <span>Taxable Subtotal</span>
              <strong>{formatINR(order.subtotal)}</strong>
            </div>
            <div>
              <span>Total GST</span>
              <strong>{formatINR(order.totalGst)}</strong>
            </div>
            <div className="is-grand">
              <span>Order Grand Total</span>
              <strong>{formatINR(order.grandTotal)}</strong>
            </div>
          </footer>
        </section>
      </div>
    </div>
  );
}

