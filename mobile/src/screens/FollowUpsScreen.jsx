import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  MessageCircle,
  Phone,
  UserCheck
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { followUpApi } from '../api/followUpApi';
import CompanyScopeNotice from '../components/CompanyScopeNotice';
import MobileTopHeader from '../components/MobileTopHeader';
import WhatsAppTemplateSheet from '../components/WhatsAppTemplateSheet';
import { FOLLOWUP_STATUS_META, ROLES } from '../config/constants';
import { COLORS, RADII, SPACING } from '../config/theme';
import { useAuth } from '../context/AuthContext';
import { useCompany } from '../context/CompanyContext';
import { formatAssigneesSummary, formatDateTime } from '../utils/formatters';
import { openDialer } from '../utils/phoneLinks';
import { WA_TEMPLATE_CATEGORIES } from '../utils/whatsappTemplates';

const BUCKETS = [
  { key: 'today', label: 'Today' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'completed', label: 'Completed' },
  { key: 'all', label: 'All' }
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const getCurrentIstMonth = () =>
  new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 7);

const shiftMonth = (monthStr, delta) => {
  const [y, m] = String(monthStr || getCurrentIstMonth()).split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};

const formatMonthTitle = (monthStr) => {
  const [y, m] = String(monthStr).split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1, 15));
  return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
};

export default function FollowUpsScreen({ navigation }) {
  const { user } = useAuth();
  const { activeCompany, isAllCompaniesMode } = useCompany();
  const isSalesEmployee = user?.role === ROLES.SALES_EMPLOYEE;
  const [waFollowUp, setWaFollowUp] = useState(null);

  const [viewMode, setViewMode] = useState('AGENDA');
  const [bucket, setBucket] = useState('today');
  const [month, setMonth] = useState(getCurrentIstMonth);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedEmpId, setSelectedEmpId] = useState('');

  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [calendarData, setCalendarData] = useState(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadAgenda = useCallback(
    async ({ page = 1, append = false, isPull = false } = {}) => {
      if (isAllCompaniesMode || !activeCompany?._id) {
        setLoading(false);
        return;
      }
      if (isPull) setRefreshing(true);
      else if (append) setLoadingMore(true);
      else setLoading(true);
      setErrorMsg('');

      try {
        const params = {
          page,
          limit: 20,
          ...(selectedEmpId ? { assignedTo: selectedEmpId } : {})
        };
        if (bucket === 'completed') params.status = 'COMPLETED';
        else if (bucket !== 'all') params.bucket = bucket;

        const [listRes, calRes] = await Promise.all([
          followUpApi.listFollowUps(params, activeCompany._id),
          page === 1
            ? followUpApi
                .getCalendarSummary(
                  { month, ...(selectedEmpId ? { assignedTo: selectedEmpId } : {}) },
                  activeCompany._id
                )
                .catch(() => null)
            : Promise.resolve(null)
        ]);

        setItems((prev) => (append ? [...prev, ...(listRes.items || [])] : listRes.items || []));
        setMeta(listRes.meta || { total: 0, page, totalPages: 1 });
        if (calRes) {
          setCalendarData(calRes);
          if (!selectedDate && calRes.todayKey) {
            setSelectedDate(calRes.todayKey);
          }
        }
      } catch (err) {
        setErrorMsg(err?.message || 'Unable to load follow-ups.');
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [isAllCompaniesMode, activeCompany?._id, bucket, month, selectedEmpId, selectedDate]
  );

  const loadCalendarOnly = useCallback(
    async (isPull = false) => {
      if (isAllCompaniesMode || !activeCompany?._id) {
        setLoading(false);
        return;
      }
      if (isPull) setRefreshing(true);
      else setLoading(true);
      setErrorMsg('');

      try {
        const calRes = await followUpApi.getCalendarSummary(
          { month, ...(selectedEmpId ? { assignedTo: selectedEmpId } : {}) },
          activeCompany._id
        );
        setCalendarData(calRes);
        if (!selectedDate || !selectedDate.startsWith(month)) {
          setSelectedDate(
            calRes?.todayKey?.startsWith(month) ? calRes.todayKey : `${month}-01`
          );
        }
      } catch (err) {
        setErrorMsg(err?.message || 'Unable to load follow-up calendar.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isAllCompaniesMode, activeCompany?._id, month, selectedEmpId, selectedDate]
  );

  useEffect(() => {
    if (viewMode === 'AGENDA') {
      loadAgenda({ page: 1, append: false });
    } else {
      loadCalendarOnly(false);
    }
  }, [viewMode, loadAgenda, loadCalendarOnly]);

  const empStats = useMemo(() => {
    if (!calendarData || isSalesEmployee) return [];
    return calendarData.todayEmployeeCounts || [];
  }, [calendarData, isSalesEmployee]);

  const calendarCells = useMemo(() => {
    const [y, m] = String(month).split('-').map(Number);
    const firstDay = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    const totalDays = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const cells = [];
    for (let i = 0; i < firstDay; i += 1) {
      cells.push({ empty: true, key: `pad-${i}` });
    }
    for (let day = 1; day <= totalDays; day += 1) {
      const dateKey = `${month}-${String(day).padStart(2, '0')}`;
      const info = calendarData?.byDate?.[dateKey] || null;
      cells.push({ empty: false, key: dateKey, day, dateKey, info });
    }
    return cells;
  }, [month, calendarData]);

  const calendarDayItems = useMemo(() => {
    const all = calendarData?.teamMonthItems || calendarData?.items || [];
    if (!selectedDate) return all;
    return all.filter((it) => {
      const key = new Date(it.scheduledAt).toLocaleDateString('en-CA', {
        timeZone: 'Asia/Kolkata'
      });
      return key === selectedDate;
    });
  }, [calendarData, selectedDate]);

  const openLinkedLead = (leadObj) => {
    if (!leadObj?._id) return;
    navigation?.navigate?.('LeadDetail', {
      leadId: leadObj._id,
      companyId: activeCompany?._id,
      leadTitle: leadObj.customerOrCompanyName || 'Lead Detail'
    });
  };

  const renderFollowUpCard = ({ item }) => {
    const entity = item.leadId || item.customerId || {};
    const companyName =
      item.leadId?.customerOrCompanyName || item.customerId?.customerName || 'Follow-up Task';
    const person = entity.contactPerson || '';
    const phone = entity.mobileNumber || '';
    const isOverdue =
      item.status === 'PENDING' && new Date(item.scheduledAt).getTime() < Date.now();
    const statusMeta = isOverdue
      ? { label: 'Overdue', color: COLORS.danger, bg: COLORS.dangerBg }
      : FOLLOWUP_STATUS_META[item.status] || FOLLOWUP_STATUS_META.PENDING;

    return (
      <View style={styles.fuCard}>
        <View style={styles.cardTop}>
          <View style={styles.timeRow}>
            <Clock size={13} color={isOverdue ? COLORS.danger : COLORS.brandPrimary} />
            <Text style={[styles.timeText, isOverdue && { color: COLORS.danger }]}>
              {formatDateTime(item.scheduledAt)}
            </Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: statusMeta.bg }]}>
            <Text style={[styles.statusText, { color: statusMeta.color }]}>
              {statusMeta.label}
            </Text>
          </View>
        </View>

        <Text style={styles.entityTitle} numberOfLines={1}>
          {companyName}
        </Text>
        <Text style={styles.entitySub} numberOfLines={1}>
          {person || 'Contact'} {phone ? `· ${phone}` : ''}{' '}
          {item.leadId?.leadNumber ? `· Lead #${item.leadId.leadNumber}` : ''}
        </Text>

        <View style={styles.noteBox}>
          <Text style={styles.noteText}>{item.reminderNote}</Text>
          {Boolean(item.outcomeRemarks) && (
            <Text style={styles.outcomeText}>Outcome: {item.outcomeRemarks}</Text>
          )}
        </View>

        <View style={styles.cardFoot}>
          <View style={styles.ownerRow}>
            <UserCheck size={12} color={COLORS.textMuted} />
            <Text style={styles.ownerText} numberOfLines={1}>
              {formatAssigneesSummary(item)}
            </Text>
          </View>

          <View style={styles.actionRow}>
            {Boolean(phone) && (
              <>
                <Pressable onPress={() => openDialer(phone)} style={styles.miniBtn}>
                  <Phone size={12} color={COLORS.brandPrimary} />
                  <Text style={styles.miniBtnText}>Call</Text>
                </Pressable>
                <Pressable
                  onPress={() => setWaFollowUp({ item, phone })}
                  style={[styles.miniBtn, styles.waMiniBtn]}
                >
                  <MessageCircle size={12} color={COLORS.success} />
                </Pressable>
              </>
            )}
            {Boolean(item.leadId?._id) && (
              <Pressable
                onPress={() => openLinkedLead(item.leadId)}
                style={[styles.miniBtn, styles.leadMiniBtn]}
              >
                <Text style={[styles.miniBtnText, { color: COLORS.brandAccent }]}>Lead</Text>
                <ExternalLink size={11} color={COLORS.brandAccent} />
              </Pressable>
            )}
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      <MobileTopHeader title="Follow-ups" />

      {isAllCompaniesMode ? (
        <CompanyScopeNotice moduleName="Follow-ups & Calendar" />
      ) : (
        <>
          <View style={styles.controlsWrap}>
            <View style={styles.segmented}>
              <Pressable
                onPress={() => setViewMode('AGENDA')}
                style={[styles.segBtn, viewMode === 'AGENDA' && styles.segBtnActive]}
              >
                <Text style={[styles.segText, viewMode === 'AGENDA' && styles.segTextActive]}>
                  Agenda ({meta.total || 0})
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setViewMode('CALENDAR')}
                style={[styles.segBtn, viewMode === 'CALENDAR' && styles.segBtnActive]}
              >
                <Text style={[styles.segText, viewMode === 'CALENDAR' && styles.segTextActive]}>
                  Calendar View
                </Text>
              </Pressable>
            </View>

            {viewMode === 'AGENDA' && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsScroll}
              >
                {BUCKETS.map((b) => {
                  const active = bucket === b.key;
                  return (
                    <Pressable
                      key={b.key}
                      onPress={() => setBucket(b.key)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {b.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}

            {empStats.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsScroll}
              >
                <Pressable
                  onPress={() => setSelectedEmpId('')}
                  style={[styles.empChip, !selectedEmpId && styles.empChipActive]}
                >
                  <Text style={[styles.empChipText, !selectedEmpId && styles.empChipTextActive]}>
                    All Team
                  </Text>
                </Pressable>
                {empStats.map((emp) => {
                  const active = selectedEmpId === String(emp.userId);
                  return (
                    <Pressable
                      key={emp.userId}
                      onPress={() => setSelectedEmpId(active ? '' : String(emp.userId))}
                      style={[styles.empChip, active && styles.empChipActive]}
                    >
                      <Text style={[styles.empChipText, active && styles.empChipTextActive]}>
                        {emp.name} ({emp.total || 0})
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>

          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={COLORS.brandAccent} />
              <Text style={styles.mutedText}>Loading follow-ups...</Text>
            </View>
          ) : errorMsg ? (
            <View style={styles.centerBox}>
              <Text style={styles.errText}>{errorMsg}</Text>
              <Pressable
                style={styles.retryBtn}
                onPress={() =>
                  viewMode === 'AGENDA' ? loadAgenda({ page: 1 }) : loadCalendarOnly(false)
                }
              >
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            </View>
          ) : (
            <FlatList
              data={viewMode === 'AGENDA' ? items : calendarDayItems}
              keyExtractor={(item) => String(item._id)}
              renderItem={renderFollowUpCard}
              contentContainerStyle={styles.listContent}
              ListHeaderComponent={
                viewMode === 'CALENDAR' ? (
                  <View style={styles.calendarCard}>
                    <View style={styles.calHeader}>
                      <Pressable
                        onPress={() => setMonth((prev) => shiftMonth(prev, -1))}
                        style={styles.calNavBtn}
                      >
                        <ChevronLeft size={18} color={COLORS.brandPrimary} />
                      </Pressable>
                      <View style={styles.calTitleWrap}>
                        <Calendar size={15} color={COLORS.brandAccent} />
                        <Text style={styles.calTitle}>{formatMonthTitle(month)}</Text>
                      </View>
                      <Pressable
                        onPress={() => setMonth((prev) => shiftMonth(prev, 1))}
                        style={styles.calNavBtn}
                      >
                        <ChevronRight size={18} color={COLORS.brandPrimary} />
                      </Pressable>
                    </View>

                    <View style={styles.weekRow}>
                      {WEEKDAYS.map((w) => (
                        <Text key={w} style={styles.weekText}>
                          {w}
                        </Text>
                      ))}
                    </View>

                    <View style={styles.calGrid}>
                      {calendarCells.map((cell) => {
                        if (cell.empty) {
                          return <View key={cell.key} style={styles.calCell} />;
                        }
                        const isSelected = selectedDate === cell.dateKey;
                        const isToday = calendarData?.todayKey === cell.dateKey;
                        const hasOverdue = (cell.info?.overdue || 0) > 0;
                        const hasPending = (cell.info?.pending || 0) > 0;
                        const hasCompleted = (cell.info?.completed || 0) > 0;

                        return (
                          <Pressable
                            key={cell.key}
                            onPress={() => setSelectedDate(cell.dateKey)}
                            style={[
                              styles.calCell,
                              isToday && styles.calCellToday,
                              isSelected && styles.calCellSelected
                            ]}
                          >
                            <Text
                              style={[
                                styles.calDayNum,
                                isToday && { color: COLORS.brandAccent, fontWeight: '800' },
                                isSelected && { color: '#ffffff', fontWeight: '800' }
                              ]}
                            >
                              {cell.day}
                            </Text>
                            <View style={styles.dotsRow}>
                              {hasOverdue && (
                                <View style={[styles.dot, { backgroundColor: COLORS.danger }]} />
                              )}
                              {hasPending && (
                                <View style={[styles.dot, { backgroundColor: COLORS.brandAccent }]} />
                              )}
                              {hasCompleted && !hasPending && !hasOverdue && (
                                <View style={[styles.dot, { backgroundColor: COLORS.success }]} />
                              )}
                            </View>
                          </Pressable>
                        );
                      })}
                    </View>

                    <Text style={styles.calSelectedNote}>
                      Showing {calendarDayItems.length} follow-up(s) on {selectedDate || month}
                    </Text>
                  </View>
                ) : null
              }
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() =>
                    viewMode === 'AGENDA'
                      ? loadAgenda({ page: 1, isPull: true })
                      : loadCalendarOnly(true)
                  }
                  colors={[COLORS.brandAccent]}
                />
              }
              onEndReached={() => {
                if (viewMode === 'AGENDA' && !loadingMore && meta.page < (meta.totalPages || 1)) {
                  loadAgenda({ page: Number(meta.page || 1) + 1, append: true });
                }
              }}
              onEndReachedThreshold={0.35}
              ListFooterComponent={
                loadingMore ? (
                  <ActivityIndicator
                    size="small"
                    color={COLORS.brandAccent}
                    style={{ marginVertical: 14 }}
                  />
                ) : null
              }
              ListEmptyComponent={
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyTitle}>No follow-ups here</Text>
                  <Text style={styles.emptySub}>
                    {viewMode === 'CALENDAR'
                      ? 'Tap another highlighted date on the calendar.'
                      : 'Try switching bucket tabs (Overdue / Upcoming / All).'}
                  </Text>
                </View>
              }
            />
          )}
        </>
      )}

      <WhatsAppTemplateSheet
        visible={Boolean(waFollowUp)}
        category={WA_TEMPLATE_CATEGORIES.FOLLOWUP}
        record={waFollowUp?.item || null}
        phoneNumber={waFollowUp?.phone || ''}
        title="Follow-Up WhatsApp"
        onClose={() => setWaFollowUp(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bgPage
  },
  controlsWrap: {
    backgroundColor: COLORS.bgCard,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 9
  },
  segmented: {
    flexDirection: 'row',
    marginHorizontal: SPACING.md,
    backgroundColor: COLORS.bgPage,
    borderRadius: RADII.md,
    padding: 3,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  segBtn: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    borderRadius: RADII.sm - 1
  },
  segBtnActive: {
    backgroundColor: COLORS.brandPrimary
  },
  segText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary
  },
  segTextActive: {
    color: '#ffffff'
  },
  chipsScroll: {
    paddingHorizontal: SPACING.md,
    gap: 7
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.full,
    backgroundColor: COLORS.bgMuted,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  chipActive: {
    backgroundColor: COLORS.brandAccent,
    borderColor: COLORS.brandAccent
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary
  },
  chipTextActive: {
    color: '#ffffff'
  },
  empChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.md,
    backgroundColor: COLORS.bgPage,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  empChipActive: {
    backgroundColor: COLORS.brandAccentSoft,
    borderColor: COLORS.brandAccent
  },
  empChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary
  },
  empChipTextActive: {
    color: COLORS.brandAccent,
    fontWeight: '700'
  },
  listContent: {
    padding: SPACING.md,
    gap: 11,
    paddingBottom: 28
  },
  calendarCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 4,
    gap: 10
  },
  calHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  calNavBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.bgMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  calTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  calTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary
  },
  weekRow: {
    flexDirection: 'row'
  },
  weekText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textMuted
  },
  calGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap'
  },
  calCell: {
    width: '14.2857%',
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
    gap: 2
  },
  calCellToday: {
    backgroundColor: COLORS.brandAccentSoft
  },
  calCellSelected: {
    backgroundColor: COLORS.brandPrimary
  },
  calDayNum: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 3,
    height: 5
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3
  },
  calSelectedNote: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textAlign: 'center',
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: COLORS.bgPage
  },
  fuCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5
  },
  timeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.brandPrimary
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.full
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800'
  },
  entityTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary
  },
  entitySub: {
    fontSize: 12,
    color: COLORS.textSecondary
  },
  noteBox: {
    padding: 10,
    borderRadius: RADII.md,
    backgroundColor: COLORS.bgMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4
  },
  noteText: {
    fontSize: 13,
    color: COLORS.textPrimary,
    lineHeight: 18
  },
  outcomeText: {
    fontSize: 12,
    color: COLORS.success,
    fontWeight: '600'
  },
  cardFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.bgPage,
    gap: 8
  },
  ownerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
    minWidth: 0
  },
  ownerText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  miniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADII.full,
    backgroundColor: COLORS.bgMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  waMiniBtn: {
    backgroundColor: COLORS.successBg,
    borderColor: '#bbf7d0'
  },
  leadMiniBtn: {
    backgroundColor: COLORS.brandAccentSoft,
    borderColor: 'rgba(37, 99, 235, 0.25)'
  },
  miniBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.brandPrimary
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
    gap: 10
  },
  mutedText: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontWeight: '600'
  },
  errText: {
    fontSize: 13,
    color: COLORS.danger,
    textAlign: 'center',
    fontWeight: '600'
  },
  retryBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: RADII.md,
    backgroundColor: COLORS.brandAccent
  },
  retryText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700'
  },
  emptyBox: {
    paddingVertical: 44,
    alignItems: 'center',
    gap: 6
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary
  },
  emptySub: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center'
  }
});

