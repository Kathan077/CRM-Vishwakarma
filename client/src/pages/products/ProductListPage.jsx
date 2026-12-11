import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Box,
  Pencil,
  Plus,
  RotateCcw,
  Trash2
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import CompanyScopePrompt from '../../components/common/CompanyScopePrompt.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import GlassSelect from '../../components/common/GlassSelect.jsx';
import Loader from '../../components/common/Loader.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import SearchBar from '../../components/common/SearchBar.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import PermissionGate from '../../components/layout/PermissionGate.jsx';
import { MODULES } from '../../config/permissions.js';
import { ROUTES } from '../../config/routes.js';
import { useCompany } from '../../hooks/useCompany.js';
import { useDebounce } from '../../hooks/useDebounce.js';
import { usePermission } from '../../hooks/usePermission.js';
import { useToast } from '../../hooks/useToast.js';
import { productService } from '../../services/productService.js';
import { formatINR } from '../../utils/formatters.js';
import './ProductListPage.css';

export default function ProductListPage() {
  const navigate = useNavigate();
  const { activeCompany, isAllCompaniesMode } = useCompany();
  const { can } = usePermission();
  const toast = useToast();

  const canDelete = can(MODULES.PRODUCTS, 'delete');

  const [products, setProducts] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 350);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter, activeCompany?._id]);

  const fetchProducts = useCallback(async () => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setProducts([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const params = { page, limit: 15 };
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      if (statusFilter !== '') params.isActive = statusFilter;

      const data = await productService.listProducts(params);
      setProducts(data.items);
      setMeta(data.meta || { total: 0, page: 1, limit: 15, totalPages: 1 });
    } catch (err) {
      toast.error(err.message || 'Unable to load products.');
    } finally {
      setLoading(false);
    }
  }, [isAllCompaniesMode, activeCompany?._id, page, debouncedSearch, statusFilter, toast]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await productService.deleteProduct(deleteTarget._id);
      toast.success(`Product "${deleteTarget.name}" deleted.`);
      setDeleteTarget(null);
      fetchProducts();
    } catch (err) {
      toast.error(err.message || 'Unable to delete product.');
    } finally {
      setDeleting(false);
    }
  };

  const statusOptions = [
    { value: '', label: 'All Statuses' },
    { value: 'true', label: 'Active Only', dotColor: '#10b981' },
    { value: 'false', label: 'Inactive Only', dotColor: '#f43f5e' }
  ];

  const hasFilters = Boolean(debouncedSearch.trim() || statusFilter !== '');

  const clearFilters = () => {
    setSearchInput('');
    setStatusFilter('');
    setPage(1);
  };

  return (
    <div className="products-page">
      <PageHeader
        title="Product Catalog"
        subtitle={
          isAllCompaniesMode
            ? 'SKU pricing, HSN codes & GST rates across companies'
            : `Manage items, pricing, HSN codes & GST slabs inside ${activeCompany?.name || 'your company'}`
        }
        actions={
          !isAllCompaniesMode && (
            <PermissionGate module={MODULES.PRODUCTS} action="add">
              <Button icon={Plus} onClick={() => navigate(ROUTES.PRODUCTS_NEW)}>
                Add Product
              </Button>
            </PermissionGate>
          )
        }
      />

      {isAllCompaniesMode ? (
        <CompanyScopePrompt
          moduleName="Product Catalog"
          description="Each company maintains its own SKU catalog, HSN codes, and pricing. Select a company below."
        />
      ) : (
        <>
          <section className="products-toolbar-card" aria-label="Filter products">
            <div className="products-toolbar-search">
              <SearchBar
                value={searchInput}
                onChange={setSearchInput}
                placeholder="Search by product name, SKU code, HSN, or specification..."
              />
            </div>

            <span className="products-toolbar-divider" aria-hidden="true" />

            <div className="products-toolbar-filters">
              <GlassSelect
                icon={Activity}
                value={statusFilter}
                onChange={setStatusFilter}
                options={statusOptions}
                align="right"
                ariaLabel="Filter by product status"
              />

              {hasFilters ? (
                <button type="button" className="products-reset-pill" onClick={clearFilters}>
                  <RotateCcw size={13} />
                  <span>Reset</span>
                </button>
              ) : (
                <span className="products-count-badge">
                  {meta.total} {meta.total === 1 ? 'product' : 'products'}
                </span>
              )}
            </div>
          </section>

          <section className="products-table-card">
            {loading ? (
              <div className="products-loader-wrap">
                <Loader label="Loading product catalog..." />
              </div>
            ) : products.length === 0 ? (
              <EmptyState
                icon={Box}
                title={hasFilters ? 'No matching products found' : 'No products added yet'}
                description={
                  hasFilters
                    ? 'Try clearing your search or status filter.'
                    : 'Add SKUs with base pricing and GST percentages so sales executives can generate instant quotations.'
                }
                action={
                  hasFilters ? (
                    <Button variant="secondary" onClick={clearFilters}>
                      Clear Filters
                    </Button>
                  ) : (
                    <PermissionGate module={MODULES.PRODUCTS} action="add">
                      <Button icon={Plus} onClick={() => navigate(ROUTES.PRODUCTS_NEW)}>
                        Add First Product
                      </Button>
                    </PermissionGate>
                  )
                }
              />
            ) : (
              <>
                <div className="products-table-scroll">
                  <table className="products-table">
                    <thead>
                      <tr>
                        <th>Product & Specification</th>
                        <th>SKU / HSN</th>
                        <th>Unit</th>
                        <th>Base Rate</th>
                        <th>GST Slab</th>
                        <th>Status</th>
                        <th className="products-col-actions">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {products.map((p) => {
                        const base = Number(p.basePrice || 0);
                        const gst = Number(p.gstRate || 0);
                        const inclGst = base + (base * gst) / 100;

                        return (
                          <tr key={p._id} className={!p.isActive ? 'is-inactive-row' : ''}>
                            <td>
                              <div className="product-name-cell">
                                <strong>{p.name}</strong>
                                {p.description && (
                                  <span className="product-desc-sub">{p.description}</span>
                                )}
                              </div>
                            </td>

                            <td>
                              <div className="product-codes-cell">
                                <span className="product-sku-chip">{p.sku}</span>
                                {p.hsnCode && (
                                  <span className="product-hsn-chip">HSN {p.hsnCode}</span>
                                )}
                              </div>
                            </td>

                            <td>
                              <span className="product-unit-pill">{p.unit || 'Pcs'}</span>
                            </td>

                            <td>
                              <div className="product-price-cell">
                                <strong>{formatINR(base)}</strong>
                                <span>Incl. GST: {formatINR(inclGst)}</span>
                              </div>
                            </td>

                            <td>
                              <span className="product-gst-pill">{gst}% GST</span>
                            </td>

                            <td>
                              <span
                                className={`product-status-pill ${
                                  p.isActive ? 'is-active' : 'is-inactive'
                                }`}
                              >
                                <span className="product-status-dot" />
                                <span>{p.isActive ? 'Active' : 'Inactive'}</span>
                              </span>
                            </td>

                            <td className="products-col-actions">
                              <div className="product-row-actions">
                                <PermissionGate module={MODULES.PRODUCTS} action="edit">
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    icon={Pencil}
                                    onClick={() => navigate(`/products/${p._id}/edit`)}
                                  >
                                    Edit
                                  </Button>
                                </PermissionGate>
                                {canDelete && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    icon={Trash2}
                                    className="product-delete-btn"
                                    onClick={() => setDeleteTarget(p)}
                                    aria-label={`Delete ${p.name}`}
                                  />
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="products-pagination-wrap">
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.name}"?`}
        message="This product will be removed from the catalog. Existing quotations and orders retain their item snapshot."
        confirmLabel="Delete Product"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
}

