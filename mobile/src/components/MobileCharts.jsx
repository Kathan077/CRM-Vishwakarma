import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { COLORS, RADII, SPACING } from '../config/theme';

const MAX_BAR_HEIGHT = 96;

export function GroupedBarChartCard({
  title,
  subtitle,
  series = [],
  bars = [],
  emptyText = 'No activity in selected date range'
}) {
  const safeSeries = Array.isArray(series) ? series : [];
  const maxVal = Math.max(
    1,
    ...safeSeries.flatMap((row) => bars.map((b) => Number(row[b.key] || 0)))
  );
  const hasAnyValue = safeSeries.some((row) =>
    bars.some((b) => Number(row[b.key] || 0) > 0)
  );

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.headTextWrap}>
          <Text style={styles.title}>{title}</Text>
          {Boolean(subtitle) && <Text style={styles.subtitle}>{subtitle}</Text>}
        </View>
      </View>

      <View style={styles.legendRow}>
        {bars.map((b) => (
          <View key={b.key} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: b.color }]} />
            <Text style={styles.legendLabel}>{b.label}</Text>
          </View>
        ))}
      </View>

      {!hasAnyValue ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>{emptyText}</Text>
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.barsScroll}
        >
          {safeSeries.map((row, idx) => (
            <View key={row.key || `${row.label}-${idx}`} style={styles.bucketCol}>
              <View style={styles.barsPair}>
                {bars.map((b) => {
                  const val = Number(row[b.key] || 0);
                  const height = val > 0 ? Math.max(8, Math.round((val / maxVal) * MAX_BAR_HEIGHT)) : 4;
                  return (
                    <View key={b.key} style={styles.singleBarCol}>
                      {val > 0 && <Text style={styles.barCount}>{val}</Text>}
                      <View
                        style={[
                          styles.barRect,
                          {
                            height,
                            backgroundColor: val > 0 ? b.color : COLORS.border
                          }
                        ]}
                      />
                    </View>
                  );
                })}
              </View>
              <Text style={styles.bucketLabel} numberOfLines={1}>
                {row.label}
              </Text>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

export function PipelineBarsCard({ title = 'Lead Pipeline Stage Breakdown', stages = [] }) {
  const total = stages.reduce((sum, s) => sum + Number(s.count || 0), 0);

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.totalChip}>{total} Total</Text>
      </View>

      {total === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>No leads recorded yet.</Text>
        </View>
      ) : (
        <View style={styles.pipelineList}>
          {stages.map((st) => {
            const count = Number(st.count || 0);
            const pct = total > 0 ? Math.round((count / total) * 100) : 0;
            return (
              <View key={st.name} style={styles.pipeRow}>
                <View style={styles.pipeLabelRow}>
                  <View style={styles.pipeNameWrap}>
                    <View style={[styles.pipeDot, { backgroundColor: st.color }]} />
                    <Text style={styles.pipeName} numberOfLines={1}>
                      {st.name}
                    </Text>
                  </View>
                  <Text style={styles.pipeVal}>
                    {count} <Text style={styles.pipePct}>({pct}%)</Text>
                  </Text>
                </View>
                <View style={styles.track}>
                  <View
                    style={[
                      styles.fill,
                      {
                        width: `${Math.max(count > 0 ? 4 : 0, pct)}%`,
                        backgroundColor: st.color
                      }
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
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
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8
  },
  headTextWrap: {
    flex: 1
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2
  },
  totalChip: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.brandPrimary,
    backgroundColor: COLORS.bgMuted,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.full,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginBottom: 12
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 5
  },
  legendLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary
  },
  emptyBox: {
    paddingVertical: 22,
    alignItems: 'center',
    backgroundColor: COLORS.bgMuted,
    borderRadius: RADII.md
  },
  emptyText: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '600'
  },
  barsScroll: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
    paddingTop: 18,
    paddingBottom: 4,
    paddingHorizontal: 2
  },
  bucketCol: {
    alignItems: 'center',
    minWidth: 46
  },
  barsPair: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    height: MAX_BAR_HEIGHT + 18
  },
  singleBarCol: {
    alignItems: 'center',
    justifyContent: 'flex-end'
  },
  barCount: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 2
  },
  barRect: {
    width: 12,
    borderRadius: 5
  },
  bucketLabel: {
    marginTop: 6,
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.textMuted
  },
  pipelineList: {
    gap: 10,
    marginTop: 4
  },
  pipeRow: {
    gap: 5
  },
  pipeLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  pipeNameWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1
  },
  pipeDot: {
    width: 8,
    height: 8,
    borderRadius: 4
  },
  pipeName: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
    flex: 1
  },
  pipeVal: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textPrimary
  },
  pipePct: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted
  },
  track: {
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.bgPage,
    overflow: 'hidden'
  },
  fill: {
    height: '100%',
    borderRadius: 4
  }
});

