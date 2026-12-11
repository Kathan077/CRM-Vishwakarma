import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Building2,
  Edit3,
  Eye,
  Mail,
  MapPin,
  Phone,
  Plus,
  RefreshCw
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import Card from '../../components/common/Card.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import Loader from '../../components/common/Loader.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import { ROUTES } from '../../config/routes.js';
import { useCompany } from '../../hooks/useCompany.js';
import { useToast } from '../../hooks/useToast.js';
import { companyService } from '../../services/companyService.js';
import { resolveAssetUrl } from '../../utils/formatters.js';
import './CompanyListPage.css';

const MAX_COMPANIES = 3;

export default function CompanyListPage() {
  const navigate = useNavigate();
  const { switchCompany } = useCompany();
  const toast = useToast();

  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadCompanies = useCallback(async () => {
    setLoading(true);
    try {
      const list = await companyService.listCompanies();
      setCompanies(list);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load companies');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadCompanies();
  }, [loadCompanies]);

  const handleOpenDashboard = (companyId) => {
    switchCompany(companyId);
    navigate(ROUTES.HOME);
  };

  if (loading) return <Loader label="Loading companies..." />;

  return (
    <div className="section-stack">
      <PageHeader
        title="Companies Management"
        subtitle={`${companies.length} of ${MAX_COMPANIES} isolated company environments configured`}
        actions={
          <>
            <Button variant="secondary" icon={RefreshCw} onClick={loadCompanies}>
              Refresh
            </Button>
            {companies.length < MAX_COMPANIES && (
              <Button
                variant="primary"
                icon={Plus}
                onClick={() => navigate(ROUTES.COMPANIES_NEW)}
              >
                Add Company
              </Button>
            )}
          </>
        }
      />

      {companies.length === 0 ? (
        <Card>
          <EmptyState
            icon={Building2}
            title="No companies configured"
            description="Create your first company environment to manage leads, customers, and GST quotations."
            action={
              <Button
                variant="primary"
                icon={Plus}
                onClick={() => navigate(ROUTES.COMPANIES_NEW)}
              >
                Add Company
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="company-cards-grid">
          {companies.map((company) => {
            const logoUrl = resolveAssetUrl(company.logoPath);
            const location = [company.address?.city, company.address?.state]
              .filter(Boolean)
              .join(', ');

            return (
              <article key={company._id} className="company-card">
                <div className="company-card-top">
                  <div className="company-card-identity">
                    <div className="company-logo-box">
                      {logoUrl ? (
                        <img
                          src={logoUrl}
                          alt={company.name}
                          className="company-logo-thumb"
                        />
                      ) : (
                        <span className="company-logo-fallback">
                          {company.codePrefix}
                        </span>
                      )}
                    </div>
                    <div>
                      <div className="company-badges-row">
                        <span className="company-prefix-pill">{company.codePrefix}</span>
                        <span
                          className={`company-state-pill ${
                            company.isActive ? 'is-active' : 'is-inactive'
                          }`}
                        >
                          {company.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <h2 className="company-card-name">{company.name}</h2>
                      <p className="company-card-gst">GSTIN: {company.gstNumber}</p>
                    </div>
                  </div>
                </div>

                <div className="company-card-details">
                  <div className="company-detail-row">
                    <MapPin size={14} />
                    <span>{location || 'Address not set'}</span>
                  </div>
                  <div className="company-detail-row">
                    <Phone size={14} />
                    <span>{company.phone || 'No phone number'}</span>
                  </div>
                  <div className="company-detail-row">
                    <Mail size={14} />
                    <span>{company.email || 'No email configured'}</span>
                  </div>
                </div>

                <div className="company-card-db-meta">
                  <span>{company.sharedGroup ? 'Shared CRM DB:' : 'Isolated DB:'}</span>
                  <code>{company.dataDbName || company.dbName}</code>
                </div>

                <div className="company-card-actions">
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={Eye}
                    onClick={() => navigate(`/companies/${company._id}`)}
                  >
                    Details
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={Edit3}
                    onClick={() => navigate(`/companies/${company._id}/edit`)}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    icon={ArrowUpRight}
                    onClick={() => handleOpenDashboard(company._id)}
                  >
                    Dashboard
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

