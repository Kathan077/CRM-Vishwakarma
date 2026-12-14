import {
  Activity,
  Award,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  FileText,
  IndianRupee,
  RefreshCw,
  ShoppingBag,
  Target,
  Users
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { dashboardApi } from '../api/dashboardApi';
import { GroupedBarChartCard, PipelineBarsCard } from '../components/MobileCharts';
import MobileTopHeader from '../components/MobileTopHeader';
import StatCard from '../components/StatCard';
import { LEAD_STATUS_COLORS, ROLES } from '../config/constants';
import { COLORS, RADII, SPACING } from '../config/theme';
import { useAuth } from '../context/AuthContext';
import { useCompany } from '../context/CompanyContext';
import { formatCompactINR, formatDate, formatINR, formatNumber } from '../utils/formatters';

const TIME_RANGES = [
  { key: '7d', label: '7 Days' },
  { key: '30d', label: '30 Days' },
  { key: '90d', label: '90 Days' },
  { key: '6m', label: '6 Months' }
];

function normalizeDashboard(raw, mode) {
  if (!raw) return null;

  if (mode === 'SUPER_ADMIN') {
    const t = raw.totals || {};
    return {
      totalRevenue: Number(t.totalRevenue || 0),
      quotationsValue: Number(t.quotationsValue || 0),
      quotationsGenerated: Number(t.quotationsGenerated || 0),
      ordersConfirmed: Number(t.ordersConfirmed || 0),
      totalLeads: Number(t.totalLeads || 0),
      conversionRate: Number(t.conversionRate || 0),
      totalContacts: Number(t.totalContacts || 0),
      followUpsDue: Number(t.followUpsDue || 0),
      followUpsOverdue: Number(t.followUpsOverdue || 0),
      followUpCompletionRate: Number(t.followUpCompletionRate || 0),
      performanceSeries: raw.performanceSeries || [],
      followUpSeries: raw.followUpSeries || [],
      pipelineObj: raw.pipelineBreakdown || {},
      companies: raw.companies || [],
      employeePerformance: [],
      recentLeads: raw.recentLeads || [],
      recentQuotations: raw.recentQuotations || []
    };
  }

  if (mode === 'EMPLOYEE') {
    return {
      totalRevenue: Number(raw.confirmedRevenue || 0),
      quotationsValue: Number(raw.quotationsValue || 0),
      quotationsGenerated: Number(raw.quotationsCreatedCount || 0),
      ordersConfirmed: Number(raw.ordersWonCount || 0),
      totalLeads: Number(raw.assignedLeadsCount || 0),
      conversionRate: Number(raw.conversionRate || 0),
      totalContacts: Number(raw.totalContacts || 0),
      followUpsDue: Number(raw.pendingFollowUpsCount || 0),
      followUpsOverdue: Number(raw.followUpsOverdue || 0),
      followUpCompletionRate: Number(raw.followUpCompletionRate || 0),
      performanceSeries: raw.performanceSeries || [],
      followUpSeries: raw.followUpSeries || [],
      pipelineObj: raw.leadStatusOverview || {},
      companies: [],
      employeePerformance: [],
      recentLeads: raw.recentLeads || [],
      recentQuotations: raw.recentQuotations || []
    };
  }

  return {
    totalRevenue: Number(raw.totalRevenue || 0),
    quotationsValue: Number(raw.quotationsValue || 0),
    quotationsGenerated: Number(raw.quotationsGenerated || 0),
    ordersConfirmed: Number(raw.ordersConfirmed || 0),
    totalLeads: Number(raw.totalLeads || 0),
    conversionRate: Number(raw.conversionRate || 0),
    totalContacts: Number(raw.totalContacts || 0),
    followUpsDue: Number(raw.followUpsDue || 0),
    followUpsOverdue: Number(raw.followUpsOverdue || 0),
    followUpCompletionRate: Number(raw.followUpCompletionRate || 0),
    performanceSeries: raw.performanceSeries || [],
    followUpSeries: raw.followUpSeries || [],
    pipelineObj: raw.pipelineBreakdown || {},
    companies: [],
    employeePerformance: raw.employeePerformance || [],
    recentLeads: raw.recentLeads || [],
    recentQuotations: raw.recentQuotations || []
  };
}

export default function DashboardScreen({ navigation }) {
  const { user } = useAuth();
  const { activeCompany, isAllCompaniesMode, isSuperAdmin, switchCompany } = useCompany();
  const isSalesEmployee = user?.role === ROLES.SALES_EMPLOYEE;

  const [range, setRange] = useState('30d');
  const [rawData, setRawData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const mode = useMemo(() => {
    if (isSuperAdmin && isAllCompaniesMode) return 'SUPER_ADMIN';
    if (isSalesEmployee) return 'EMPLOYEE';
    return 'COMPANY';
  }, [isSuperAdmin, isAllCompaniesMode, isSalesEmployee]);

  const fetchDashboard = useCallback(
    async (isPull = false) => {
      if (isPull) setRefreshing(true);
      else setLoading(true);
      setErrorMsg('');

      try {
        let data;
        if (mode === 'SUPER_ADMIN') {
          data = await dashboardApi.getSuperAdminDashboard({ range });
        } else if (mode === 'EMPLOYEE') {
          if (!activeCompany?._id) {
            setRawData(null);
            return;
          }
          data = await dashboardApi.getEmployeeDashboard(activeCompany._id, { range });
        } else {
          if (!activeCompany?._id) {
            setRawData(null);
            return;
          }
          data = await dashboardApi.getCompanyDashboard(activeCompany._id, { range });
        }
        setRawData(data);
      } catch (err) {
        setErrorMsg(err?.message || 'Unable to load dashboard analytics.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [mode, activeCompany?._id, range]
  );

  useEffect(() => {
    fetchDashboard(false);
  }, [fetchDashboard]);

  const view = useMemo(() => normalizeDashboard(rawData, mode), [rawData, mode]);

  const pipelineStages = useMemo(() => {
    if (!view?.pipelineObj) return [];
    return Object.entries(view.pipelineObj)
      .filter(([, count]) => Number(count || 0) > 0)
      .map(([name, count]) => ({
        name,
        count: Number(count || 0),
        color: LEAD_STATUS_COLORS[name] || COLORS.brandAccent
      }));
  }, [view?.pipelineObj]);

  return (
    <View style={styles.screen}>
      <MobileTopHeader title="Dashboard" />

      <View style={styles.rangeStrip}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.rangeRow}
        >
          {TIME_RANGES.map((item) => {
            const active = range === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setRange(item.key)}
                style={[styles.rangeChip, active && styles.rangeChipActive]}
              >
                <Text style={[styles.rangeText, active && styles.rangeTextActive]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {loading && !view ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.brandAccent} />
          <Text style={styles.loadingText}>Loading live CRM metrics...</Text>
        </View>
      ) : errorMsg && !view ? (
        <View style={styles.centerBox}>
          <Text style={styles.errorText}>{errorMsg}</Text>
          <Pressable style={styles.retryBtn} onPress={() => fetchDashboard(false)}>
            <RefreshCw size={15} color="#ffffff" />
            <Text style={styles.retryBtnText}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchDashboard(true)}
              colors={[COLORS.brandAccent]}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          {Boolean(errorMsg) && (
            <View style={styles.warnBanner}>
              <Text style={styles.warnBannerText}>{errorMsg}</Text>
            </View>
          )}

          {/* 6 KPI Stat Cards (2x3 Grid) */}
          <View style={styles.kpiGrid}>
            <StatCard
              label="Sales Revenue"
              value={formatCompactINR(view?.totalRevenue || 0)}
              subtext={`${view?.ordersConfirmed || 0} confirmed orders`}
              icon={IndianRupee}
              accentColor={COLORS.success}
              tintBg={COLORS.successBg}
            />
            <StatCard
              label="Quoted Value"
              value={formatCompactINR(view?.quotationsValue || 0)}
              subtext={`${view?.quotationsGenerated || 0} quotations`}
              icon={FileText}
              accentColor={COLORS.brandAccent}
              tintBg={COLORS.brandAccentSoft}
            />
            <StatCard
              label="Total Leads"
              value={formatNumber(view?.totalLeads || 0)}
              subtext={`${view?.conversionRate || 0}% win rate`}
              icon={Target}
              accentColor="#7c3aed"
              tintBg="#f5f3ff"
            />
            <StatCard
              label="Pending Follow-ups"
              value={formatNumber(view?.followUpsDue || 0)}
              subtext={`${view?.followUpsOverdue || 0} overdue`}
              icon={CalendarClock}
              accentColor={COLORS.warning}
              tintBg={COLORS.warningBg}
            />
            <StatCard
              label="Contacts Pool"
              value={formatNumber(view?.totalContacts || 0)}
              subtext="Directory records"
              icon={Users}
              accentColor={COLORS.info}
              tintBg={COLORS.infoBg}
            />
            <StatCard
              label="Follow-up Rate"
              value={`${view?.followUpCompletionRate || 0}%`}
              subtext="Completed in range"
              icon={CheckCircle2}
              accentColor="#0f766e"
              tintBg="#f0fdfa"
            />
          </View>

          {/* Chart 1: Quotations vs Orders */}
          <GroupedBarChartCard
            title="Quotations vs Orders Trend"
            subtitle="Period volume comparison from database"
            series={view?.performanceSeries || []}
            bars={[
              { key: 'quotationsCount', label: 'Quotations', color: COLORS.brandAccent },
              { key: 'ordersCount', label: 'Orders', color: COLORS.success }
            ]}
          />

          {/* Chart 2: Follow-up Activity */}
          <GroupedBarChartCard
            title="Follow-ups Breakdown"
            subtitle="Completed, pending & overdue follow-ups"
            series={view?.followUpSeries || []}
            bars={[
              { key: 'completed', label: 'Completed', color: COLORS.success },
              { key: 'pending', label: 'Pending', color: COLORS.warning },
              { key: 'overdue', label: 'Overdue', color: COLORS.danger }
            ]}
          />

          {/* Company Comparison (Super Admin All Companies Mode) */}
          {mode === 'SUPER_ADMIN' && view?.companies?.length > 0 && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHead}>
                <Building2 size={16} color={COLORS.brandPrimary} />
                <Text style={styles.sectionTitle}>Unit-Wise Company Snapshot</Text>
              </View>
              {view.companies.map((c) => {
                const cid = c.company?._id || c.companyId;
                return (
                  <Pressable
                    key={String(cid)}
                    onPress={() => switchCompany(cid)}
                    style={({ pressed }) => [
                      styles.companyItem,
                      pressed && styles.itemPressed
                    ]}
                  >
                    <View style={styles.companyTop}>
                      <Text style={styles.companyName} numberOfLines={1}>
                        {c.company?.name || c.companyName}
                      </Text>
                      <View style={styles.openUnitPill}>
                        <Text style={styles.openUnitText}>Open</Text>
                        <ChevronRight size={13} color={COLORS.brandAccent} />
                      </View>
                    </View>
                    <View style={styles.companyMetrics}>
                      <Text style={styles.metricTag}>
                        Leads: <Text style={styles.metricBold}>{c.totalLeads || 0}</Text>
                      </Text>
                      <Text style={styles.metricTag}>
                        Quotes: <Text style={styles.metricBold}>{c.quotationsGenerated || 0}</Text>
                      </Text>
                      <Text style={styles.metricTag}>
                        Sales: <Text style={styles.metricBold}>{formatCompactINR(c.totalRevenue || 0)}</Text>
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}

          {/* Team Leaderboard (Single Company Admin/Manager) */}
          {mode === 'COMPANY' && view?.employeePerformance?.length > 0 && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHead}>
                <Award size={16} color={COLORS.brandPrimary} />
                <Text style={styles.sectionTitle}>Team Performance</Text>
              </View>
              {view.employeePerformance.slice(0, 6).map((emp) => (
                <View key={emp.employeeId} style={styles.empRow}>
                  <View style={styles.empInfo}>
                    <Text style={styles.empName} numberOfLines={1}>
                      {emp.employeeName}
                    </Text>
                    <Text style={styles.empMeta}>
                      Leads: {emp.totalLeads} · Quotes: {emp.quotationsCount} · Won: {emp.wonLeads}
                    </Text>
                  </View>
                  <Text style={styles.empRev}>{formatCompactINR(emp.revenue || emp.quotedValue || 0)}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Pipeline Breakdown */}
          <PipelineBarsCard stages={pipelineStages} />

          {/* Recent Leads Snapshot */}
          {view?.recentLeads?.length > 0 && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeadBetween}>
                <View style={styles.sectionHead}>
                  <Activity size={16} color={COLORS.brandPrimary} />
                  <Text style={styles.sectionTitle}>Recent Leads</Text>
                </View>
                <Pressable onPress={() => navigation?.navigate?.('LeadsTab')}>
                  <Text style={styles.viewAllLink}>View All</Text>
                </Pressable>
              </View>
              {view.recentLeads.slice(0, 5).map((lead) => (
                <View key={lead._id} style={styles.feedRow}>
                  <View style={styles.feedMain}>
                    <Text style={styles.feedTitle} numberOfLines={1}>
                      #{lead.leadNumber || '—'} · {lead.customerOrCompanyName}
                    </Text>
                    <Text style={styles.feedSub} numberOfLines={1}>
                      {lead.contactPerson} · {lead.city || lead.state || 'India'}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusChip,
                      {
                        backgroundColor: `${LEAD_STATUS_COLORS[lead.status] || COLORS.brandAccent}18`
                      }
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusChipText,
                        { color: LEAD_STATUS_COLORS[lead.status] || COLORS.brandAccent }
                      ]}
                    >
                      {lead.status}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* Recent Quotations Snapshot */}
          {view?.recentQuotations?.length > 0 && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeadBetween}>
                <View style={styles.sectionHead}>
                  <ShoppingBag size={16} color={COLORS.brandPrimary} />
                  <Text style={styles.sectionTitle}>Recent Quotations</Text>
                </View>
                <Pressable onPress={() => navigation?.navigate?.('QuotesTab')}>
                  <Text style={styles.viewAllLink}>View All</Text>
                </Pressable>
              </View>
              {view.recentQuotations.slice(0, 5).map((q) => (
                <View key={q._id} style={styles.feedRow}>
                  <View style={styles.feedMain}>
                    <Text style={styles.feedTitle} numberOfLines={1}>
                      {q.customRefNo || q.quotationNumber} · {q.customerSnapshot?.customerName || 'Client'}
                    </Text>
                    <Text style={styles.feedSub}>
                      {formatDate(q.quotationDate || q.createdAt)} · {q.status}
                    </Text>
                  </View>
                  <Text style={styles.feedAmount}>{formatINR(q.grandTotal || 0)}</Text>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bgPage
  },
  rangeStrip: {
    backgroundColor: COLORS.bgCard,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingVertical: 9
  },
  rangeRow: {
    paddingHorizontal: SPACING.md,
    gap: 8
  },
  rangeChip: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: RADII.full,
    backgroundColor: COLORS.bgMuted,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  rangeChipActive: {
    backgroundColor: COLORS.brandPrimary,
    borderColor: COLORS.brandPrimary
  },
  rangeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary
  },
  rangeTextActive: {
    color: '#ffffff'
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
    gap: 12
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted
  },
  errorText: {
    fontSize: 13,
    color: COLORS.danger,
    textAlign: 'center',
    fontWeight: '600'
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADII.md,
    backgroundColor: COLORS.brandAccent
  },
  retryBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700'
  },
  scrollContent: {
    padding: SPACING.md,
    gap: 14,
    paddingBottom: 28
  },
  warnBanner: {
    padding: 10,
    borderRadius: RADII.md,
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: '#fecaca'
  },
  warnBannerText: {
    fontSize: 12,
    color: COLORS.danger,
    fontWeight: '600'
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10
  },
  sectionCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7
  },
  sectionHeadBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary
  },
  viewAllLink: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.brandAccent
  },
  companyItem: {
    padding: 12,
    borderRadius: RADII.md,
    backgroundColor: COLORS.bgMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6
  },
  itemPressed: {
    opacity: 0.78
  },
  companyTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  companyName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.brandPrimary
  },
  openUnitPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2
  },
  openUnitText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.brandAccent
  },
  companyMetrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12
  },
  metricTag: {
    fontSize: 12,
    color: COLORS.textSecondary
  },
  metricBold: {
    fontWeight: '800',
    color: COLORS.textPrimary
  },
  empRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.bgPage
  },
  empInfo: {
    flex: 1,
    minWidth: 0
  },
  empName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary
  },
  empMeta: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2
  },
  empRev: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.success
  },
  feedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.bgPage
  },
  feedMain: {
    flex: 1,
    minWidth: 0
  },
  feedTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary
  },
  feedSub: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2
  },
  statusChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.full,
    flexShrink: 0
  },
  statusChipText: {
    fontSize: 10,
    fontWeight: '700'
  },
  feedAmount: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.brandPrimary,
    flexShrink: 0
  }
});

