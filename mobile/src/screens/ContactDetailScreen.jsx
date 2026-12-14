import {
  ArrowLeft,
  Building2,
  ExternalLink,
  Factory,
  Globe,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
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
import { contactApi } from '../api/contactApi';
import WhatsAppTemplateSheet from '../components/WhatsAppTemplateSheet';
import { CONTACT_STATUS_META } from '../config/constants';
import { COLORS, RADII, SPACING } from '../config/theme';
import { formatAssigneesSummary, formatDate } from '../utils/formatters';
import { openDialer } from '../utils/phoneLinks';
import { WA_TEMPLATE_CATEGORIES } from '../utils/whatsappTemplates';

export default function ContactDetailScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { contactId, companyId } = route?.params || {};

  const [contact, setContact] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [waPhone, setWaPhone] = useState('');

  const fetchDetail = useCallback(
    async (isPull = false) => {
      if (!contactId) return;
      if (isPull) setRefreshing(true);
      else setLoading(true);
      setErrorMsg('');

      try {
        const data = await contactApi.getContact(contactId, companyId);
        setContact(data);
      } catch (err) {
        setErrorMsg(err?.message || 'Unable to load contact details.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [contactId, companyId]
  );

  useEffect(() => {
    fetchDetail(false);
  }, [fetchDetail]);

  const stMeta = CONTACT_STATUS_META[contact?.status] || CONTACT_STATUS_META.NEW;
  const primaryPhones =
    Array.isArray(contact?.mobileNumbers) && contact.mobileNumbers.length > 0
      ? contact.mobileNumbers.map(
          (m) => `${m.countryCode ? `${m.countryCode} ` : ''}${m.number || ''}`.trim()
        )
      : contact?.mobileNumber
        ? [`${contact.countryCode ? `${contact.countryCode} ` : ''}${contact.mobileNumber}`.trim()]
        : [];

  return (
    <View style={styles.screen}>
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 8) + 4 }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn} hitSlop={8}>
          <ArrowLeft size={20} color={COLORS.textPrimary} />
        </Pressable>
        <View style={styles.topBarMid}>
          <Text style={styles.topBarTitle} numberOfLines={1}>
            {contact?.contactNumber ? `Contact #${contact.contactNumber}` : 'Contact Details'}
          </Text>
          <View style={styles.lockTag}>
            <Lock size={10} color={COLORS.brandPrimary} />
            <Text style={styles.lockTagText}>VIEW ONLY</Text>
          </View>
        </View>
      </View>

      {loading && !contact ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.brandAccent} />
          <Text style={styles.mutedText}>Loading contact profile...</Text>
        </View>
      ) : errorMsg && !contact ? (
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
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <View style={[styles.badge, { backgroundColor: stMeta.bg }]}>
                <Text style={[styles.badgeText, { color: stMeta.color }]}>{stMeta.label}</Text>
              </View>
              <Text style={styles.dateText}>
                Created {formatDate(contact.creationDate || contact.createdAt)}
              </Text>
            </View>

            <Text style={styles.companyTitle}>{contact.companyName}</Text>

            <View style={styles.infoRow}>
              <User size={15} color={COLORS.brandAccent} />
              <Text style={styles.infoText}>
                {contact.contactPerson || '—'}
                {contact.designation ? ` (${contact.designation})` : ''}
              </Text>
            </View>

            {Boolean(contact.email) && (
              <View style={styles.infoRow}>
                <Mail size={15} color={COLORS.brandAccent} />
                <Text style={styles.infoText}>{contact.email}</Text>
              </View>
            )}
            {Boolean(contact.industryType) && (
              <View style={styles.infoRow}>
                <Factory size={15} color={COLORS.brandAccent} />
                <Text style={styles.infoText}>{contact.industryType}</Text>
              </View>
            )}
            <View style={styles.infoRow}>
              <MapPin size={15} color={COLORS.brandAccent} />
              <Text style={styles.infoText}>
                {[contact.city, contact.state, contact.country].filter(Boolean).join(', ') || '—'}
              </Text>
            </View>
            {Boolean(contact.website) && (
              <View style={styles.infoRow}>
                <Globe size={15} color={COLORS.brandAccent} />
                <Text style={styles.infoText}>{contact.website}</Text>
              </View>
            )}

            {contact.convertedLeadId?._id && (
              <Pressable
                onPress={() =>
                  navigation.navigate('LeadDetail', {
                    leadId: contact.convertedLeadId._id,
                    companyId
                  })
                }
                style={styles.linkedLeadBtn}
              >
                <ExternalLink size={14} color={COLORS.brandAccent} />
                <Text style={styles.linkedLeadText}>
                  Open Linked Lead #{contact.convertedLeadId.leadNumber || ''} (
                  {contact.convertedLeadId.status})
                </Text>
              </Pressable>
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Phone Numbers</Text>
            {primaryPhones.map((num, idx) => (
              <View key={`${num}-${idx}`} style={styles.phoneRow}>
                <Text style={styles.phoneText}>{num}</Text>
                <View style={styles.phoneActions}>
                  <Pressable onPress={() => openDialer(num)} style={styles.miniBtn}>
                    <Phone size={12} color={COLORS.brandPrimary} />
                    <Text style={styles.miniBtnText}>Call</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setWaPhone(num)}
                    style={[styles.miniBtn, styles.waBtn]}
                  >
                    <MessageCircle size={12} color={COLORS.success} />
                    <Text style={[styles.miniBtnText, { color: COLORS.success }]}>WhatsApp</Text>
                  </Pressable>
                </View>
              </View>
            ))}

            {Array.isArray(contact.additionalContacts) && contact.additionalContacts.length > 0 && (
              <View style={styles.extraBlock}>
                <Text style={styles.subHeading}>Additional Contact Persons</Text>
                {contact.additionalContacts.map((p, idx) => (
                  <View key={`${p.name}-${idx}`} style={styles.extraPerson}>
                    <Text style={styles.extraName}>
                      {p.name}
                      {p.designation ? ` (${p.designation})` : ''}
                    </Text>
                    {(p.mobileNumbers || []).map((pm, mi) => {
                      const ph = `${pm.countryCode ? `${pm.countryCode} ` : ''}${pm.number}`.trim();
                      return (
                        <View key={`${ph}-${mi}`} style={styles.phoneRow}>
                          <Text style={styles.phoneText}>{ph}</Text>
                          <View style={styles.phoneActions}>
                            <Pressable onPress={() => openDialer(ph)} style={styles.miniBtn}>
                              <Phone size={12} color={COLORS.brandPrimary} />
                              <Text style={styles.miniBtnText}>Call</Text>
                            </Pressable>
                            <Pressable
                              onPress={() => setWaPhone(ph)}
                              style={[styles.miniBtn, styles.waBtn]}
                            >
                              <MessageCircle size={12} color={COLORS.success} />
                            </Pressable>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                ))}
              </View>
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Addresses, Source &amp; Ownership</Text>
            {Boolean(contact.address) && (
              <View style={styles.addrBox}>
                <View style={styles.infoRow}>
                  <Building2 size={14} color={COLORS.textMuted} />
                  <Text style={styles.addrLabel}>Company Address</Text>
                </View>
                <Text style={styles.addrText}>{contact.address}</Text>
              </View>
            )}
            {Boolean(contact.factoryAddress) && (
              <View style={styles.addrBox}>
                <View style={styles.infoRow}>
                  <Factory size={14} color={COLORS.textMuted} />
                  <Text style={styles.addrLabel}>Factory Address</Text>
                </View>
                <Text style={styles.addrText}>{contact.factoryAddress}</Text>
              </View>
            )}

            <View style={styles.kvRow}>
              <Text style={styles.kvLabel}>Assigned Team</Text>
              <View style={styles.ownerInline}>
                <UserCheck size={13} color={COLORS.brandPrimary} />
                <Text style={styles.kvVal}>{formatAssigneesSummary(contact, { full: true })}</Text>
              </View>
            </View>
            <View style={styles.kvRow}>
              <Text style={styles.kvLabel}>Sources</Text>
              <Text style={styles.kvVal}>
                {Array.isArray(contact.sourceDetails) && contact.sourceDetails.length > 0
                  ? contact.sourceDetails.join(', ')
                  : contact.source || 'Direct'}
              </Text>
            </View>
            {Boolean(contact.gstNumber) && (
              <View style={styles.kvRow}>
                <Text style={styles.kvLabel}>GSTIN</Text>
                <Text style={styles.kvVal}>{contact.gstNumber}</Text>
              </View>
            )}
            {Boolean(contact.notes) && (
              <View style={styles.addrBox}>
                <Text style={styles.addrLabel}>Notes</Text>
                <Text style={styles.addrText}>{contact.notes}</Text>
              </View>
            )}
          </View>
        </ScrollView>
      )}

      <WhatsAppTemplateSheet
        visible={Boolean(waPhone)}
        category={WA_TEMPLATE_CATEGORIES.LEAD}
        record={contact}
        phoneNumber={waPhone}
        title={contact ? `WhatsApp · ${contact.companyName}` : 'Contact WhatsApp'}
        onClose={() => setWaPhone('')}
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
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADII.full
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800'
  },
  dateText: {
    fontSize: 11,
    color: COLORS.textMuted
  },
  companyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19
  },
  linkedLeadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 4,
    paddingVertical: 10,
    borderRadius: RADII.md,
    backgroundColor: COLORS.brandAccentSoft,
    borderWidth: 1,
    borderColor: 'rgba(37, 99, 235, 0.25)'
  },
  linkedLeadText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.brandAccent
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.bgPage
  },
  phoneText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.brandPrimary
  },
  phoneActions: {
    flexDirection: 'row',
    gap: 6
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
  extraBlock: {
    marginTop: 6,
    gap: 6
  },
  subHeading: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase'
  },
  extraPerson: {
    padding: 9,
    borderRadius: RADII.md,
    backgroundColor: COLORS.bgMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4
  },
  extraName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary
  },
  addrBox: {
    padding: 10,
    borderRadius: RADII.md,
    backgroundColor: COLORS.bgMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4
  },
  addrLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase'
  },
  addrText: {
    fontSize: 13,
    color: COLORS.textPrimary,
    lineHeight: 18
  },
  kvRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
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
  ownerInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
    minWidth: 0,
    justifyContent: 'flex-end'
  },
  kvVal: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'right'
  }
});

