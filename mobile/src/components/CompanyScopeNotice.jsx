import { Building2, ChevronRight } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { COLORS, RADII, SPACING } from '../config/theme';
import { useCompany } from '../context/CompanyContext';

export default function CompanyScopeNotice({ moduleName = 'CRM Data' }) {
  const { companies, switchCompany } = useCompany();

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <View style={styles.iconCircle}>
          <Building2 size={26} color={COLORS.brandAccent} />
        </View>
        <Text style={styles.title}>Select a Company Unit</Text>
        <Text style={styles.desc}>
          You are currently viewing Consolidated All Companies. Tap a company unit below to browse{' '}
          {moduleName}:
        </Text>

        <View style={styles.list}>
          {companies.map((comp) => (
            <Pressable
              key={comp._id}
              onPress={() => switchCompany(comp._id)}
              style={({ pressed }) => [styles.compBtn, pressed && styles.compBtnPressed]}
            >
              <View style={styles.compLeft}>
                <Building2 size={16} color={COLORS.brandPrimary} />
                <View style={styles.compText}>
                  <Text style={styles.compName} numberOfLines={1}>
                    {comp.name}
                  </Text>
                  {Boolean(comp.codePrefix) && (
                    <Text style={styles.compCode}>Unit: {comp.codePrefix}</Text>
                  )}
                </View>
              </View>
              <ChevronRight size={17} color={COLORS.brandAccent} />
            </Pressable>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: SPACING.lg
  },
  card: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    padding: SPACING.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border
  },
  iconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: COLORS.brandAccentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 6
  },
  desc: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.lg
  },
  list: {
    width: '100%',
    gap: 10
  },
  compBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 13,
    borderRadius: RADII.md,
    backgroundColor: COLORS.bgMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  compBtnPressed: {
    opacity: 0.78
  },
  compLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0
  },
  compText: {
    flex: 1,
    minWidth: 0
  },
  compName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.brandPrimary
  },
  compCode: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 1
  }
});

