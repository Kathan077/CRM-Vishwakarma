import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Building2, Edit3 } from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import Card from '../../components/common/Card.jsx';
import Loader from '../../components/common/Loader.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import { ROUTES } from '../../config/routes.js';
import { useCompany } from '../../hooks/useCompany.js';
import { useToast } from '../../hooks/useToast.js';
import { companyService } from '../../services/companyService.js';
import { formatDate, resolveAssetUrl } from '../../utils/formatters.js';
import './CompanyDetailPage.css';

export default function CompanyDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { switchCompany } = useCompany();
  const toast = useToast();

  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await companyService.getCompany(id);
        if (active) setCompany(res);
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to load company details');
        navigate(ROUTES.COMPANIES);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [id, navigate, toast]);

  if (loading) return <Loader label="Loading company profile..." />;
  if (!company) return null;

  const logoUrl = resolveAssetUrl(company.logoPath);
  const fullAddress = [
    company.address?.street,
    company.address?.city,
    company.address?.state,
    company.address?.pincode
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="section-stack">
      <PageHeader
        title={company.name}
        subtitle={`GSTIN: ${company.gstNumber} • Prefix: ${company.codePrefix}`}
        actions={
          <>
            <Button
              variant="secondary"
              icon={ArrowLeft}
              onClick={() => navigate(ROUTES.COMPANIES)}
            >
              Back
            </Button>
            <Button
              variant="secondary"
              icon={Edit3}
              onClick={() => navigate(`/companies/${company._id}/edit`)}
            >
              Edit Configuration
            </Button>
            <Button
              variant="primary"
              icon={ArrowUpRight}
              onClick={() => {
                switchCompany(company._id);
                navigate(ROUTES.HOME);
              }}
            >
              Open Dashboard
            </Button>
          </>
        }
      />

      <section className="page-grid-2">
        <Card title="Business & GST Profile">
          <div className="company-detail-profile">
            <div className="company-detail-logo-wrap">
              {logoUrl ? (
                <img src={logoUrl} alt={company.name} className="company-detail-logo" />
              ) : (
                <Building2 size={28} />
              )}
            </div>
            <dl className="company-dl">
              <div>
                <dt>Company Name</dt>
                <dd>{company.name}</dd>
              </div>
              <div>
                <dt>GSTIN</dt>
                <dd>{company.gstNumber}</dd>
              </div>
              <div>
                <dt>Document Prefix</dt>
                <dd>{company.codePrefix}</dd>
              </div>
              <div>
                <dt>Database Scope</dt>
                <dd>
                  <code>{company.dataDbName || company.dbName}</code>
                  {company.sharedGroup ? ` (Shared: ${company.sharedGroup})` : ' (Isolated)'}
                </dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>{company.phone || '—'}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{company.email || '—'}</dd>
              </div>
              <div>
                <dt>Website</dt>
                <dd>{company.website || '—'}</dd>
              </div>
              <div>
                <dt>Address</dt>
                <dd>{fullAddress || '—'}</dd>
              </div>
              <div>
                <dt>Created On</dt>
                <dd>{formatDate(company.createdAt)}</dd>
              </div>
            </dl>
          </div>
        </Card>

        <Card title="Banking & Quotation Terms">
          <dl className="company-dl">
            <div>
              <dt>Bank Name</dt>
              <dd>{company.bankDetails?.bankName || '—'}</dd>
            </div>
            <div>
              <dt>Account Name</dt>
              <dd>{company.bankDetails?.accountName || '—'}</dd>
            </div>
            <div>
              <dt>Account Number</dt>
              <dd>{company.bankDetails?.accountNumber || '—'}</dd>
            </div>
            <div>
              <dt>IFSC Code</dt>
              <dd>{company.bankDetails?.ifscCode || '—'}</dd>
            </div>
            <div>
              <dt>SWIFT Code</dt>
              <dd>{company.bankDetails?.swiftCode || '—'}</dd>
            </div>
            <div>
              <dt>Branch</dt>
              <dd>{company.bankDetails?.branch || '—'}</dd>
            </div>
            <div>
              <dt>Quotation Series / Start</dt>
              <dd>
                {company.quotationSeriesPrefix || `QT-${company.codePrefix}`} (Start #
                {company.quotationStartNumber || 1})
              </dd>
            </div>
            <div>
              <dt>Quotation Terms &amp; Conditions</dt>
              <dd className="company-terms-pre">
                {company.termsAndConditions || '—'}
              </dd>
            </div>
          </dl>
        </Card>
      </section>
    </div>
  );
}

