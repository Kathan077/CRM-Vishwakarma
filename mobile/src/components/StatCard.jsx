import { StyleSheet, Text, View } from 'react-native';
import { COLORS, RADII, SPACING } from '../config/theme';

export default function StatCard({
  label,
  value,
  subtext,
  icon: IconComponent,
  accentColor = COLORS.brandAccent,
  tintBg = COLORS.brandAccentSoft
}) {
  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={[styles.iconBox, { backgroundColor: tintBg }]}>
          {IconComponent && <IconComponent size={17} color={accentColor} />}
        </View>
        <Text style={styles.label} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {Boolean(subtext) && (
        <Text style={styles.subtext} numberOfLines={1}>
          {subtext}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: '47%',
    backgroundColor: COLORS.bgCard,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: COLORS.brandPrimaryDark,
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8
  },
  iconBox: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  label: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.3
  },
  value: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 3
  },
  subtext: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted
  }
});

