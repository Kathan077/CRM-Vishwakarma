import {
  ChevronRight,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  UserCheck,
  X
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
  TextInput,
  View
} from 'react-native';
import { leadApi } from '../api/leadApi';
import CompanyScopeNotice from '../components/CompanyScopeNotice';
import MobileTopHeader from '../components/MobileTopHeader';
import WhatsAppTemplateSheet from '../components/WhatsAppTemplateSheet';
import { LEAD_STATUSES, LEAD_STATUS_COLORS } from '../config/constants';
import { COLORS, RADII, SPACING } from '../config/theme';
import { useCompany } from '../context/CompanyContext';
import { formatAssigneesSummary, formatDate } from '../utils/formatters';
import { openDialer } from '../utils/phoneLinks';
import { WA_TEMPLATE_CATEGORIES } from '../utils/whatsappTemplates';

const STAGE_CHIPS = ['All', ...LEAD_STATUSES];

export default function LeadsScreen({ navigation }) {
  const { activeCompany, isAllCompaniesMode } = useCompany();
  const [viewMode, setViewMode] = useState('LIST');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedStage, setSelectedStage] = useState('All');

  const [leads, setLeads] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [pipelineMap, setPipelineMap] = useState({});
  const [pipelineStage, setPipelineStage] = useState(LEAD_STATUSES[0]);

  const [loading, setLoading] = useState(true);
  const [waLead, setWaLead] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchInput.trim()), 320);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadList = useCallback(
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
          ...(selectedStage !== 'All' ? { status: selectedStage } : {}),
          ...(debouncedSearch ? { search: debouncedSearch } : {})
        };
        const res = await leadApi.listLeads(params, activeCompany._id);
        setLeads((prev) => (append ? [...prev, ...(res.items || [])] : res.items || []));
        setMeta(res.meta || { total: 0, page, totalPages: 1 });
      } catch (err) {
        setErrorMsg(err?.message || 'Unable to fetch leads.');
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [isAllCompaniesMode, activeCompany?._id, selectedStage, debouncedSearch]
  );

  const loadPipeline = useCallback(
    async (isPull = false) => {
      if (isAllCompaniesMode || !activeCompany?._id) {
        setLoading(false);
        return;
      }
      if (isPull) setRefreshing(true);
      else setLoading(true);
      setErrorMsg('');

      try {
        const data = await leadApi.getLeadPipeline({}, activeCompany._id);
        setPipelineMap(data || {});
      } catch (err) {
        setErrorMsg(err?.message || 'Unable to load pipeline stages.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isAllCompaniesMode, activeCompany?._id]
  );

  useEffect(() => {
    if (viewMode === 'LIST') {
      loadList({ page: 1, append: false });
    } else {
      loadPipeline(false);
    }
  }, [viewMode, loadList, loadPipeline]);

  const pipelineCards = useMemo(() => {
    const list = Array.isArray(pipelineMap[pipelineStage]) ? pipelineMap[pipelineStage] : [];
    if (!debouncedSearch) return list;
    const q = debouncedSearch.toLowerCase();
    return list.filter(
      (l) =>
        String(l.customerOrCompanyName || '').toLowerCase().includes(q) ||
        String(l.contactPerson || '').toLowerCase().includes(q) ||
        String(l.leadNumber || '').toLowerCase().includes(q) ||
        String(l.city || '').toLowerCase().includes(q)
    );
  }, [pipelineMap, pipelineStage, debouncedSearch]);

  const openLeadDetail = (lead) => {
    navigation?.navigate?.('LeadDetail', {
      leadId: lead._id,
      companyId: activeCompany?._id,
      leadTitle: lead.customerOrCompanyName || `Lead #${lead.leadNumber || ''}`
    });
  };

  const renderLeadCard = ({ item: lead }) => {
    const stageColor = LEAD_STATUS_COLORS[lead.status] || COLORS.brandAccent;
    const assigneeLabel = formatAssigneesSummary(lead);
    const locationStr = [lead.city, lead.state].filter(Boolean).join(', ');

    return (
      <Pressable
        onPress={() => openLeadDetail(lead)}
        style={({ pressed }) => [styles.leadCard, pressed && styles.cardPressed]}
      >
        <View style={styles.cardTop}>
          <View style={styles.numRow}>
            <Text style={styles.leadNum}>#{lead.leadNumber || '—'}</Text>
            <Text style={styles.dateText}>{formatDate(lead.creationDate || lead.createdAt)}</Text>
          </View>
          <View style={[styles.stagePill, { backgroundColor: `${stageColor}18` }]}>
            <Text style={[styles.stageText, { color: stageColor }]}>{lead.status}</Text>
          </View>
        </View>

        <Text style={styles.companyName} numberOfLines={1}>
          {lead.customerOrCompanyName}
        </Text>
        <Text style={styles.personText} numberOfLines={1}>
          {lead.contactPerson || 'Contact Person'} · {lead.mobileNumber || 'No Mobile'}
        </Text>

        <View style={styles.metaRow}>
          {Boolean(locationStr) && (
            <View style={styles.metaChip}>
              <MapPin size={12} color={COLORS.textMuted} />
              <Text style={styles.metaChipText} numberOfLines={1}>
                {locationStr}
              </Text>
            </View>
          )}
          <View style={styles.metaChip}>
            <UserCheck size={12} color={COLORS.brandPrimary} />
            <Text style={styles.metaChipText} numberOfLines={1}>
              {assigneeLabel}
            </Text>
          </View>
        </View>

        {Array.isArray(lead.labelIds) && lead.labelIds.length > 0 && (
          <View style={styles.labelsRow}>
            {lead.labelIds.slice(0, 3).map((lbl) => (
              <View
                key={lbl._id || lbl.name}
                style={[styles.labelTag, { backgroundColor: `${lbl.color || '#2563eb'}18` }]}
              >
                <Text style={[styles.labelTagText, { color: lbl.color || '#2563eb' }]}>
                  {lbl.name}
                </Text>
              </View>
            ))}
          </View>
        )}

        <View style={styles.cardFoot}>
          <View style={styles.quickActions}>
            <Pressable
              onPress={(e) => {
                e.stopPropagation?.();
                openDialer(lead.mobileNumber);
              }}
              style={styles.actionPill}
            >
              <Phone size={13} color={COLORS.brandPrimary} />
              <Text style={styles.actionText}>Call</Text>
            </Pressable>
            <Pressable
              onPress={(e) => {
                e.stopPropagation?.();
                setWaLead(lead);
              }}
              style={[styles.actionPill, styles.waPill]}
            >
              <MessageCircle size={13} color={COLORS.success} />
              <Text style={[styles.actionText, { color: COLORS.success }]}>WhatsApp</Text>
            </Pressable>
          </View>

          <View style={styles.openLink}>
            <Text style={styles.openText}>View 360</Text>
            <ChevronRight size={14} color={COLORS.brandAccent} />
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.screen}>
      <MobileTopHeader title="Leads" />

      {isAllCompaniesMode ? (
        <CompanyScopeNotice moduleName="Leads & Pipeline" />
      ) : (
        <>
          <View style={styles.controlsWrap}>
            <View style={styles.modeRow}>
              <View style={styles.segmented}>
                <Pressable
                  onPress={() => setViewMode('LIST')}
                  style={[styles.segBtn, viewMode === 'LIST' && styles.segBtnActive]}
                >
                  <Text style={[styles.segText, viewMode === 'LIST' && styles.segTextActive]}>
                    All Leads ({meta.total || 0})
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setViewMode('PIPELINE')}
                  style={[styles.segBtn, viewMode === 'PIPELINE' && styles.segBtnActive]}
                >
                  <Text style={[styles.segText, viewMode === 'PIPELINE' && styles.segTextActive]}>
                    Pipeline Stages
                  </Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.searchBar}>
              <Search size={16} color={COLORS.textMuted} />
              <TextInput
                value={searchInput}
                onChangeText={setSearchInput}
                placeholder="Search company, person, mobile, city..."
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

            {viewMode === 'LIST' ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsScroll}
              >
                {STAGE_CHIPS.map((stage) => {
                  const active = selectedStage === stage;
                  return (
                    <Pressable
                      key={stage}
                      onPress={() => setSelectedStage(stage)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{stage}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsScroll}
              >
                {LEAD_STATUSES.map((stage) => {
                  const active = pipelineStage === stage;
                  const count = Array.isArray(pipelineMap[stage]) ? pipelineMap[stage].length : 0;
                  return (
                    <Pressable
                      key={stage}
                      onPress={() => setPipelineStage(stage)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {stage} ({count})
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
              <Text style={styles.mutedText}>Loading leads...</Text>
            </View>
          ) : errorMsg ? (
            <View style={styles.centerBox}>
              <Text style={styles.errText}>{errorMsg}</Text>
              <Pressable
                style={styles.retryBtn}
                onPress={() =>
                  viewMode === 'LIST' ? loadList({ page: 1 }) : loadPipeline(false)
                }
              >
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            </View>
          ) : (
            <FlatList
              data={viewMode === 'LIST' ? leads : pipelineCards}
              keyExtractor={(item) => String(item._id)}
              renderItem={renderLeadCard}
              contentContainerStyle={styles.listContent}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() =>
                    viewMode === 'LIST' ? loadList({ page: 1, isPull: true }) : loadPipeline(true)
                  }
                  colors={[COLORS.brandAccent]}
                />
              }
              onEndReached={() => {
                if (
                  viewMode === 'LIST' &&
                  !loadingMore &&
                  meta.page < (meta.totalPages || 1)
                ) {
                  loadList({ page: Number(meta.page || 1) + 1, append: true });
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
                  <Text style={styles.emptyTitle}>No leads found</Text>
                  <Text style={styles.emptySub}>
                    Try changing your stage filter or search term.
                  </Text>
                </View>
              }
            />
          )}
        </>
      )}

      <WhatsAppTemplateSheet
        visible={Boolean(waLead)}
        category={WA_TEMPLATE_CATEGORIES.LEAD}
        record={waLead}
        phoneNumber={waLead?.mobileNumber || ''}
        title={waLead ? `WhatsApp · ${waLead.customerOrCompanyName}` : 'Lead WhatsApp'}
        onClose={() => setWaLead(null)}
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
  modeRow: {
    paddingHorizontal: SPACING.md
  },
  segmented: {
    flexDirection: 'row',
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
  leadCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
    shadowColor: COLORS.brandPrimaryDark,
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2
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
  numRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  leadNum: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.brandAccent
  },
  dateText: {
    fontSize: 11,
    color: COLORS.textMuted
  },
  stagePill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADII.full
  },
  stageText: {
    fontSize: 11,
    fontWeight: '700'
  },
  companyName: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary
  },
  personText: {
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
    gap: 4,
    maxWidth: '58%'
  },
  metaChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary
  },
  labelsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2
  },
  labelTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.full
  },
  labelTagText: {
    fontSize: 10,
    fontWeight: '700'
  },
  cardFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: COLORS.bgPage
  },
  quickActions: {
    flexDirection: 'row',
    gap: 8
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.full,
    backgroundColor: COLORS.bgMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  waPill: {
    backgroundColor: COLORS.successBg,
    borderColor: '#bbf7d0'
  },
  actionText: {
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
    paddingVertical: 48,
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

