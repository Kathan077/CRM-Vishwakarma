import {
  ArrowLeft,
  FileDown,
  Landmark,
  Lock,
  MessageCircle,
  Phone,
  Share2
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { quotationApi } from '../api/quotationApi';
import WhatsAppTemplateSheet from '../components/WhatsAppTemplateSheet';
import { QUOTATION_STATUS_META } from '../config/constants';
import { COLORS, RADII, SPACING } from '../config/theme';
import { formatDate, formatINR } from '../utils/formatters';
import { openOrShareQuotationPdf } from '../utils/pdfHelper';
import { openDialer } from '../utils/phoneLinks';
import { WA_TEMPLATE_CATEGORIES } from '../utils/whatsappTemplates';

export default function QuotationDetailScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { quotationId, companyId } = route?.params || {};

  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pdfModeBusy, setPdfModeBusy] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [waSheetOpen, setWaSheetOpen] = useState(false);

  const fetchQuote = useCallback(
    async (isPull = false) => {
      if (!quotationId) return;
      if (isPull) setRefreshing(true);
      else setLoading(true);
      setErrorMsg('');

      try {
        const data = await quotationApi.getQuotation(quotationId, companyId);
        setQuote(data);
      } catch (err) {
        setErrorMsg(err?.message || 'Unable to load quotation details.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [quotationId, companyId]
  );

  useEffect(() => {
    fetchQuote(false);
  }, [fetchQuote]);

  const handlePdf = async (mode) => {
    if (!quote) return;
    setPdfModeBusy(mode);
    try {
      await openOrShareQuotationPdf({
        quotationId: quote._id,
        quotationNumber: quote.customRefNo || quote.quotationNumber,
        companyId,
        mode
      });
    } catch (err) {
      Alert.alert('PDF Error', err?.message || 'Could not download Quotation PDF.');
    } finally {
      setPdfModeBusy('');
    }
  };

  const stMeta = QUOTATION_STATUS_META[quote?.status] || {
    label: quote?.status || 'Draft',
    color: COLORS.brandAccent,
    bg: COLORS.brandAccentSoft
  };
  const bank = quote?.companySnapshot?.bankDetails || {};
  const buyer = quote?.customerSnapshot || {};

  return (
    <View style={styles.screen}>
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 8) + 4 }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn} hitSlop={8}>
          <ArrowLeft size={20} color={COLORS.textPrimary} />
        </Pressable>
        <View style={styles.topBarMid}>
          <Text style={styles.topBarTitle} numberOfLines={1}>
            {quote ? quote.customRefNo || quote.quotationNumber : 'Quotation Details'}
          </Text>
          <View style={styles.lockTag}>
            <Lock size={10} color={COLORS.brandPrimary} />
            <Text style={styles.lockTagText}>VIEW ONLY</Text>
          </View>
        </View>
      </View>

      {loading && !quote ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.brandAccent} />
          <Text style={styles.mutedText}>Loading quotation...</Text>
        </View>
      ) : errorMsg && !quote ? (
        <View style={styles.centerBox}>
          <Text style={styles.errText}>{errorMsg}</Text>
          <Pressable style={styles.retryBtn} onPress={() => fetchQuote(false)}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchQuote(true)}
              colors={[COLORS.brandAccent]}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          {/* Hero Summary + PDF Actions */}
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <View style={[styles.statusBadge, { backgroundColor: stMeta.bg }]}>
                <Text style={[styles.statusText, { color: stMeta.color }]}>{stMeta.label}</Text>
              </View>
              <Text style={styles.dateText}>
                {formatDate(quote.quotationDate || quote.createdAt)} · Valid till{' '}
                {formatDate(quote.validUntil)}
              </Text>
            </View>

            <Text style={styles.heroBuyer}>{buyer.customerName || 'Customer'}</Text>
            <Text style={styles.subText}>
              {buyer.contactPerson || 'Contact'} {buyer.mobileNumber ? `· ${buyer.mobileNumber}` : ''}
            </Text>
            {Boolean(buyer.city || buyer.state) && (
              <Text style={styles.subText}>
                {[buyer.city, buyer.state].filter(Boolean).join(', ')}
                {buyer.gstNumber ? ` · GSTIN: ${buyer.gstNumber}` : ''}
              </Text>
            )}

            <View style={styles.pdfBtnRow}>
              <Pressable
                onPress={() => handlePdf('preview')}
                disabled={Boolean(pdfModeBusy)}
                style={[styles.pdfBtn, styles.pdfPrimary]}
              >
                {pdfModeBusy === 'preview' ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <FileDown size={15} color="#ffffff" />
                    <Text style={styles.pdfPrimaryText}>Open PDF</Text>
                  </>
                )}
              </Pressable>
              <Pressable
                onPress={() => handlePdf('share')}
                disabled={Boolean(pdfModeBusy)}
                style={[styles.pdfBtn, styles.pdfSecondary]}
              >
                {pdfModeBusy === 'share' ? (
                  <ActivityIndicator size="small" color={COLORS.brandPrimary} />
                ) : (
                  <>
                    <Share2 size={15} color={COLORS.brandPrimary} />
                    <Text style={styles.pdfSecondaryText}>Share PDF</Text>
                  </>
                )}
              </Pressable>
            </View>

            {Boolean(buyer.mobileNumber) && (
              <View style={styles.pdfBtnRow}>
                <Pressable
                  onPress={() => openDialer(buyer.mobileNumber)}
                  style={[styles.pdfBtn, styles.pdfSecondary]}
                >
                  <Phone size={14} color={COLORS.brandPrimary} />
                  <Text style={styles.pdfSecondaryText}>Call Buyer</Text>
                </Pressable>
                <Pressable
                  onPress={() => setWaSheetOpen(true)}
                  style={[styles.pdfBtn, styles.waBtn]}
                >
                  <MessageCircle size={14} color={COLORS.success} />
                  <Text style={[styles.pdfSecondaryText, { color: COLORS.success }]}>WhatsApp</Text>
                </Pressable>
              </View>
            )}
          </View>

          {/* Items Breakdown */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              Quoted Items ({Array.isArray(quote.items) ? quote.items.length : 0})
            </Text>
            {(quote.items || []).map((it, idx) => (
              <View key={`${it.productName}-${idx}`} style={styles.itemBox}>
                <View style={styles.rowBetween}>
                  <Text style={styles.itemTitle} numberOfLines={2}>
                    {idx + 1}. {it.productName}
                  </Text>
                  <Text style={styles.itemTotal}>{formatINR(it.lineTotal || 0)}</Text>
                </View>
                <Text style={styles.itemMeta}>
                  Qty: {it.quantity} {it.unit || 'SET'} × {formatINR(it.unitPrice || 0)} · GST{' '}
                  {it.gstRate ?? 18}%
                  {Number(it.discountPercent || 0) > 0 ? ` · Disc ${it.discountPercent}%` : ''}
                </Text>
                {Boolean(it.hsnCode) && <Text style={styles.itemMeta}>HSN: {it.hsnCode}</Text>}
              </View>
            ))}
          </View>

          {/* Financial Totals */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Amount Summary</Text>
            <View style={styles.kvRow}>
              <Text style={styles.kvLabel}>Subtotal</Text>
              <Text style={styles.kvVal}>{formatINR(quote.subtotal || 0)}</Text>
            </View>
            {Number(quote.packingCharge || 0) > 0 && (
              <View style={styles.kvRow}>
                <Text style={styles.kvLabel}>Packing ({quote.packingPercent || 0}%)</Text>
                <Text style={styles.kvVal}>{formatINR(quote.packingCharge || 0)}</Text>
              </View>
            )}
            <View style={styles.kvRow}>
              <Text style={styles.kvLabel}>
                GST ({quote.gstType === 'IGST' ? 'IGST' : 'CGST + SGST'})
              </Text>
              <Text style={styles.kvVal}>{formatINR(quote.totalGst || 0)}</Text>
            </View>
            <View style={[styles.kvRow, styles.grandRow]}>
              <Text style={styles.grandLabel}>Grand Total</Text>
              <Text style={styles.grandVal}>{formatINR(quote.grandTotal || 0)}</Text>
            </View>
            {Number(quote.receivedAmount || 0) > 0 && (
              <View style={styles.kvRow}>
                <Text style={styles.kvLabel}>Advance Received</Text>
                <Text style={[styles.kvVal, { color: COLORS.success }]}>
                  {formatINR(quote.receivedAmount)}
                </Text>
              </View>
            )}
          </View>

          {/* Commercial Terms & Bank */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Commercial Terms &amp; Bank Details</Text>
            <View style={styles.termBlock}>
              <Text style={styles.termLabel}>Payment Terms</Text>
              <Text style={styles.termBody}>{quote.paymentTerms || '—'}</Text>
            </View>
            <View style={styles.termBlock}>
              <Text style={styles.termLabel}>Delivery Time</Text>
              <Text style={styles.termBody}>{quote.deliveryTime || '—'}</Text>
            </View>
            {Boolean(bank.bankName || bank.accountNumber) && (
              <View style={styles.bankBox}>
                <View style={styles.bankHead}>
                  <Landmark size={14} color={COLORS.brandPrimary} />
                  <Text style={styles.bankTitle}>{bank.bankName || 'Company Bank'}</Text>
                </View>
                <Text style={styles.bankMeta}>
                  Beneficiary: {bank.accountName || quote.companySnapshot?.name || '—'}
                </Text>
                <Text style={styles.bankMeta}>
                  A/C: {bank.accountNumber || '—'} · IFSC: {bank.ifscCode || '—'}
                </Text>
              </View>
            )}
          </View>

          {/* Revisions */}
          {Array.isArray(quote.revisions) && quote.revisions.length > 1 && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>All Revisions ({quote.revisions.length})</Text>
              {quote.revisions.map((rev) => {
                const current = String(rev._id) === String(quote._id);
                return (
                  <Pressable
                    key={rev._id}
                    disabled={current}
                    onPress={() =>
                      navigation.replace('QuotationDetail', {
                        quotationId: rev._id,
                        companyId
                      })
                    }
                    style={[styles.revRow, current && styles.revRowCurrent]}
                  >
                    <View style={styles.revInfo}>
                      <Text style={styles.revRowTitle} numberOfLines={1}>
                        {rev.customRefNo || rev.quotationNumber} (Rev {rev.revisionNumber || 0})
                      </Text>
                      <Text style={styles.subText}>
                        {formatDate(rev.createdAt)} · {rev.status}
                      </Text>
                    </View>
                    <Text style={styles.revAmount}>{formatINR(rev.grandTotal || 0)}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </ScrollView>
      )}

      <WhatsAppTemplateSheet
        visible={waSheetOpen}
        category={WA_TEMPLATE_CATEGORIES.QUOTATION}
        record={quote}
        phoneNumber={quote?.customerSnapshot?.mobileNumber || ''}
        title={`WhatsApp · ${quote?.customRefNo || quote?.quotationNumber || 'Quotation'}`}
        onClose={() => setWaSheetOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bgPage
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: SPACING.md,
    paddingBottom: 11,
    backgroundColor: COLORS.bgCard,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.bgMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  topBarMid: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  topBarTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    flexShrink: 1
  },
  lockTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADII.full,
    backgroundColor: COLORS.bgPage,
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  lockTagText: {
    fontSize: 9,
    fontWeight: '800',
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
  scrollContent: {
    padding: SPACING.md,
    gap: 14,
    paddingBottom: 32
  },
  card: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADII.full
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800'
  },
  dateText: {
    fontSize: 11,
    color: COLORS.textMuted,
    flexShrink: 1,
    textAlign: 'right'
  },
  heroBuyer: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary
  },
  subText: {
    fontSize: 12,
    color: COLORS.textSecondary
  },
  pdfBtnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4
  },
  pdfBtn: {
    flex: 1,
    height: 40,
    borderRadius: RADII.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6
  },
  pdfPrimary: {
    backgroundColor: COLORS.brandPrimary
  },
  pdfSecondary: {
    backgroundColor: COLORS.bgMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  waBtn: {
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: '#bbf7d0'
  },
  pdfPrimaryText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff'
  },
  pdfSecondaryText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.brandPrimary
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary
  },
  itemBox: {
    padding: 10,
    borderRadius: RADII.md,
    backgroundColor: COLORS.bgMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4
  },
  itemTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary
  },
  itemTotal: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.brandPrimary
  },
  itemMeta: {
    fontSize: 11,
    color: COLORS.textSecondary
  },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.bgPage
  },
  kvLabel: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '600',
    flexShrink: 0
  },
  kvVal: {
    flex: 1,
    flexShrink: 1,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary
  },
  termBlock: {
    padding: 10,
    borderRadius: RADII.md,
    backgroundColor: COLORS.bgMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4
  },
  termLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.3
  },
  termBody: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
    lineHeight: 19
  },
  grandRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    marginTop: 4,
    paddingTop: 8
  },
  grandLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.brandPrimary
  },
  grandVal: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.brandPrimary
  },
  bankBox: {
    marginTop: 4,
    padding: 10,
    borderRadius: RADII.md,
    backgroundColor: COLORS.brandAccentSoft,
    gap: 3
  },
  bankHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  bankTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.brandPrimary
  },
  bankMeta: {
    fontSize: 12,
    color: COLORS.textSecondary
  },
  revRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 10,
    borderRadius: RADII.md,
    backgroundColor: COLORS.bgMuted,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  revRowCurrent: {
    backgroundColor: COLORS.brandAccentSoft,
    borderColor: COLORS.brandAccent
  },
  revInfo: {
    flex: 1,
    minWidth: 0
  },
  revRowTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.brandPrimary
  },
  revAmount: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
    flexShrink: 0
  }
});

