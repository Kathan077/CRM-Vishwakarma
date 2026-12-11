import { useMemo } from 'react';
import {
  Building2,
  ClipboardList,
  FileText,
  IndianRupee,
  Target,
  TrendingUp
} from 'lucide-react';
import EmptyState from '../../components/common/EmptyState.jsx';
import Loader from '../../components/common/Loader.jsx';
import { GroupComparisonChart } from '../../components/reports/ReportCharts.jsx';
import { formatINR, formatNumber } from '../../utils/formatters.js';
import './ConsolidatedReportsPage.css';

export default function ConsolidatedReportsView({
  companies = [],
  loading = false,
  onSelectCompany
}) {
  const totals = useMemo(() => {
    const agg = companies.reduce(
      (acc, c) => {
        acc.leadsCount += Number(c.leadsCount || 0);
        acc.convertedLeadsCount += Number(c.convertedLeadsCount || 0);
        acc.quotationsCount += Number(c.quotationsCount || 0);
        acc.quotationsValue += Number(c.quotationsValue || 0);
        acc.ordersCount += Number(c.ordersCount || 0);
        acc.ordersValue += Number(c.ordersValue || 0);
        return acc;
      },
      {
        leadsCount: 0,
        convertedLeadsCount: 0,
        quotationsCount: 0,
        quotationsValue: 0,
        ordersCount: 0,
        ordersValue: 0
      }
    );
    agg.conversionRate =
      agg.leadsCount > 0
        ? Number(((agg.convertedLeadsCount / agg.leadsCount) * 100).toFixed(2))
        : 0;
    return agg;
  }, [companies]);

  const maxRevenue = useMemo(
    () => Math.max(1, ...companies.map((c) => Number(c.ordersValue || 0))),
    [companies]
  );

  if (loading) {
    return (
      <div className="creport-state-card">
        <Loader label="Aggregating multi-company performance..." />
      </div>
    );
  }

  if (companies.length === 0) {
    return (
      <div className="creport-state-card">
        <EmptyState
          icon={Building2}
          title="No active companies found"
          description="Create or activate companies to compare cross-company sales performance."
        />
      </div>
    );
  }

  return (
    <div className="creport-root">
      <div className="creport-kpi-grid">
        <article className="creport-kpi-card is-blue">
          <div className="creport-kpi-icon">
            <Target size={18} />
          </div>
          <div>
            <span>Group Leads ({companies.length} Cos)</span>
            <strong>{formatNumber(totals.leadsCount)}</strong>
            <small>
              {formatNumber(totals.convertedLeadsCount)} won ({totals.conversionRate}%)
            </small>
          </div>
        </article>

        <article className="creport-kpi-card is-violet">
          <div className="creport-kpi-icon">
            <FileText size={18} />
          </div>
          <div>
            <span>Group Quotations ({formatNumber(totals.quotationsCount)})</span>
            <strong>{formatINR(totals.quotationsValue)}</strong>
            <small>Total quoted pipeline across companies</small>
          </div>
        </article>

        <article className="creport-kpi-card is-emerald">
          <div className="creport-kpi-icon">
            <ClipboardList size={18} />
          </div>
          <div>
            <span>Confirmed Orders</span>
            <strong>{formatNumber(totals.ordersCount)}</strong>
            <small>Excludes cancelled orders</small>
          </div>
        </article>

        <article className="creport-kpi-card is-amber">
          <div className="creport-kpi-icon">
            <IndianRupee size={18} />
          </div>
          <div>
            <span>Total Group Revenue</span>
            <strong>{formatINR(totals.ordersValue)}</strong>
            <small>Combined confirmed billing</small>
          </div>
        </article>
      </div>

      <GroupComparisonChart companies={companies} />

      <section className="creport-table-card">
        <header className="creport-card-head">
          <div>
            <h3>Company-by-Company Sales Comparison</h3>
            <p>Isolated metrics rolled up from each company&apos;s dedicated database.</p>
          </div>
          <span className="creport-count-pill">
            <TrendingUp size={13} />
            {companies.length} Companies
          </span>
        </header>

        <div className="creport-table-scroll">
          <table className="creport-table">
            <thead>
              <tr>
                <th>Company &amp; GSTIN</th>
                <th>Leads</th>
                <th>Converted</th>
                <th>Quotations</th>
                <th>Orders</th>
                <th>GST Total</th>
                <th>Revenue Share</th>
              </tr>
            </thead>
            <tbody>
              {companies.map((c) => {
                const sharePct = Math.round((Number(c.ordersValue || 0) / maxRevenue) * 100);
                return (
                  <tr key={c.companyId}>
                    <td>
                      <div className="creport-co-cell">
                        <button
                          type="button"
                          className="creport-co-link"
                          onClick={() => onSelectCompany?.(String(c.companyId))}
                          title="Switch into this company's reports"
                        >
                          {c.companyName}
                        </button>
                        {c.gstNumber && <span className="creport-gst">{c.gstNumber}</span>}
                      </div>
                    </td>

                    <td>
                      <strong>{formatNumber(c.leadsCount)}</strong>
                    </td>

                    <td>
                      <div className="creport-conv-cell">
                        <strong>{formatNumber(c.convertedLeadsCount)}</strong>
                        <span>{c.conversionRate}%</span>
                      </div>
                    </td>

                    <td>
                      <div className="creport-money-cell">
                        <strong>{formatINR(c.quotationsValue)}</strong>
                        <span>{formatNumber(c.quotationsCount)} quotes</span>
                      </div>
                    </td>

                    <td>
                      <strong>{formatNumber(c.ordersCount)}</strong>
                    </td>

                    <td>
                      <span>{formatINR(c.totalGst)}</span>
                    </td>

                    <td>
                      <div className="creport-share-cell">
                        <strong>{formatINR(c.ordersValue)}</strong>
                        <div className="creport-share-track">
                          <div
                            className="creport-share-fill"
                            style={{ width: `${Math.max(c.ordersValue > 0 ? 6 : 0, sharePct)}%` }}
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

