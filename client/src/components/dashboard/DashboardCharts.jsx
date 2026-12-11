import { useId, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { formatINR, formatNumber } from '../../utils/formatters.js';
import './DashboardCharts.css';

const compactINR = (val = 0) => {
  const num = Number(val || 0);
  if (num >= 10000000) return `₹${(num / 10000000).toFixed(1)}Cr`;
  if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`;
  if (num >= 1000) return `₹${(num / 1000).toFixed(0)}K`;
  return `₹${Math.round(num)}`;
};

function PerformanceTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload || {};

  return (
    <div className="rc-tooltip-glass">
      <div className="rc-tooltip-title">{label}</div>
      <div className="rc-tooltip-row">
        <span>
          <span className="chart-dot chart-dot-cobalt" />
          Quotations ({formatNumber(point.quotationsCount)})
        </span>
        <strong>{formatINR(point.quotedValue)}</strong>
      </div>
      <div className="rc-tooltip-row">
        <span>
          <span className="chart-dot chart-dot-emerald" />
          Confirmed Sales ({formatNumber(point.ordersCount)})
        </span>
        <strong>{formatINR(point.salesRevenue)}</strong>
      </div>
    </div>
  );
}

function FollowUpTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload || {};

  return (
    <div className="rc-tooltip-glass">
      <div className="rc-tooltip-title">{label}</div>
      <div className="rc-tooltip-row">
        <span>
          <span className="chart-dot chart-dot-emerald" />
          Completed
        </span>
        <strong>{formatNumber(point.completed)}</strong>
      </div>
      <div className="rc-tooltip-row">
        <span>
          <span className="chart-dot chart-dot-amber" />
          Pending
        </span>
        <strong>{formatNumber(point.pending)}</strong>
      </div>
      <div className="rc-tooltip-row">
        <span>
          <span className="chart-dot chart-dot-rose" />
          Overdue
        </span>
        <strong>{formatNumber(point.overdue)}</strong>
      </div>
    </div>
  );
}

function CompanyCompareTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const comp = payload[0]?.payload || {};

  return (
    <div className="rc-tooltip-glass">
      <div className="rc-tooltip-title">
        {comp.codePrefix ? `[${comp.codePrefix}] ` : ''}
        {comp.companyName}
      </div>
      <div className="rc-tooltip-row">
        <span>
          <span className="chart-dot chart-dot-cobalt" />
          Quoted ({formatNumber(comp.quotationsGenerated)})
        </span>
        <strong>{formatINR(comp.quotationsValue)}</strong>
      </div>
      <div className="rc-tooltip-row">
        <span>
          <span className="chart-dot chart-dot-emerald" />
          Sales ({formatNumber(comp.ordersConfirmed)})
        </span>
        <strong>{formatINR(comp.totalRevenue)}</strong>
      </div>
      <div className="rc-tooltip-row">
        <span>
          <span className="chart-dot chart-dot-amber" />
          Follow-Ups Done / Due
        </span>
        <strong>
          {formatNumber(comp.followUpsCompleted)} / {formatNumber(comp.followUpsDue)}
        </strong>
      </div>
    </div>
  );
}

export function RevenueAndQuotesChart({
  series = [],
  totalQuotedValue = 0,
  totalSalesRevenue = 0,
  totalQuotesCount = 0,
  totalOrdersCount = 0
}) {
  const [metricMode, setMetricMode] = useState('value'); // 'value' | 'count'
  const [chartStyle, setChartStyle] = useState('area'); // 'area' | 'bars'
  const uid = useId().replace(/:/g, '');

  const dataKeyQuote = metricMode === 'value' ? 'quotedValue' : 'quotationsCount';
  const dataKeySales = metricMode === 'value' ? 'salesRevenue' : 'ordersCount';
  const chartData =
    series.length > 0
      ? series
      : [{ label: 'Now', quotedValue: 0, salesRevenue: 0, quotationsCount: 0, ordersCount: 0 }];

  return (
    <div className="chart-card-shell">
      <div className="chart-summary-strip">
        <div className="chart-pills-row">
          <span className="chart-metric-pill">
            <span className="chart-dot chart-dot-cobalt" />
            Quoted: <strong>{formatINR(totalQuotedValue)}</strong> ({formatNumber(totalQuotesCount)})
          </span>
          <span className="chart-metric-pill">
            <span className="chart-dot chart-dot-emerald" />
            Sales: <strong>{formatINR(totalSalesRevenue)}</strong> ({formatNumber(totalOrdersCount)})
          </span>
        </div>

        <div className="chart-controls-group">
          <div className="chart-mode-toggle" role="tablist" aria-label="Chart visual type">
            <button
              type="button"
              className={`chart-mode-btn ${chartStyle === 'area' ? 'is-active' : ''}`}
              onClick={() => setChartStyle('area')}
            >
              Area Trend
            </button>
            <button
              type="button"
              className={`chart-mode-btn ${chartStyle === 'bars' ? 'is-active' : ''}`}
              onClick={() => setChartStyle('bars')}
            >
              Bars
            </button>
          </div>

          <div className="chart-mode-toggle" role="tablist" aria-label="Chart metric view">
            <button
              type="button"
              className={`chart-mode-btn ${metricMode === 'value' ? 'is-active' : ''}`}
              onClick={() => setMetricMode('value')}
            >
              ₹ Value
            </button>
            <button
              type="button"
              className={`chart-mode-btn ${metricMode === 'count' ? 'is-active' : ''}`}
              onClick={() => setMetricMode('count')}
            >
              Count
            </button>
          </div>
        </div>
      </div>

      <div className="recharts-stage-lg">
        <ResponsiveContainer width="100%" height={265}>
          <ComposedChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 2 }}>
            <defs>
              <linearGradient id={`quoteArea-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#2563eb" stopOpacity={0.34} />
                <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id={`salesArea-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.34} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="4 4" stroke="rgba(148,163,184,0.28)" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: '#64748b', fontSize: 11, fontWeight: 600 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(v) => (metricMode === 'value' ? compactINR(v) : formatNumber(v))}
              tick={{ fill: '#64748b', fontSize: 11, fontWeight: 600 }}
              axisLine={false}
              tickLine={false}
              width={56}
            />
            <Tooltip
              content={<PerformanceTooltip />}
              cursor={{ stroke: 'rgba(37, 99, 235, 0.28)', strokeWidth: 1.5, strokeDasharray: '4 4' }}
            />
            {chartStyle === 'area' ? (
              <>
                <Area
                  type="monotone"
                  dataKey={dataKeyQuote}
                  stroke="#2563eb"
                  strokeWidth={2.6}
                  fill={`url(#quoteArea-${uid})`}
                  activeDot={{ r: 6, stroke: '#ffffff', strokeWidth: 2.2, fill: '#2563eb' }}
                />
                <Area
                  type="monotone"
                  dataKey={dataKeySales}
                  stroke="#10b981"
                  strokeWidth={2.6}
                  fill={`url(#salesArea-${uid})`}
                  activeDot={{ r: 6, stroke: '#ffffff', strokeWidth: 2.2, fill: '#10b981' }}
                />
              </>
            ) : (
              <>
                <Bar
                  dataKey={dataKeyQuote}
                  fill="#2563eb"
                  radius={[7, 7, 0, 0]}
                  barSize={16}
                />
                <Bar
                  dataKey={dataKeySales}
                  fill="#10b981"
                  radius={[7, 7, 0, 0]}
                  barSize={16}
                />
                <Line
                  type="monotone"
                  dataKey={dataKeySales}
                  stroke="#047857"
                  strokeWidth={2}
                  dot={false}
                />
              </>
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function FollowUpExecutionChart({ series = [], summary = {} }) {
  const completed = Number(summary.completed || 0);
  const pending = Number(summary.pending || 0);
  const overdue = Number(summary.overdue || 0);
  const rate = Number(summary.completionRate || 0);

  const pieRaw = [
    { name: 'Completed', value: completed, color: '#10b981' },
    { name: 'Pending', value: pending, color: '#f59e0b' },
    { name: 'Overdue', value: overdue, color: '#ef4444' }
  ];
  const hasAny = completed + pending + overdue > 0;
  const donutData = hasAny
    ? pieRaw.filter((d) => d.value > 0)
    : [{ name: 'No Data', value: 1, color: '#e2e8f0' }];

  const chartData =
    series.length > 0 ? series : [{ label: 'Now', completed: 0, pending: 0, overdue: 0 }];

  return (
    <div className="fu-health-layout">
      <div className="fu-gauge-row">
        <div className="fu-donut-box">
          <ResponsiveContainer width={92} height={92}>
            <PieChart>
              <Pie
                data={donutData}
                dataKey="value"
                innerRadius={29}
                outerRadius={41}
                paddingAngle={hasAny ? 3 : 0}
                stroke="none"
              >
                {donutData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="fu-donut-center">
            <span className="fu-gauge-pct">{rate}%</span>
            <span className="fu-gauge-sub">On-Time</span>
          </div>
        </div>

        <div className="fu-gauge-stats">
          <div className="fu-mini-stat is-emerald">
            <span>Done</span>
            <strong>{formatNumber(completed)}</strong>
          </div>
          <div className="fu-mini-stat is-amber">
            <span>Pending</span>
            <strong>{formatNumber(pending)}</strong>
          </div>
          <div className="fu-mini-stat is-rose">
            <span>Overdue</span>
            <strong>{formatNumber(overdue)}</strong>
          </div>
        </div>
      </div>

      <div className="recharts-stage-md">
        <ResponsiveContainer width="100%" height={185}>
          <BarChart data={chartData} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: '#64748b', fontSize: 10.5, fontWeight: 600 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fill: '#64748b', fontSize: 10.5, fontWeight: 600 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<FollowUpTooltip />} cursor={{ fill: 'rgba(15, 53, 84, 0.05)' }} />
            <Bar dataKey="completed" stackId="fu" fill="#10b981" radius={[0, 0, 4, 4]} barSize={16} />
            <Bar dataKey="pending" stackId="fu" fill="#f59e0b" barSize={16} />
            <Bar dataKey="overdue" stackId="fu" fill="#ef4444" radius={[4, 4, 0, 0]} barSize={16} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

const FUNNEL_GRADIENTS = [
  'linear-gradient(90deg, #0f3554 0%, #2563eb 100%)',
  'linear-gradient(90deg, #2563eb 0%, #3b82f6 100%)',
  'linear-gradient(90deg, #7c3aed 0%, #8b5cf6 100%)',
  'linear-gradient(90deg, #059669 0%, #10b981 100%)'
];

export function ConversionFunnelChart({ funnel = [] }) {
  const maxCount = Math.max(1, ...funnel.map((f) => f.count || 0));

  return (
    <div className="funnel-stack">
      {funnel.map((step, idx) => {
        const count = Number(step.count || 0);
        const widthPct = count > 0 ? Math.max(8, Math.round((count / maxCount) * 100)) : 0;
        const prevCount = idx > 0 ? Number(funnel[idx - 1]?.count || 0) : null;
        const convPct =
          prevCount !== null && prevCount > 0 ? Math.round((count / prevCount) * 100) : null;

        return (
          <div key={step.key || step.label} className="funnel-step">
            <div className="funnel-step-head">
              <span className="funnel-step-label">{step.label}</span>
              <span className="funnel-step-right">
                {convPct !== null && <span className="funnel-conv-tag">{convPct}% step rate</span>}
                <span className="funnel-step-count">{formatNumber(count)}</span>
              </span>
            </div>
            <div className="funnel-bar-bg">
              <div
                className="funnel-bar-fill"
                style={{
                  width: `${widthPct}%`,
                  background: FUNNEL_GRADIENTS[idx % FUNNEL_GRADIENTS.length]
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function CompanyComparisonChart({ companies = [], selectedCompanyId = 'ALL', onSelectCompany }) {
  const chartData = companies.map((c) => ({
    ...c,
    shortLabel: c.codePrefix || c.companyName
  }));

  return (
    <div className="chart-card-shell">
      <div className="chart-pills-row">
        <span className="chart-metric-pill">
          <span className="chart-dot chart-dot-cobalt" />
          Quotations Provided (₹)
        </span>
        <span className="chart-metric-pill">
          <span className="chart-dot chart-dot-emerald" />
          Confirmed Revenue (₹)
        </span>
      </div>

      <div className="recharts-stage-comp">
        <ResponsiveContainer width="100%" height={230}>
          <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 2 }}>
            <CartesianGrid strokeDasharray="4 4" stroke="rgba(148,163,184,0.28)" vertical={false} />
            <XAxis
              dataKey="shortLabel"
              tick={{ fill: '#0f172a', fontSize: 11.5, fontWeight: 700 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(v) => compactINR(v)}
              tick={{ fill: '#64748b', fontSize: 11, fontWeight: 600 }}
              axisLine={false}
              tickLine={false}
              width={56}
            />
            <Tooltip content={<CompanyCompareTooltip />} cursor={{ fill: 'rgba(37, 99, 235, 0.06)' }} />
            <Bar
              dataKey="quotationsValue"
              fill="#2563eb"
              radius={[8, 8, 0, 0]}
              barSize={24}
              style={{ cursor: 'pointer' }}
              onClick={(barData) => {
                if (!barData?.companyId) return;
                const isSame = String(selectedCompanyId) === String(barData.companyId);
                onSelectCompany?.(isSame ? 'ALL' : barData.companyId);
              }}
            />
            <Bar
              dataKey="totalRevenue"
              fill="#10b981"
              radius={[8, 8, 0, 0]}
              barSize={24}
              style={{ cursor: 'pointer' }}
              onClick={(barData) => {
                if (!barData?.companyId) return;
                const isSame = String(selectedCompanyId) === String(barData.companyId);
                onSelectCompany?.(isSame ? 'ALL' : barData.companyId);
              }}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="comp-selector-pills">
        {companies.map((c) => {
          const isSelected = String(selectedCompanyId) === String(c.companyId);
          return (
            <button
              key={c.companyId}
              type="button"
              className={`comp-pill-btn ${isSelected ? 'is-selected' : ''}`}
              onClick={() => onSelectCompany?.(isSelected ? 'ALL' : c.companyId)}
            >
              <span className="comp-pill-prefix">{c.codePrefix}</span>
              <span>{c.companyName}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
