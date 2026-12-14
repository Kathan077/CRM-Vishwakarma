import {
  ChevronRight,
  Eye,
  FileDown,
  MessageCircle,
  Package,
  Search,
  Share2,
  X
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { orderApi } from '../api/orderApi';
import { quotationApi } from '../api/quotationApi';
import CompanyScopeNotice from '../components/CompanyScopeNotice';
import MobileTopHeader from '../components/MobileTopHeader';
import WhatsAppTemplateSheet from '../components/WhatsAppTemplateSheet';
import { ORDER_STATUS_META, QUOTATION_STATUS_META } from '../config/constants';
import { COLORS, RADII, SPACING } from '../config/theme';
import { useCompany } from '../context/CompanyContext';
import { formatDate, formatINR } from '../utils/formatters';
import { openOrShareQuotationPdf } from '../utils/pdfHelper';
import { WA_TEMPLATE_CATEGORIES } from '../utils/whatsappTemplates';

const QUOTE_STATUSES = [
  'All',
  'DRAFT',
  'PENDING_APPROVAL',
  'APPROVED',
  'SENT',
  'ACCEPTED',
  'REJECTED'
];

const ORDER_STATUSES = [
  'All',
  'CONFIRMED',
  'IN_PRODUCTION',
  'READY_FOR_DISPATCH',
  'DISPATCHED',
  'DELIVERED',
  'CANCELLED'
];

export default function QuotationsScreen({ navigation }) {
  const { activeCompany, isAllCompaniesMode } = useCompany();
  const [tabMode, setTabMode] = useState('QUOTES');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const [quotations, setQuotations] = useState([]);
  const [orders, setOrders] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [pdfBusyKey, setPdfBusyKey] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [waQuote, setWaQuote] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchInput.trim()), 320);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    setStatusFilter('All');
  }, [tabMode]);

  const loadData = useCallback(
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
          ...(debouncedSearch ? { search: debouncedSearch } : {})
        };
        if (tabMode === 'QUOTES') {
          if (statusFilter !== 'All') params.status = statusFilter;
          const res = await quotationApi.listQuotations(params, activeCompany._id);
          setQuotations((prev) => (append ? [...prev, ...(res.items || [])] : res.items || []));
          setMeta(res.meta || { total: 0, page, totalPages: 1 });
        } else {
          if (statusFilter !== 'All') params.orderStatus = statusFilter;
          const res = await orderApi.listOrders(params, activeCompany._id);
          setOrders((prev) => (append ? [...prev, ...(res.items || [])] : res.items || []));
          setMeta(res.meta || { total: 0, page, totalPages: 1 });
        }
      } catch (err) {
        setErrorMsg(err?.message || 'Unable to load records.');
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [isAllCompaniesMode, activeCompany?._id, tabMode, statusFilter, debouncedSearch]
  );

  useEffect(() => {
    loadData({ page: 1, append: false });
  }, [loadData]);

  const handlePdfAction = async (quote, mode) => {
    const busyId = `${quote._id}-${mode}`;
    setPdfBusyKey(busyId);
    try {
      await openOrShareQuotationPdf({
        quotationId: quote._id,
        quotationNumber: quote.customRefNo || quote.quotationNumber,
        companyId: activeCompany?._id,
        mode
      });
    } catch (err) {
      Alert.alert('PDF Error', err?.message || 'Could not download Quotation PDF.');
    } finally {
      setPdfBusyKey('');
    }
  };

  const renderQuoteCard = ({ item: q }) => {
    const stMeta = QUOTATION_STATUS_META[q.status] || {
      label: q.status,
      color: COLORS.brandAccent,
      bg: COLORS.brandAccentSoft
    };
    const isOpeningPdf = pdfBusyKey === `${q._id}-preview`;
    const isSharingPdf = pdfBusyKey === `${q._id}-share`;

    return (
      <Pressable
        onPress={() =>
          navigation?.navigate?.('QuotationDetail', {
            quotationId: q._id,
            companyId: activeCompany?._id
          })
        }
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      >
        <View style={styles.cardTop}>
          <View style={styles.refWrap}>
            <Text style={styles.refText} numberOfLines={1}>
              {q.customRefNo || q.quotationNumber}
            </Text>
            {(q.revisionNumber || 0) > 0 && (
              <View style={styles.revChip}>
                <Text style={styles.revText}>Rev {q.revisionNumber}</Text>
              </View>
            )}
          </View>
          <View style={[styles.statusBadge, { backgroundColor: stMeta.bg }]}>
            <Text style={[styles.statusText, { color: stMeta.color }]}>{stMeta.label}</Text>
          </View>
        </View>

        <Text style={styles.buyerName} numberOfLines={1}>
          {q.customerSnapshot?.customerName || 'Customer'}
        </Text>
        <Text style={styles.subLine} numberOfLines={1}>
          {formatDate(q.quotationDate || q.createdAt)} ·{' '}
          {Array.isArray(q.items) ? q.items.length : 0} item(s) · By{' '}
          {q.createdByUser?.name || 'Team'}
        </Text>

        <View style={styles.amountBar}>
          <View>
            <Text style={styles.amountCaption}>Grand Total</Text>
            <Text style={styles.amountValue}>{formatINR(q.grandTotal || 0)}</Text>
          </View>
          <View style={styles.detailLink}>
            <Eye size={13} color={COLORS.brandAccent} />
            <Text style={styles.detailLinkText}>Details</Text>
            <ChevronRight size={14} color={COLORS.brandAccent} />
          </View>
        </View>

        <View style={styles.pdfRow}>
          <Pressable
            onPress={(e) => {
              e.stopPropagation?.();
              handlePdfAction(q, 'preview');
            }}
            disabled={Boolean(pdfBusyKey)}
            style={[styles.pdfBtn, styles.pdfOpenBtn]}
          >
            {isOpeningPdf ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <FileDown size={14} color="#ffffff" />
                <Text style={styles.pdfOpenText}>Open PDF</Text>
              </>
            )}
          </Pressable>

          <Pressable
            onPress={(e) => {
              e.stopPropagation?.();
              handlePdfAction(q, 'share');
            }}
            disabled={Boolean(pdfBusyKey)}
            style={[styles.pdfBtn, styles.pdfShareBtn]}
          >
            {isSharingPdf ? (
              <ActivityIndicator size="small" color={COLORS.brandPrimary} />
            ) : (
              <>
                <Share2 size={14} color={COLORS.brandPrimary} />
                <Text style={styles.pdfShareText}>Share PDF</Text>
              </>
            )}
          </Pressable>

          {Boolean(q.customerSnapshot?.mobileNumber) && (
            <Pressable
              onPress={(e) => {
                e.stopPropagation?.();
                setWaQuote(q);
              }}
              style={[styles.pdfBtn, styles.pdfWaBtn]}
            >
              <MessageCircle size={14} color={COLORS.success} />
              <Text style={styles.pdfWaText}>WhatsApp</Text>
            </Pressable>
          )}
        </View>
      </Pressable>
    );
  };

  const renderOrderCard = ({ item: ord }) => {
    const stMeta = ORDER_STATUS_META[ord.orderStatus] || {
      label: ord.orderStatus,
      color: COLORS.brandAccent,
      bg: COLORS.brandAccentSoft
    };

    return (
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <View style={styles.refWrap}>
            <Package size={14} color={COLORS.brandPrimary} />
            <Text style={styles.refText}>{ord.orderNumber}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: stMeta.bg }]}>
            <Text style={[styles.statusText, { color: stMeta.color }]}>{stMeta.label}</Text>
          </View>
        </View>

        <Text style={styles.buyerName} numberOfLines={1}>
          {ord.customerId?.customerName || 'Customer'}
        </Text>
        <Text style={styles.subLine} numberOfLines={1}>
          Order Date: {formatDate(ord.createdAt)} · Owner: {ord.assignedToUser?.name || 'Team'}
        </Text>
        {Boolean(ord.expectedDeliveryDate) && (
          <Text style={styles.subLine}>
            Expected Dispatch: {formatDate(ord.expectedDeliveryDate)}
          </Text>
        )}

        <View style={styles.amountBar}>
          <View>
            <Text style={styles.amountCaption}>Order Value</Text>
            <Text style={styles.amountValue}>{formatINR(ord.grandTotal || 0)}</Text>
          </View>
          <Text style={styles.subLine}>{Array.isArray(ord.items) ? ord.items.length : 0} items</Text>
        </View>
      </View>
    );
  };

  const statusChips = tabMode === 'QUOTES' ? QUOTE_STATUSES : ORDER_STATUSES;
  const activeMetaMap = tabMode === 'QUOTES' ? QUOTATION_STATUS_META : ORDER_STATUS_META;

  return (
    <View style={styles.screen}>
      <MobileTopHeader title={tabMode === 'QUOTES' ? 'Quotations' : 'Orders'} />

      {isAllCompaniesMode ? (
        <CompanyScopeNotice moduleName="Quotations & Orders" />
      ) : (
        <>
          <View style={styles.controlsWrap}>
            <View style={styles.segmented}>
              <Pressable
                onPress={() => setTabMode('QUOTES')}
                style={[styles.segBtn, tabMode === 'QUOTES' && styles.segBtnActive]}
              >
                <Text style={[styles.segText, tabMode === 'QUOTES' && styles.segTextActive]}>
                  Quotations {tabMode === 'QUOTES' ? `(${meta.total || 0})` : ''}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setTabMode('ORDERS')}
                style={[styles.segBtn, tabMode === 'ORDERS' && styles.segBtnActive]}
              >
                <Text style={[styles.segText, tabMode === 'ORDERS' && styles.segTextActive]}>
                  Orders {tabMode === 'ORDERS' ? `(${meta.total || 0})` : ''}
                </Text>
              </Pressable>
            </View>

            <View style={styles.searchBar}>
              <Search size={16} color={COLORS.textMuted} />
              <TextInput
                value={searchInput}
                onChangeText={setSearchInput}
                placeholder={
                  tabMode === 'QUOTES'
                    ? 'Search quote #, ref, customer...'
                    : 'Search order #, customer...'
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

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsScroll}
            >
              {statusChips.map((st) => {
                const active = statusFilter === st;
                const label = st === 'All' ? 'All' : activeMetaMap[st]?.label || st;
                return (
                  <Pressable
                    key={st}
                    onPress={() => setStatusFilter(st)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={COLORS.brandAccent} />
              <Text style={styles.mutedText}>
                Loading {tabMode === 'QUOTES' ? 'quotations' : 'orders'}...
              </Text>
            </View>
          ) : errorMsg ? (
            <View style={styles.centerBox}>
              <Text style={styles.errText}>{errorMsg}</Text>
              <Pressable style={styles.retryBtn} onPress={() => loadData({ page: 1 })}>
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            </View>
          ) : (
            <FlatList
              data={tabMode === 'QUOTES' ? quotations : orders}
              keyExtractor={(item) => String(item._id)}
              renderItem={tabMode === 'QUOTES' ? renderQuoteCard : renderOrderCard}
              contentContainerStyle={styles.listContent}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => loadData({ page: 1, isPull: true })}
                  colors={[COLORS.brandAccent]}
                />
              }
              onEndReached={() => {
                if (!loadingMore && meta.page < (meta.totalPages || 1)) {
                  loadData({ page: Number(meta.page || 1) + 1, append: true });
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
                    No {tabMode === 'QUOTES' ? 'quotations' : 'orders'} found
                  </Text>
                  <Text style={styles.emptySub}>Try changing status filter or search query.</Text>
                </View>
              }
            />
          )}
        </>
      )}

      <WhatsAppTemplateSheet
        visible={Boolean(waQuote)}
        category={WA_TEMPLATE_CATEGORIES.QUOTATION}
        record={waQuote}
        phoneNumber={waQuote?.customerSnapshot?.mobileNumber || ''}
        title={`WhatsApp · ${waQuote?.customRefNo || waQuote?.quotationNumber || 'Quotation'}`}
        onClose={() => setWaQuote(null)}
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
  refWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0
  },
  refText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.brandPrimary,
    flexShrink: 1
  },
  revChip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADII.full,
    backgroundColor: COLORS.brandAccentSoft
  },
  revText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.brandAccent
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.full,
    flexShrink: 0
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800'
  },
  buyerName: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary
  },
  subLine: {
    fontSize: 12,
    color: COLORS.textSecondary
  },
  amountBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: COLORS.bgPage
  },
  amountCaption: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase'
  },
  amountValue: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.brandPrimary
  },
  detailLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3
  },
  detailLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.brandAccent
  },
  pdfRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4
  },
  pdfBtn: {
    flex: 1,
    height: 36,
    borderRadius: RADII.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6
  },
  pdfOpenBtn: {
    backgroundColor: COLORS.brandPrimary
  },
  pdfShareBtn: {
    backgroundColor: COLORS.bgMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  pdfWaBtn: {
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: '#bbf7d0'
  },
  pdfWaText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.success
  },
  pdfOpenText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff'
  },
  pdfShareText: {
    fontSize: 12,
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
    color: COLORS.textMuted
  }
});

