import {
  ArrowLeft,
  Building2,
  CalendarClock,
  Clock,
  Factory,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Route,
  User,
  UserCheck
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { leadApi } from '../api/leadApi';
import WhatsAppTemplateSheet from '../components/WhatsAppTemplateSheet';
import { FOLLOWUP_STATUS_META, LEAD_STATUS_COLORS } from '../config/constants';
import { COLORS, RADII, SPACING } from '../config/theme';
import { formatAssigneesSummary, formatDate, formatDateTime } from '../utils/formatters';
import { openDialer } from '../utils/phoneLinks';
import { WA_TEMPLATE_CATEGORIES } from '../utils/whatsappTemplates';

export default function LeadDetailScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { leadId, companyId } = route?.params || {};

  const [lead, setLead] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [waSheetOpen, setWaSheetOpen] = useState(false);

  const fetchDetail = useCallback(
    async (isPull = false) => {
      if (!leadId) return;
      if (isPull) setRefreshing(true);
      else setLoading(true);
      setErrorMsg('');
      try {
        const data = await leadApi.getLead(leadId, companyId);
        setLead(data);
      } catch (err) {
        setErrorMsg(err?.message || 'Unable to load lead details.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [leadId, companyId]
  );

  useEffect(() => {
    fetchDetail(false);
  }, [fetchDetail]);

  const stageColor = LEAD_STATUS_COLORS[lead?.status] || COLORS.brandAccent;

  return (
    <View style={styles.screen}>
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 8) + 4 }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn} hitSlop={8}>
          <ArrowLeft size={20} color={COLORS.textPrimary} />
        </Pressable>
        <View style={styles.topBarMid}>
          <Text style={styles.topBarTitle} numberOfLines={1}>
            {lead?.leadNumber ? `Lead #${lead.leadNumber}` : 'Lead 360 View'}
          </Text>
          <View style={styles.lockTag}>
            <Lock size={10} color={COLORS.brandPrimary} />
            <Text style={styles.lockTagText}>VIEW ONLY</Text>
          </View>
        </View>
      </View>

      {loading && !lead ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.brandAccent} />
          <Text style={styles.mutedText}>Loading lead 360 profile...</Text>
        </View>
      ) : errorMsg && !lead ? (
        <View style={styles.centerBox}>
          <Text style={styles.errText}>{errorMsg}</Text>
          <Pressable style={styles.retryBtn} onPress={() => fetchDetail(false)}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchDetail(true)}
              colors={[COLORS.brandAccent]}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          {/* Hero Summary */}
          <View style={styles.heroCard}>
            <View style={styles.heroHead}>
              <View style={[styles.stageBadge, { backgroundColor: `${stageColor}18` }]}>
                <Text style={[styles.stageBadgeText, { color: stageColor }]}>{lead.status}</Text>
              </View>
              <Text style={styles.dateCaption}>
                Created {formatDate(lead.creationDate || lead.createdAt)}
              </Text>
            </View>

            <Text style={styles.heroCompany}>{lead.customerOrCompanyName}</Text>

            <View style={styles.infoList}>
              <View style={styles.infoRow}>
                <User size={15} color={COLORS.brandAccent} />
                <Text style={styles.infoText}>{lead.contactPerson || '—'}</Text>
              </View>
              <View style={styles.infoRow}>
                <Phone size={15} color={COLORS.brandAccent} />
                <Text style={styles.infoText}>{lead.mobileNumber || '—'}</Text>
              </View>
              {Boolean(lead.email) && (
                <View style={styles.infoRow}>
                  <Mail size={15} color={COLORS.brandAccent} />
                  <Text style={styles.infoText}>{lead.email}</Text>
                </View>
              )}
              <View style={styles.infoRow}>
                <MapPin size={15} color={COLORS.brandAccent} />
                <Text style={styles.infoText}>
                  {[lead.city, lead.state].filter(Boolean).join(', ') || '—'}
                </Text>
              </View>
              {Boolean(lead.industryType || lead.contactId?.industryType) && (
                <View style={styles.infoRow}>
                  <Factory size={15} color={COLORS.brandAccent} />
                  <Text style={styles.infoText}>
                    {lead.industryType || lead.contactId?.industryType}
                  </Text>
                </View>
              )}
              {Boolean(lead.address) && (
                <View style={styles.infoRow}>
                  <Building2 size={15} color={COLORS.brandAccent} />
                  <Text style={styles.infoText}>{lead.address}</Text>
                </View>
              )}
            </View>

            <View style={styles.ctaRow}>
              <Pressable
                onPress={() => openDialer(lead.mobileNumber)}
                style={[styles.ctaBtn, styles.callBtn]}
              >
                <Phone size={15} color="#ffffff" />
                <Text style={styles.ctaBtnText}>Call</Text>
              </Pressable>
              <Pressable
                onPress={() => setWaSheetOpen(true)}
                style={[styles.ctaBtn, styles.waBtn]}
              >
                <MessageCircle size={15} color="#ffffff" />
                <Text style={styles.ctaBtnText}>WhatsApp</Text>
              </Pressable>
            </View>
          </View>

          {/* Assignment & Territory Card */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Ownership &amp; Territory Routing</Text>
            <View style={styles.kvRow}>
              <View style={styles.kvLabelWrap}>
                <UserCheck size={14} color={COLORS.textMuted} />
                <Text style={styles.kvLabel}>Assigned To</Text>
              </View>
              <Text style={styles.kvValue}>{formatAssigneesSummary(lead, { full: true })}</Text>
            </View>
            <View style={styles.kvRow}>
              <View style={styles.kvLabelWrap}>
                <Route size={14} color={COLORS.textMuted} />
                <Text style={styles.kvLabel}>Routing Mode</Text>
              </View>
              <Text style={styles.kvValue}>
                {lead.assignmentMode === 'AUTO' ? 'Geo Auto-Assign' : 'Specific Manual'}
              </Text>
            </View>
            <View style={styles.kvRow}>
              <View style={styles.kvLabelWrap}>
                <User size={14} color={COLORS.textMuted} />
                <Text style={styles.kvLabel}>Entered By</Text>
              </View>
              <Text style={styles.kvValue}>
                {lead.enteredByUser?.name || lead.createdByUser?.name || 'System'}
              </Text>
            </View>
            <View style={styles.kvRow}>
              <View style={styles.kvLabelWrap}>
                <CalendarClock size={14} color={COLORS.textMuted} />
                <Text style={styles.kvLabel}>Source</Text>
              </View>
              <Text style={styles.kvValue}>{lead.source || 'Direct'}</Text>
            </View>

            {Boolean(lead.remarks) && (
              <View style={styles.remarkBox}>
                <Text style={styles.remarkHeading}>Lead Requirement / Remarks</Text>
                <Text style={styles.remarkBody}>{lead.remarks}</Text>
              </View>
            )}
          </View>

          {/* Follow-Ups */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              Scheduled Follow-ups ({Array.isArray(lead.followUps) ? lead.followUps.length : 0})
            </Text>
            {!Array.isArray(lead.followUps) || lead.followUps.length === 0 ? (
              <Text style={styles.emptyText}>No follow-ups scheduled for this lead.</Text>
            ) : (
              lead.followUps.map((fu) => {
                const meta = FOLLOWUP_STATUS_META[fu.status] || FOLLOWUP_STATUS_META.PENDING;
                return (
                  <View key={fu._id} style={styles.subItem}>
                    <View style={styles.subItemTop}>
                      <Text style={styles.subItemDate}>{formatDateTime(fu.scheduledAt)}</Text>
                      <View style={[styles.fuBadge, { backgroundColor: meta.bg }]}>
                        <Text style={[styles.fuBadgeText, { color: meta.color }]}>{meta.label}</Text>
                      </View>
                    </View>
                    <Text style={styles.subItemNote}>{fu.reminderNote}</Text>
                    {Boolean(fu.outcomeRemarks) && (
                      <Text style={styles.subItemOutcome}>Outcome: {fu.outcomeRemarks}</Text>
                    )}
                  </View>
                );
              })
            )}
          </View>

          {/* Activity Timeline */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              Activity Timeline ({Array.isArray(lead.activities) ? lead.activities.length : 0})
            </Text>
            {!Array.isArray(lead.activities) || lead.activities.length === 0 ? (
              <Text style={styles.emptyText}>No activity history recorded.</Text>
            ) : (
              lead.activities.map((act) => (
                <View key={act._id} style={styles.timelineRow}>
                  <View style={styles.timelineDot} />
                  <View style={styles.timelineBody}>
                    <View style={styles.timelineTop}>
                      <Text style={styles.timelineType}>
                        {String(act.activityType || '').replace(/_/g, ' ')}
                      </Text>
                      <View style={styles.timeWrap}>
                        <Clock size={11} color={COLORS.textMuted} />
                        <Text style={styles.timelineDate}>{formatDateTime(act.createdAt)}</Text>
                      </View>
                    </View>
                    {Boolean(act.newValue) && (
                      <Text style={styles.timelineVal}>
                        {act.previousValue ? `${act.previousValue} → ` : ''}
                        {act.newValue}
                      </Text>
                    )}
                    {Boolean(act.remark) && <Text style={styles.timelineNote}>{act.remark}</Text>}
                    <Text style={styles.timelineActor}>By {act.performedByName || 'System'}</Text>
                  </View>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      )}

      <WhatsAppTemplateSheet
        visible={waSheetOpen}
        category={WA_TEMPLATE_CATEGORIES.LEAD}
        record={lead}
        phoneNumber={lead?.mobileNumber || ''}
        title={lead ? `WhatsApp · ${lead.customerOrCompanyName}` : 'Lead WhatsApp'}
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
    color: COLORS.textPrimary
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
  heroCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10
  },
  heroHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  stageBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.full
  },
  stageBadgeText: {
    fontSize: 11,
    fontWeight: '800'
  },
  dateCaption: {
    fontSize: 11,
    color: COLORS.textMuted
  },
  heroCompany: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.textPrimary
  },
  infoList: {
    gap: 8,
    marginTop: 2
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19
  },
  ctaRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6
  },
  ctaBtn: {
    flex: 1,
    height: 42,
    borderRadius: RADII.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7
  },
  callBtn: {
    backgroundColor: COLORS.brandPrimary
  },
  waBtn: {
    backgroundColor: COLORS.success
  },
  ctaBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700'
  },
  card: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary
  },
  kvRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.bgPage
  },
  kvLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  kvLabel: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '600'
  },
  kvValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary
  },
  remarkBox: {
    marginTop: 4,
    padding: 11,
    borderRadius: RADII.md,
    backgroundColor: COLORS.bgMuted,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  remarkHeading: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
    marginBottom: 4,
    textTransform: 'uppercase'
  },
  remarkBody: {
    fontSize: 13,
    color: COLORS.textPrimary,
    lineHeight: 19
  },
  emptyText: {
    fontSize: 12,
    color: COLORS.textMuted
  },
  subItem: {
    padding: 11,
    borderRadius: RADII.md,
    backgroundColor: COLORS.bgMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4
  },
  subItemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  subItemDate: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.brandPrimary
  },
  fuBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.full
  },
  fuBadgeText: {
    fontSize: 10,
    fontWeight: '800'
  },
  subItemNote: {
    fontSize: 13,
    color: COLORS.textPrimary
  },
  subItemOutcome: {
    fontSize: 12,
    color: COLORS.success,
    fontWeight: '600'
  },
  timelineRow: {
    flexDirection: 'row',
    gap: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.bgPage
  },
  timelineDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: COLORS.brandAccent,
    marginTop: 5
  },
  timelineBody: {
    flex: 1,
    gap: 2
  },
  timelineTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6
  },
  timelineType: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.brandPrimary
  },
  timeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4
  },
  timelineDate: {
    fontSize: 10,
    color: COLORS.textMuted
  },
  timelineVal: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary
  },
  timelineNote: {
    fontSize: 12,
    color: COLORS.textSecondary
  },
  timelineActor: {
    fontSize: 11,
    color: COLORS.textMuted
  }
});

