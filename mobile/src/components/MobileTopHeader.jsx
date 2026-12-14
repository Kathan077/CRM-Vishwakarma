import { Building2, Check, ChevronDown, Globe, Lock, LogOut, X } from 'lucide-react-native';
import { useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { APP_POLICY } from '../config/appPolicy';
import { ROLE_LABELS } from '../config/constants';
import { COLORS, RADII, SPACING } from '../config/theme';
import { useAuth } from '../context/AuthContext';
import { useCompany } from '../context/CompanyContext';
import { resolveAssetUrl } from '../utils/formatters';

export default function MobileTopHeader({ title }) {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const {
    companies,
    activeCompany,
    selectedCompanyId,
    isSuperAdmin,
    isAllCompaniesMode,
    switchCompany
  } = useCompany();

  const [switcherOpen, setSwitcherOpen] = useState(false);
  const canSwitch = isSuperAdmin || companies.length > 1;
  const companyLabel = isAllCompaniesMode
    ? 'All Companies'
    : activeCompany?.shortName || activeCompany?.name || 'Company';
  const companyLogoUrl = !isAllCompaniesMode ? resolveAssetUrl(activeCompany?.logoPath) : '';

  const confirmLogout = () => {
    Alert.alert('Sign Out', 'Do you want to sign out of Vishwakarma CRM Mobile?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: () => logout()
      }
    ]);
  };

  return (
    <>
      <View style={[styles.headerWrap, { paddingTop: Math.max(insets.top, 8) + 4 }]}>
        <View style={styles.leftCluster}>
          <View style={styles.brandThumb}>
            {companyLogoUrl ? (
              <Image
                source={{ uri: companyLogoUrl }}
                style={styles.thumbImg}
                resizeMode="contain"
              />
            ) : (
              <Image
                source={require('../../assets/vishwakarma-logo.png')}
                style={styles.thumbImg}
                resizeMode="contain"
              />
            )}
          </View>

          <View style={styles.titleBlock}>
            <View style={styles.titleRow}>
              <Text style={styles.screenTitle} numberOfLines={1}>
                {title}
              </Text>
              {APP_POLICY.readOnlyMode && (
                <View style={styles.lockBadge}>
                  <Lock size={10} color={COLORS.brandPrimary} />
                  <Text style={styles.lockBadgeText}>VIEW ONLY</Text>
                </View>
              )}
            </View>
            <Text style={styles.userSubtext} numberOfLines={1}>
              {user?.name || 'User'} · {ROLE_LABELS[user?.role] || user?.role || 'Member'}
            </Text>
          </View>
        </View>

        <View style={styles.rightCluster}>
          <Pressable
            onPress={() => canSwitch && setSwitcherOpen(true)}
            disabled={!canSwitch}
            style={({ pressed }) => [
              styles.companyBtn,
              pressed && canSwitch && styles.companyBtnPressed
            ]}
          >
            {isAllCompaniesMode ? (
              <Globe size={13} color={COLORS.brandAccent} />
            ) : (
              <Building2 size={13} color={COLORS.brandPrimary} />
            )}
            <Text style={styles.companyBtnText} numberOfLines={1}>
              {companyLabel}
            </Text>
            {canSwitch && <ChevronDown size={13} color={COLORS.textSecondary} />}
          </Pressable>

          <Pressable
            onPress={confirmLogout}
            hitSlop={8}
            style={({ pressed }) => [styles.logoutBtn, pressed && styles.logoutBtnPressed]}
          >
            <LogOut size={16} color={COLORS.danger} />
          </Pressable>
        </View>
      </View>

      <Modal
        visible={switcherOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSwitcherOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={styles.backdropTap} onPress={() => setSwitcherOpen(false)} />
          <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Select Company Workspace</Text>
              <Pressable onPress={() => setSwitcherOpen(false)} hitSlop={10}>
                <X size={20} color={COLORS.textSecondary} />
              </Pressable>
            </View>

            <ScrollView style={styles.modalList} showsVerticalScrollIndicator={false}>
              {isSuperAdmin && (
                <Pressable
                  onPress={async () => {
                    await switchCompany('ALL');
                    setSwitcherOpen(false);
                  }}
                  style={[
                    styles.companyRow,
                    selectedCompanyId === 'ALL' && styles.companyRowActive
                  ]}
                >
                  <View style={[styles.rowIcon, { backgroundColor: COLORS.brandAccentSoft }]}>
                    <Globe size={18} color={COLORS.brandAccent} />
                  </View>
                  <View style={styles.rowBody}>
                    <Text style={styles.rowTitle}>All Companies (Consolidated)</Text>
                    <Text style={styles.rowSub}>View combined metrics across all units</Text>
                  </View>
                  {selectedCompanyId === 'ALL' && <Check size={18} color={COLORS.brandAccent} />}
                </Pressable>
              )}

              {companies.map((comp) => {
                const isSelected = selectedCompanyId === comp._id;
                const logoUri = resolveAssetUrl(comp.logoPath);
                return (
                  <Pressable
                    key={comp._id}
                    onPress={async () => {
                      await switchCompany(comp._id);
                      setSwitcherOpen(false);
                    }}
                    style={[styles.companyRow, isSelected && styles.companyRowActive]}
                  >
                    <View style={styles.rowIcon}>
                      {logoUri ? (
                        <Image
                          source={{ uri: logoUri }}
                          style={styles.rowLogo}
                          resizeMode="contain"
                        />
                      ) : (
                        <Building2 size={18} color={COLORS.brandPrimary} />
                      )}
                    </View>
                    <View style={styles.rowBody}>
                      <Text style={styles.rowTitle}>{comp.name}</Text>
                      <Text style={styles.rowSub}>
                        {comp.codePrefix ? `Code: ${comp.codePrefix}` : 'Company Workspace'}
                      </Text>
                    </View>
                    {isSelected && <Check size={18} color={COLORS.brandAccent} />}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  headerWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: SPACING.md,
    paddingBottom: 11,
    backgroundColor: COLORS.bgCard,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  leftCluster: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0
  },
  brandThumb: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.bgMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
    flexShrink: 0
  },
  thumbImg: {
    width: '100%',
    height: '100%'
  },
  titleBlock: {
    flex: 1,
    minWidth: 0
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  screenTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    flexShrink: 1
  },
  lockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADII.full,
    backgroundColor: COLORS.bgPage,
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  lockBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.brandPrimary,
    letterSpacing: 0.3
  },
  userSubtext: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 1
  },
  rightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0
  },
  companyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    maxWidth: 132,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: RADII.full,
    backgroundColor: COLORS.bgMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  companyBtnPressed: {
    opacity: 0.78
  },
  companyBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.brandPrimary,
    flexShrink: 1
  },
  logoutBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: '#fecaca',
    alignItems: 'center',
    justifyContent: 'center'
  },
  logoutBtnPressed: {
    opacity: 0.75
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.45)'
  },
  backdropTap: {
    flex: 1
  },
  modalSheet: {
    backgroundColor: COLORS.bgCard,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingTop: 16,
    paddingHorizontal: SPACING.lg,
    maxHeight: '65%'
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary
  },
  modalList: {
    marginTop: 10
  },
  companyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: RADII.md,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bgMuted
  },
  companyRowActive: {
    backgroundColor: COLORS.brandAccentSoft,
    borderColor: 'rgba(37, 99, 235, 0.35)'
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4
  },
  rowLogo: {
    width: '100%',
    height: '100%'
  },
  rowBody: {
    flex: 1,
    minWidth: 0
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary
  },
  rowSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2
  }
});

