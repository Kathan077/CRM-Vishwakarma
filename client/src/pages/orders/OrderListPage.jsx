import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Calendar,
  Eye,
  FileText,
  PackageCheck,
  Plus,
  RotateCcw,
  UserCheck
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import CompanyScopePrompt from '../../components/common/CompanyScopePrompt.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import GlassSelect from '../../components/common/GlassSelect.jsx';
import Loader from '../../components/common/Loader.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import SearchBar from '../../components/common/SearchBar.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import PermissionGate from '../../components/layout/PermissionGate.jsx';
import { ORDER_STATUSES, ORDER_STATUS_META, ROLES } from '../../config/constants.js';
import { MODULES } from '../../config/permissions.js';
import { ROUTES } from '../../config/routes.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useCompany } from '../../hooks/useCompany.js';
import { useDebounce } from '../../hooks/useDebounce.js';
import { useToast } from '../../hooks/useToast.js';
import { orderService } from '../../services/orderService.js';
import { userService } from '../../services/userService.js';
import { formatDate, formatINR } from '../../utils/formatters.js';
import './OrderListPage.css';

export default function OrderListPage() {
  const navigate = useNavigate();
  const { user: actor } = useAuth();
  const { activeCompany, isAllCompaniesMode } = useCompany();
  const toast = useToast();

  const isSalesEmployee = actor?.role === ROLES.SALES_EMPLOYEE;

  const [orders, setOrders] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState([]);

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 350);
  const [statusFilter, setStatusFilter] = useState('');
  const [assignedFilter, setAssignedFilter] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (isAllCompaniesMode || !activeCompany?._id || isSalesEmployee) {
      setEmployees([]);
      return;
    }

    let active = true;
    userService
      .listCompanyEmployees(activeCompany._id)
      .then((list) => {
        if (active) setEmployees(list || []);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [activeCompany?._id, isAllCompaniesMode, isSalesEmployee]);

  useEffect(() => {
    setPage(1);
    setAssignedFilter('');
  }, [activeCompany?._id]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter, assignedFilter]);

  const fetchOrders = useCallback(async () => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setOrders([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const params = { page, limit: 15 };
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      if (statusFilter) params.orderStatus = statusFilter;
      if (!isSalesEmployee && assignedFilter) params.assignedTo = assignedFilter;

      const data = await orderService.listOrders(params);
      setOrders(data.items);
      setMeta(data.meta || { total: 0, page: 1, limit: 15, totalPages: 1 });
    } catch (err) {
      toast.error(err.message || 'Unable to load confirmed orders.');
    } finally {
      setLoading(false);
    }
  }, [
    isAllCompaniesMode,
    activeCompany?._id,
    page,
    debouncedSearch,
    statusFilter,
    isSalesEmployee,
    assignedFilter,
    toast
  ]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const statusOptions = useMemo(
    () => [
      { value: '', label: 'All Order Stages' },
      ...ORDER_STATUSES.map((st) => ({
        value: st,
        label: ORDER_STATUS_META[st]?.label || st,
        dotColor: ORDER_STATUS_META[st]?.dotColor
      }))
    ],
    []
  );

  const employeeOptions = useMemo(
    () => [
      { value: '', label: 'All Executives' },
      ...employees.map((e) => ({ value: e._id, label: e.name }))
    ],
    [employees]
  );

  const hasFilters = Boolean(debouncedSearch.trim() || statusFilter || assignedFilter);

  const clearFilters = () => {
    setSearchInput('');
    setStatusFilter('');
    setAssignedFilter('');
    setPage(1);
  };

  return (
    <div className="orders-page">
      <PageHeader
        title="Order Management"
        subtitle={
          isAllCompaniesMode
            ? 'Confirmed sales orders, production & dispatch progress'
            : `Track production, dispatch & deliveries inside ${activeCompany?.name || 'your company'}`
        }
        actions={
          !isAllCompaniesMode && (
            <PermissionGate module={MODULES.ORDERS} action="add">
              <Button icon={Plus} onClick={() => navigate(ROUTES.ORDERS_NEW)}>
                Confirm Order
              </Button>
            </PermissionGate>
          )
        }
      />

      {isAllCompaniesMode ? (
        <CompanyScopePrompt
          moduleName="Order Management"
          description="Confirmed orders, manufacturing schedules, and dispatches belong to each company's isolated database. Pick a company below."
        />
      ) : (
        <>
          <section className="orders-toolbar-card" aria-label="Filter orders">
            <div className="orders-toolbar-search">
              <SearchBar
                value={searchInput}
                onChange={setSearchInput}
                placeholder="Search order #, delivery address, or remarks..."
              />
            </div>

            <span className="orders-toolbar-divider" aria-hidden="true" />

            <div className="orders-toolbar-filters">
              <GlassSelect
                icon={Activity}
                value={statusFilter}
                onChange={setStatusFilter}
                options={statusOptions}
                ariaLabel="Filter by order stage"
              />

              {!isSalesEmployee && (
                <GlassSelect
                  icon={UserCheck}
                  value={assignedFilter}
                  onChange={setAssignedFilter}
                  options={employeeOptions}
                  align="right"
                  ariaLabel="Filter by executive"
                />
              )}

              {hasFilters ? (
                <button type="button" className="orders-reset-pill" onClick={clearFilters}>
                  <RotateCcw size={13} />
                  <span>Reset</span>
                </button>
              ) : (
                <span className="orders-count-badge">
                  {meta.total} {meta.total === 1 ? 'order' : 'orders'}
                </span>
              )}
            </div>
          </section>

          <section className="orders-table-card">
            {loading ? (
              <div className="orders-loader-wrap">
                <Loader label="Loading confirmed orders..." />
              </div>
            ) : orders.length === 0 ? (
              <EmptyState
                icon={PackageCheck}
                title={hasFilters ? 'No matching orders found' : 'No orders confirmed yet'}
                description={
                  hasFilters
                    ? 'Clear your search or stage filter to see all orders.'
                    : 'Convert an approved Quotation or create a Direct Sales Order to track production & dispatch.'
                }
                action={
                  hasFilters ? (
                    <Button variant="secondary" onClick={clearFilters}>
                      Clear Filters
                    </Button>
                  ) : (
                    <PermissionGate module={MODULES.ORDERS} action="add">
                      <Button icon={Plus} onClick={() => navigate(ROUTES.ORDERS_NEW)}>
                        Confirm First Order
                      </Button>
                    </PermissionGate>
                  )
                }
              />
            ) : (
              <>
                <div className="orders-table-scroll">
                  <table className="orders-table">
                    <thead>
                      <tr>
                        <th>Order No. &amp; Ref</th>
                        <th>Customer</th>
                        <th>Amount</th>
                        <th>Delivery Target</th>
                        <th>Fulfillment Stage</th>
                        <th>Owner</th>
                        <th className="orders-col-actions">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map((ord) => {
                        const statusMeta =
                          ORDER_STATUS_META[ord.orderStatus] || ORDER_STATUS_META.CONFIRMED;
                        const cust =
                          ord.customerId && typeof ord.customerId === 'object'
                            ? ord.customerId
                            : null;
                        const quote =
                          ord.quotationId && typeof ord.quotationId === 'object'
                            ? ord.quotationId
                            : null;

                        return (
                          <tr key={ord._id}>
                            <td>
                              <div className="order-ref-cell">
                                <button
                                  type="button"
                                  className="order-num-link"
                                  onClick={() => navigate(`/orders/${ord._id}`)}
                                >
                                  {ord.orderNumber}
                                </button>
                                <div className="order-sub-row">
                                  <span>{formatDate(ord.createdAt)}</span>
                                  {quote && (
                                    <button
                                      type="button"
                                      className="order-quote-chip"
                                      onClick={() => navigate(`/quotations/${quote._id}`)}
                                    >
                                      <FileText size={10} />
                                      {quote.quotationNumber}
                                    </button>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td>
                              <div className="order-buyer-cell">
                                <strong>{cust?.customerName || 'Customer'}</strong>
                                <span>
                                  {cust?.contactPerson} · {cust?.mobileNumber}
                                </span>
                              </div>
                            </td>

                            <td>
                              <div className="order-amount-cell">
                                <strong>{formatINR(ord.grandTotal)}</strong>
                                <span>{ord.items?.length || 0} items</span>
                              </div>
                            </td>

                            <td>
                              <span className="order-date-chip">
                                <Calendar size={12} />
                                {ord.expectedDeliveryDate
                                  ? formatDate(ord.expectedDeliveryDate)
                                  : 'Not scheduled'}
                              </span>
                            </td>

                            <td>
                              <span className={`order-status-pill ${statusMeta.cls}`}>
                                <span className="order-status-dot" />
                                <span>{statusMeta.label}</span>
                              </span>
                            </td>

                            <td>
                              <span className="order-owner-pill">
                                {ord.assignedToUser?.name || 'Team'}
                              </span>
                            </td>

                            <td className="orders-col-actions">
                              <Button
                                variant="secondary"
                                size="sm"
                                icon={Eye}
                                onClick={() => navigate(`/orders/${ord._id}`)}
                              >
                                Track
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="orders-pagination-wrap">
                  <Pagination
                    page={meta.page}
                    totalPages={meta.totalPages}
                    total={meta.total}
                    limit={meta.limit}
                    onPageChange={setPage}
                  />
                </div>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}

