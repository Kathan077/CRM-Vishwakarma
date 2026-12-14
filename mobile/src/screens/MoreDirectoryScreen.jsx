import {
  Award,
  BarChart3,
  Building2,
  ChevronRight,
  Factory,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  UserCheck,
  X
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { contactApi } from '../api/contactApi';
import { customerApi } from '../api/customerApi';
import { reportApi } from '../api/reportApi';
import CompanyScopeNotice from '../components/CompanyScopeNotice';
import MobileTopHeader from '../components/MobileTopHeader';
import WhatsAppTemplateSheet from '../components/WhatsAppTemplateSheet';
import { CONTACT_STATUS_META, QUOTATION_STATUS_META, ROLES } from '../config/constants';
import { COLORS, RADII, SPACING } from '../config/theme';
import { useAuth } from '../context/AuthContext';
import { useCompany } from '../context/CompanyContext';
import { formatAssigneesSummary, formatCompactINR, formatDate, formatINR } from '../utils/formatters';
import { openDialer } from '../utils/phoneLinks';
import { WA_TEMPLATE_CATEGORIES } from '../utils/whatsappTemplates';

const CONTACT_STATUS_CHIPS = ['All', 'NEW', 'QUALIFIED', 'CONVERTED_TO_LEAD', 'ARCHIVED'];

export default function MoreDirectoryScreen({ navigation }) {
  const { user } = useAuth();
  const { activeCompany, isAllCompaniesMode, isSuperAdmin } = useCompany();

  const [section, setSection] = useState('CONTACTS');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [contactStatus, setContactStatus] = useState('All');

  const [contacts, setContacts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [companyReport, setCompanyReport] = useState(null);
  const [empReport, setEmpReport] = useState([]);
  const [consolidatedReport, setConsolidatedReport] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [waTarget, setWaTarget] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchInput.trim()), 320);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadSection = useCallback(
    async ({ page = 1, append = false, isPull = false } = {}) => {
      if (section !== 'REPORTS' && (isAllCompaniesMode || !activeCompany?._id)) {
        setLoading(false);
        return;
      }

      if (isPull) setRefreshing(true);
      else if (append) setLoadingMore(true);
      else setLoading(true);
      setErrorMsg('');

      try {
        if (section === 'CONTACTS') {
          const params = {
            page,
            limit: 20,
            ...(contactStatus !== 'All' ? { status: contactStatus } : {}),
            ...(debouncedSearch ? { search: debouncedSearch } : {})
          };
          const res = await contactApi.listContacts(params, activeCompany._id);
          setContacts((prev) => (append ? [...prev, ...(res.items || [])] : res.items || []));
          setMeta(res.meta || { total: 0, page, totalPages: 1 });
        } else if (section === 'CUSTOMERS') {
          const params = {
            page,
            limit: 20,
            ...(debouncedSearch ? { search: debouncedSearch } : {})
          };
          const res = await customerApi.listCustomers(params, activeCompany._id);
          setCustomers((prev) => (append ? [...prev, ...(res.items || [])] : res.items || []));
          setMeta(res.meta || { total: 0, page, totalPages: 1 });
        } else {
          if (isAllCompaniesMode) {
            if (isSuperAdmin) {
              const res = await reportApi.getConsolidatedReport();
              setConsolidatedReport(res?.companies || []);
            } else {
              setConsolidatedReport([]);
            }
          } else if (activeCompany?._id) {
            const [salesRes, empRes] = await Promise.all([
              reportApi.getCompanySalesReport({}, activeCompany._id),
              reportApi.getEmployeePerformanceReport({}, activeCompany._id).catch(() => ({ rows: [] }))
            ]);
            setCompanyReport(salesRes);
            setEmpReport(empRes?.rows || empRes?.employees || []);
          }
        }
      } catch (err) {
        setErrorMsg(err?.message || 'Unable to load section data.');
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [section, isAllCompaniesMode, isSuperAdmin, activeCompany?._id, contactStatus, debouncedSearch]
  );

  useEffect(() => {
    loadSection({ page: 1, append: false });
  }, [loadSection]);

  const renderContactCard = ({ item: c }) => {
    const stMeta = CONTACT_STATUS_META[c.status] || CONTACT_STATUS_META.NEW;
    const loc = [c.city, c.state].filter(Boolean).join(', ');
    const phoneDisplay = `${c.countryCode ? `${c.countryCode} ` : ''}${c.mobileNumber || ''}`.trim();

    return (
      <Pressable
        onPress={() =>
          navigation?.navigate?.('ContactDetail', {
            contactId: c._id,
            companyId: activeCompany?._id
          })
        }
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      >
        <View style={styles.cardTop}>
          <View style={styles.numWrap}>
            <Text style={styles.numText}>#{c.contactNumber || '—'}</Text>
            <Text style={styles.dateText}>{formatDate(c.creationDate || c.createdAt)}</Text>
          </View>
          <View style={[styles.badge, { backgroundColor: stMeta.bg }]}>
            <Text style={[styles.badgeText, { color: stMeta.color }]}>{stMeta.label}</Text>
          </View>
        </View>

        <Text style={styles.title} numberOfLines={1}>
          {c.companyName}
        </Text>
        <Text style={styles.subLine} numberOfLines={1}>
          {c.contactPerson || '—'}
          {c.designation ? ` (${c.designation})` : ''} · {phoneDisplay || 'No Mobile'}
        </Text>

        <View style={styles.metaRow}>
          {Boolean(loc) && (
            <View style={styles.metaChip}>
              <MapPin size={12} color={COLORS.textMuted} />
              <Text style={styles.metaText} numberOfLines={1}>
                {loc}
              </Text>
            </View>
          )}
          {Boolean(c.industryType) && (
            <View style={styles.metaChip}>
              <Factory size={12} color={COLORS.textMuted} />
              <Text style={styles.metaText} numberOfLines={1}>
                {c.industryType}
              </Text>
            </View>
          )}
          <View style={styles.metaChip}>
            <UserCheck size={12} color={COLORS.brandPrimary} />
            <Text style={styles.metaText} numberOfLines={1}>
              {formatAssigneesSummary(c)}
            </Text>
          </View>
        </View>

        <View style={styles.cardFoot}>
          <View style={styles.quickBtns}>
            <Pressable
              onPress={(e) => {
                e.stopPropagation?.();
                openDialer(phoneDisplay);
              }}
              style={styles.miniBtn}
            >
              <Phone size={12} color={COLORS.brandPrimary} />
              <Text style={styles.miniBtnText}>Call</Text>
            </Pressable>
            <Pressable
              onPress={(e) => {
                e.stopPropagation?.();
                setWaTarget({
                  record: c,
                  phone: phoneDisplay,
                  title: c.companyName || c.contactPerson || 'Contact WhatsApp'
                });
              }}
              style={[styles.miniBtn, styles.waBtn]}
            >
              <MessageCircle size={12} color={COLORS.success} />
              <Text style={[styles.miniBtnText, { color: COLORS.success }]}>WhatsApp</Text>
            </Pressable>
          </View>
          <View style={styles.openLink}>
            <Text style={styles.openText}>Details</Text>
            <ChevronRight size={14} color={COLORS.brandAccent} />
          </View>
        </View>
      </Pressable>
    );
  };

  const renderCustomerCard = ({ item: cust }) => {
    const loc = [cust.city, cust.state].filter(Boolean).join(', ');
    return (
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <Text style={styles.title} numberOfLines={1}>
            {cust.customerName}
          </Text>
          {Boolean(cust.gstNumber) && (
            <View style={styles.gstPill}>
              <Text style={styles.gstText}>{cust.gstNumber}</Text>
            </View>
          )}
        </View>
        <Text style={styles.subLine} numberOfLines={1}>
          {cust.contactPerson || '—'} · {cust.mobileNumber || '—'}
        </Text>
        <View style={styles.metaRow}>
          {Boolean(loc) && (
            <View style={styles.metaChip}>
              <MapPin size={12} color={COLORS.textMuted} />
              <Text style={styles.metaText}>{loc}</Text>
            </View>
          )}
          <View style={styles.metaChip}>
            <UserCheck size={12} color={COLORS.brandPrimary} />
            <Text style={styles.metaText}>{cust.assignedToUser?.name || 'Unassigned'}</Text>
          </View>
        </View>
        <View style={styles.cardFoot}>
          <View style={styles.quickBtns}>
            <Pressable onPress={() => openDialer(cust.mobileNumber)} style={styles.miniBtn}>
              <Phone size={12} color={COLORS.brandPrimary} />
              <Text style={styles.miniBtnText}>Call</Text>
            </Pressable>
            <Pressable
              onPress={() =>
                setWaTarget({
                  record: cust,
                  phone: cust.mobileNumber,
                  title: cust.customerName || 'Customer WhatsApp'
                })
              }
              style={[styles.miniBtn, styles.waBtn]}
            >
              <MessageCircle size={12} color={COLORS.success} />
              <Text style={[styles.miniBtnText, { color: COLORS.success }]}>WhatsApp</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  };

  const renderReportsBody = () => {
    if (isAllCompaniesMode) {
      if (!isSuperAdmin || user?.role !== ROLES.SUPER_ADMIN) {
        return <CompanyScopeNotice moduleName="Reports" />;
      }
      return (
        <ScrollView
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadSection({ isPull: true })}
              colors={[COLORS.brandAccent]}
            />
          }
        >
          <View style={styles.sectionHeaderBox}>
            <BarChart3 size={16} color={COLORS.brandPrimary} />
            <Text style={styles.sectionHeaderTitle}>Consolidated Multi-Company Report</Text>
          </View>

          {consolidatedReport.map((comp) => (
            <View key={String(comp.companyId)} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.numWrap}>
                  <Building2 size={15} color={COLORS.brandPrimary} />
                  <Text style={styles.title} numberOfLines={1}>
                    {comp.companyName}
                  </Text>
                </View>
                <Text style={styles.convRateText}>{comp.conversionRate || 0}% Win</Text>
              </View>
              <View style={styles.reportGrid}>
                <View style={styles.reportStat}>
                  <Text style={styles.rLabel}>Leads</Text>
                  <Text style={styles.rVal}>{comp.leadsCount || 0}</Text>
                </View>
                <View style={styles.reportStat}>
                  <Text style={styles.rLabel}>Quotes</Text>
                  <Text style={styles.rVal}>
                    {comp.quotationsCount || 0} ({formatCompactINR(comp.quotationsValue || 0)})
                  </Text>
                </View>
                <View style={styles.reportStat}>
                  <Text style={styles.rLabel}>Orders Revenue</Text>
                  <Text style={[styles.rVal, { color: COLORS.success }]}>
                    {formatINR(comp.ordersValue || 0)}
                  </Text>
                </View>
                <View style={styles.reportStat}>
                  <Text style={styles.rLabel}>Total GST</Text>
                  <Text style={styles.rVal}>{formatCompactINR(comp.totalGst || 0)}</Text>
                </View>
              </View>
            </View>
          ))}
        </ScrollView>
      );
    }

    const s = companyReport?.summary || {};
    const breakdown = companyReport?.quotationBreakdown || [];

    return (
      <ScrollView
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadSection({ isPull: true })}
            colors={[COLORS.brandAccent]}
          />
        }
      >
        <View style={styles.card}>
          <Text style={styles.sectionHeaderTitle}>Company Sales &amp; Tax Summary</Text>
          <View style={styles.reportGrid}>
            <View style={styles.reportStat}>
              <Text style={styles.rLabel}>Orders Revenue</Text>
              <Text style={[styles.rVal, { color: COLORS.success }]}>
                {formatINR(s.ordersValue || 0)}
              </Text>
            </View>
            <View style={styles.reportStat}>
              <Text style={styles.rLabel}>Quoted Value</Text>
              <Text style={styles.rVal}>{formatCompactINR(s.quotationsValue || 0)}</Text>
            </View>
            <View style={styles.reportStat}>
              <Text style={styles.rLabel}>Lead Win Rate</Text>
              <Text style={styles.rVal}>{s.conversionRate || 0}%</Text>
            </View>
            <View style={styles.reportStat}>
              <Text style={styles.rLabel}>Quote Win Rate</Text>
              <Text style={styles.rVal}>{s.quoteWinRate || 0}%</Text>
            </View>
            <View style={styles.reportStat}>
              <Text style={styles.rLabel}>Total GST</Text>
              <Text style={styles.rVal}>{formatCompactINR(s.totalGst || 0)}</Text>
            </View>
            <View style={styles.reportStat}>
              <Text style={styles.rLabel}>Overdue Follow-ups</Text>
              <Text style={[styles.rVal, { color: COLORS.danger }]}>
                {s.overdueFollowUpsCount || 0}
              </Text>
            </View>
          </View>
        </View>

        {breakdown.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.sectionHeaderTitle}>Quotations by Status</Text>
            {breakdown.map((row) => {
              const metaRow = QUOTATION_STATUS_META[row.status] || {
                label: row.status,
                color: COLORS.brandPrimary,
                bg: COLORS.bgMuted
              };
              return (
                <View key={row.status} style={styles.breakdownRow}>
                  <View style={[styles.badge, { backgroundColor: metaRow.bg }]}>
                    <Text style={[styles.badgeText, { color: metaRow.color }]}>{metaRow.label}</Text>
                  </View>
                  <Text style={styles.subLine}>{row.count} quotes</Text>
                  <Text style={styles.rVal}>{formatCompactINR(row.totalValue || 0)}</Text>
                </View>
              );
            })}
          </View>
        )}

        {empReport.length > 0 && (
          <View style={styles.card}>
            <View style={styles.sectionHeaderBox}>
              <Award size={15} color={COLORS.brandPrimary} />
              <Text style={styles.sectionHeaderTitle}>Executive Report</Text>
            </View>
            {empReport.map((emp) => (
              <View key={emp.employeeId} style={styles.empRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.empName}>{emp.name}</Text>
                  <Text style={styles.subLine}>
                    Leads: {emp.leadsAssigned} · Quotes: {emp.quotationsCount} · Orders:{' '}
                    {emp.ordersCount}
                  </Text>
                </View>
                <Text style={[styles.rVal, { color: COLORS.success }]}>
                  {formatCompactINR(emp.revenue || 0)}
                </Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    );
  };

  const needsCompany = section !== 'REPORTS' && isAllCompaniesMode;

  return (
    <View style={styles.screen}>
      <MobileTopHeader title="Directory & Reports" />

      <View style={styles.controlsWrap}>
        <View style={styles.segmented}>
          {[
            { key: 'CONTACTS', label: 'Contacts' },
            { key: 'CUSTOMERS', label: 'Customers' },
            { key: 'REPORTS', label: 'Reports' }
          ].map((item) => {
            const active = section === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => {
                  setSection(item.key);
                  setSearchInput('');
                }}
                style={[styles.segBtn, active && styles.segBtnActive]}
              >
                <Text style={[styles.segText, active && styles.segTextActive]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {!needsCompany && section !== 'REPORTS' && (
          <>
            <View style={styles.searchBar}>
              <Search size={16} color={COLORS.textMuted} />
              <TextInput
                value={searchInput}
                onChangeText={setSearchInput}
                placeholder={
                  section === 'CONTACTS'
                    ? 'Search company, contact, mobile, city...'
                    : 'Search customer name, GSTIN, mobile...'
                }
                placeholderTextColor={COLORS.textMuted}
                style={styles.searchInput}
                returnKeyType="search"
              />
              {Boolean(searchInput) && (
                <Pressable onPress={() => setSearchInput('')} hitSlop={8}>
                  <X size={16} color={COLORS.textMuted} />
                </Pressable>
              )}
            </View>

            {section === 'CONTACTS' && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsScroll}
              >
                {CONTACT_STATUS_CHIPS.map((st) => {
                  const active = contactStatus === st;
                  const label = st === 'All' ? 'All' : CONTACT_STATUS_META[st]?.label || st;
                  return (
                    <Pressable
                      key={st}
                      onPress={() => setContactStatus(st)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </>
        )}
      </View>

      {needsCompany ? (
        <CompanyScopeNotice
          moduleName={section === 'CONTACTS' ? 'Contacts Directory' : 'Customers'}
        />
      ) : loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.brandAccent} />
          <Text style={styles.mutedText}>Loading data...</Text>
        </View>
      ) : errorMsg ? (
        <View style={styles.centerBox}>
          <Text style={styles.errText}>{errorMsg}</Text>
          <Pressable style={styles.retryBtn} onPress={() => loadSection({ page: 1 })}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : section === 'REPORTS' ? (
        renderReportsBody()
      ) : (
        <FlatList
          data={section === 'CONTACTS' ? contacts : customers}
          keyExtractor={(item) => String(item._id)}
          renderItem={section === 'CONTACTS' ? renderContactCard : renderCustomerCard}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadSection({ page: 1, isPull: true })}
              colors={[COLORS.brandAccent]}
            />
          }
          onEndReached={() => {
            if (!loadingMore && meta.page < (meta.totalPages || 1)) {
              loadSection({ page: Number(meta.page || 1) + 1, append: true });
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
              <Text style={styles.emptyTitle}>
                No {section === 'CONTACTS' ? 'contacts' : 'customers'} found
              </Text>
              <Text style={styles.emptySub}>Try adjusting filters or search query.</Text>
            </View>
          }
        />
      )}

      <WhatsAppTemplateSheet
        visible={Boolean(waTarget)}
        category={WA_TEMPLATE_CATEGORIES.LEAD}
        record={waTarget?.record || null}
        phoneNumber={waTarget?.phone || ''}
        title={waTarget?.title ? `WhatsApp · ${waTarget.title}` : 'WhatsApp Message'}
        onClose={() => setWaTarget(null)}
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
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: SPACING.md,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: RADII.md,
    backgroundColor: COLORS.bgMuted,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textPrimary,
    paddingVertical: 0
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
  listContent: {
    padding: SPACING.md,
    gap: 11,
    paddingBottom: 28
  },
  card: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6
  },
  cardPressed: {
    opacity: 0.85
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  numWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0
  },
  numText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.brandAccent
  },
  dateText: {
    fontSize: 11,
    color: COLORS.textMuted
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.full,
    flexShrink: 0
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800'
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    flexShrink: 1
  },
  subLine: {
    fontSize: 12,
    color: COLORS.textSecondary
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 2
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4
  },
  metaText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary
  },
  gstPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.full,
    backgroundColor: COLORS.bgMuted,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  gstText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.brandPrimary
  },
  cardFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.bgPage
  },
  quickBtns: {
    flexDirection: 'row',
    gap: 8
  },
  miniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.full,
    backgroundColor: COLORS.bgMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  waBtn: {
    backgroundColor: COLORS.successBg,
    borderColor: '#bbf7d0'
  },
  miniBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.brandPrimary
  },
  openLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2
  },
  openText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.brandAccent
  },
  sectionHeaderBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7
  },
  sectionHeaderTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary
  },
  convRateText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.brandAccent
  },
  reportGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4
  },
  reportStat: {
    minWidth: '47%',
    flex: 1,
    padding: 10,
    borderRadius: RADII.md,
    backgroundColor: COLORS.bgMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 3
  },
  rLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted
  },
  rVal: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.bgPage
  },
  empRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.bgPage
  },
  empName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary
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
    color: COLORS.textMuted
  }
});

