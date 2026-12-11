import { useId } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { formatINR, formatNumber } from '../../utils/formatters.js';
import './ReportCharts.css';

const compactINR = (val = 0) => {
  const n = Number(val || 0);
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(1)}Cr`;
  if (n >= 100000) return `₹${(n / 100000).toFixed(1)}L`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(0)}K`;
  return `₹${Math.round(n)}`;
};

function MoneyTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rchart-tooltip">
      <div className="rchart-tooltip-title">{label}</div>
      {payload.map((entry, idx) => (
        <div key={idx} className="rchart-tooltip-row">
          <span>{entry.name}:</span>
          <strong>
            {String(entry.name).toLowerCase().includes('count') ||
            String(entry.name).toLowerCase().includes('leads') ||
            String(entry.name).toLowerCase().includes('orders') ||
            String(entry.name).toLowerCase().includes('follow')
              ? formatNumber(entry.value)
              : formatINR(entry.value)}
          </strong>
        </div>
      ))}
    </div>
  );
}

export function SalesTrendChart({ data = [] }) {
  const uid = useId().replace(/:/g, '');
  if (!data.length) {
    return (
      <div className="rchart-card">
        <div className="rchart-head">
          <div>
            <h4>Quotations vs Confirmed Sales Trend</h4>
            <p>Revenue trajectory across the selected date window</p>
          </div>
        </div>
        <div className="rchart-empty">No quotation or order trend data in this date range.</div>
      </div>
    );
  }

  return (
    <div className="rchart-card">
      <div className="rchart-head">
        <div>
          <h4>Quotations vs Confirmed Sales Trend</h4>
          <p>Quoted proforma pipeline compared with confirmed billing</p>
        </div>
      </div>
      <div className="rchart-body">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={`quoteArea-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.28} />
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
            <YAxis tickFormatter={compactINR} tick={{ fontSize: 11, fill: '#475569' }} width={58} />
            <Tooltip content={<MoneyTooltip />} />
            <Area
              type="monotone"
              dataKey="quotedValue"
              name="Quoted Value"
              stroke="#2563eb"
              strokeWidth={2.2}
              fill={`url(#quoteArea-${uid})`}
            />
            <Bar
              dataKey="salesRevenue"
              name="Confirmed Revenue"
              fill="#10b981"
              radius={[6, 6, 0, 0]}
              barSize={24}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function GstSplitChart({ summary = {} }) {
  const cgst = Number(summary.totalCgst || 0);
  const sgst = Number(summary.totalSgst || 0);
  const igst = Number(summary.totalIgst || 0);
  const slices = [
    { name: 'CGST (Intra-State)', value: cgst, color: '#2563eb' },
    { name: 'SGST (Intra-State)', value: sgst, color: '#06b6d4' },
    { name: 'IGST (Inter-State)', value: igst, color: '#7c3aed' }
  ];
  const hasValues = slices.some((s) => s.value > 0);

  return (
    <div className="rchart-card">
      <div className="rchart-head">
        <div>
          <h4>GST Tax &amp; Billing Breakdown</h4>
          <p>Taxable value + CGST / SGST / IGST distribution</p>
        </div>
      </div>
      {!hasValues ? (
        <div className="rchart-empty">GST split chart will populate once GST quotations/orders are recorded.</div>
      ) : (
        <div className="rchart-gst-wrap">
          <div style={{ width: '100%', height: 195 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={slices.filter((s) => s.value > 0)}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={3}
                >
                  {slices
                    .filter((s) => s.value > 0)
                    .map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                </Pie>
                <Tooltip content={<MoneyTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="rchart-gst-legend">
            {slices.map((s) => (
              <div key={s.name} className="rchart-gst-row">
                <span className="rchart-gst-left">
                  <span className="rchart-dot" style={{ background: s.color }} />
                  <span>{s.name}</span>
                </span>
                <strong>{formatINR(s.value)}</strong>
              </div>
            ))}
            <div className="rchart-gst-row" style={{ background: 'rgba(15,53,84,0.06)' }}>
              <span className="rchart-gst-left">
                <span>Total Taxable Value</span>
              </span>
              <strong>{formatINR(summary.totalTaxable)}</strong>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function SourceRoiChart({ sources = [] }) {
  if (!sources.length) {
    return (
      <div className="rchart-card">
        <div className="rchart-head">
          <div>
            <h4>Lead Source Effectiveness</h4>
            <p>Enquiries vs confirmed orders by marketing source</p>
          </div>
        </div>
        <div className="rchart-empty">No lead source data found in selected range.</div>
      </div>
    );
  }

  return (
    <div className="rchart-card">
      <div className="rchart-head">
        <div>
          <h4>Lead Source Effectiveness</h4>
          <p>Enquiries vs won conversions per source</p>
        </div>
      </div>
      <div className="rchart-body">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={sources.slice(0, 8)} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
            <XAxis dataKey="source" tick={{ fontSize: 11, fill: '#475569' }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} width={36} />
            <Tooltip content={<MoneyTooltip />} />
            <Bar dataKey="leadsCount" name="Total Leads" fill="#2563eb" radius={[6, 6, 0, 0]} />
            <Bar dataKey="convertedCount" name="Won Orders" fill="#10b981" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function ProductDemandChart({ products = [] }) {
  const top = products.slice(0, 8).map((p) => ({
    ...p,
    shortName:
      String(p.productName).length > 22
        ? `${String(p.productName).slice(0, 22)}...`
        : p.productName
  }));

  if (!top.length) {
    return (
      <div className="rchart-card">
        <div className="rchart-head">
          <div>
            <h4>Top Machinery &amp; Product Demand</h4>
            <p>Quoted value vs confirmed product sales</p>
          </div>
        </div>
        <div className="rchart-empty">No quoted or ordered products in this date range.</div>
      </div>
    );
  }

  return (
    <div className="rchart-card">
      <div className="rchart-head">
        <div>
          <h4>Top Machinery &amp; Product Demand</h4>
          <p>Quoted pipeline vs confirmed revenue by product</p>
        </div>
      </div>
      <div className="rchart-body">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={top} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
            <XAxis dataKey="shortName" tick={{ fontSize: 10.5, fill: '#475569' }} />
            <YAxis tickFormatter={compactINR} tick={{ fontSize: 11, fill: '#475569' }} width={58} />
            <Tooltip content={<MoneyTooltip />} />
            <Bar dataKey="quotedValue" name="Quoted Value" fill="#7c3aed" radius={[6, 6, 0, 0]} />
            <Bar dataKey="soldValue" name="Sold Value" fill="#10b981" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function EmployeeComparisonChart({ rows = [] }) {
  if (!rows.length) return null;
  const top = rows
    .slice()
    .sort((a, b) => Number(b.revenue || 0) - Number(a.revenue || 0))
    .slice(0, 8);

  return (
    <div className="rchart-grid-2">
      <div className="rchart-card">
        <div className="rchart-head">
          <div>
            <h4>Team Revenue &amp; Quoted Pipeline</h4>
            <p>Executive-wise billing vs quoted proposals</p>
          </div>
        </div>
        <div className="rchart-body">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={top} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
              <YAxis tickFormatter={compactINR} tick={{ fontSize: 11, fill: '#475569' }} width={58} />
              <Tooltip content={<MoneyTooltip />} />
              <Bar dataKey="quotationsValue" name="Quotations Value" fill="#3b82f6" radius={[6, 6, 0, 0]} />
              <Bar dataKey="revenue" name="Confirmed Revenue" fill="#10b981" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rchart-card">
        <div className="rchart-head">
          <div>
            <h4>Follow-up Execution Discipline</h4>
            <p>Completed vs pending &amp; overdue follow-ups per executive</p>
          </div>
        </div>
        <div className="rchart-body">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={top} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} width={36} />
              <Tooltip content={<MoneyTooltip />} />
              <Bar dataKey="followUpsCompleted" name="Completed Follow-ups" fill="#10b981" radius={[6, 6, 0, 0]} />
              <Bar dataKey="followUpsPending" name="Pending Follow-ups" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              <Bar dataKey="followUpsOverdue" name="Overdue Follow-ups" fill="#ef4444" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

export function GroupComparisonChart({ companies = [] }) {
  if (!companies.length) return null;
  const chartData = companies.map((c) => ({
    ...c,
    shortName:
      String(c.companyName).length > 18
        ? `${String(c.companyName).slice(0, 18)}...`
        : c.companyName
  }));

  return (
    <div className="rchart-card">
      <div className="rchart-head">
        <div>
          <h4>Group Companies Billing Comparison</h4>
          <p>Quoted pipeline vs confirmed order revenue across all units</p>
        </div>
      </div>
      <div className="rchart-body">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
            <XAxis dataKey="shortName" tick={{ fontSize: 11, fill: '#475569' }} />
            <YAxis tickFormatter={compactINR} tick={{ fontSize: 11, fill: '#475569' }} width={58} />
            <Tooltip content={<MoneyTooltip />} />
            <Bar dataKey="quotationsValue" name="Quotations Value" fill="#6366f1" radius={[6, 6, 0, 0]} />
            <Bar dataKey="ordersValue" name="Orders Revenue" fill="#10b981" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

