import { useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  CATEGORY_COLOR_MAP,
  CATEGORY_INK_MAP,
  formatCompactINR,
  formatINR,
} from '../constants/categories';
import { CHART_PALETTE, PASTEL_THEME } from '../constants/theme';
import { triggerLayoutEase } from '../utils/animations';
import { formatFullTimestamp, formatTime } from '../utils/formatters';
import { CloseButton } from './CloseButton';
import { DonutChart } from './DonutChart';
import { SmoothBottomSheetModal } from './SmoothBottomSheetModal';

const PERIOD_OPTIONS = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: 'Week' },
  { key: '30d', label: 'Month' },
  { key: 'all', label: 'All' },
];

const SPLIT_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'personal', label: 'Personal' },
  { key: 'split', label: 'Split' },
];

function AnimatedVerticalBar({ heightPct, color }) {
  const [anim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(anim, {
      toValue: heightPct,
      duration: 460,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
      useNativeDriver: false,
    }).start();
  }, [heightPct, anim]);

  return (
    <Animated.View
      style={[
        styles.barFill,
        {
          height: anim.interpolate({
            inputRange: [0, 100],
            outputRange: ['0%', '100%'],
          }),
          backgroundColor: color,
        },
      ]}
    />
  );
}

export function ExpensesTab({ expenses, onDeleteExpense }) {
  const [period, setPeriod] = useState('30d');
  const [splitFilter, setSplitFilter] = useState('all');
  const [inspectedExpense, setInspectedExpense] = useState(null);
  const [cachedExpense, setCachedExpense] = useState(null);
  if (inspectedExpense && inspectedExpense !== cachedExpense) {
    setCachedExpense(inspectedExpense);
  }
  const modalExpense = inspectedExpense || cachedExpense;

  const periodExpenses = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    ).getTime();

    return expenses.filter((item) => {
      const ts = item.spentAt || 0;
      if (period === 'today') {
        return ts >= startOfToday;
      }
      if (period === '7d') {
        return ts >= startOfToday - 6 * 24 * 60 * 60 * 1000;
      }
      if (period === '30d') {
        return ts >= startOfToday - 29 * 24 * 60 * 60 * 1000;
      }
      return true;
    });
  }, [expenses, period]);

  const filteredExpenses = useMemo(() => {
    return periodExpenses.filter((item) => {
      if (splitFilter === 'personal') {
        return !item.isSplit;
      }
      if (splitFilter === 'split') {
        return Boolean(item.isSplit);
      }
      return true;
    });
  }, [periodExpenses, splitFilter]);

  const totals = useMemo(() => {
    let total = 0;
    let personal = 0;
    let split = 0;

    for (const item of periodExpenses) {
      const amt = Number(item.amount) || 0;
      total += amt;
      if (item.isSplit) {
        split += amt;
      } else {
        personal += amt;
      }
    }

    const personalPct = total > 0 ? Math.round((personal / total) * 100) : 0;
    const splitPct = total > 0 ? 100 - personalPct : 0;
    return { total, personal, split, personalPct, splitPct };
  }, [periodExpenses]);

  const filteredTotal = useMemo(
    () =>
      filteredExpenses.reduce(
        (acc, item) => acc + (Number(item.amount) || 0),
        0
      ),
    [filteredExpenses]
  );

  const categoryBreakdown = useMemo(() => {
    const map = new Map();
    let total = 0;

    for (const item of filteredExpenses) {
      const amt = Number(item.amount) || 0;
      total += amt;
      const key = item.category || 'Other';
      map.set(key, (map.get(key) || 0) + amt);
    }

    return Array.from(map.entries())
      .map(([name, amount], index) => ({
        name,
        amount,
        pct: total > 0 ? Math.round((amount / total) * 100) : 0,
        color:
          CHART_PALETTE[index % CHART_PALETTE.length] ||
          CATEGORY_COLOR_MAP[name] ||
          PASTEL_THEME.mint,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [filteredExpenses]);

  const dailyBars = useMemo(() => {
    const now = new Date();
    const days = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const start = d.getTime();
      const end = start + 24 * 60 * 60 * 1000;
      const sum = filteredExpenses
        .filter((e) => (e.spentAt || 0) >= start && (e.spentAt || 0) < end)
        .reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
      days.push({
        key: `${d.getMonth()}-${d.getDate()}`,
        label: d.toLocaleDateString([], { weekday: 'short' }).slice(0, 2),
        amount: sum,
      });
    }
    const max = Math.max(...days.map((d) => d.amount), 1);
    return days.map((d, idx) => ({
      ...d,
      color:
        d.amount > 0
          ? idx === 6
            ? PASTEL_THEME.ink
            : PASTEL_THEME.butter
          : PASTEL_THEME.surfaceAlt,
      heightPct: Math.max(
        d.amount > 0 ? 12 : 4,
        Math.round((d.amount / max) * 100)
      ),
    }));
  }, [filteredExpenses]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* Underlined Period Selector (reference style) */}
      <View style={styles.periodRow}>
        {PERIOD_OPTIONS.map((opt) => {
          const active = period === opt.key;
          return (
            <Pressable
              key={opt.key}
              onPress={() => {
                triggerLayoutEase();
                setPeriod(opt.key);
              }}
              style={styles.periodTab}
            >
              <Text
                style={[styles.periodText, active && styles.periodTextActive]}
              >
                {opt.label}
              </Text>
              {active ? <View style={styles.periodUnderline} /> : null}
            </Pressable>
          );
        })}
      </View>

      {/* Mint Card Hero (reference card style) */}
      <View style={styles.mintHeroCard}>
        <View style={styles.heroCircleDecor} pointerEvents="none" />
        <View style={styles.heroHeader}>
          <Text style={styles.heroLabel}>Overall Spend</Text>
          <View style={styles.heroCountPill}>
            <Text style={styles.heroCount}>
              {periodExpenses.length}{' '}
              {periodExpenses.length === 1 ? 'entry' : 'entries'}
            </Text>
          </View>
        </View>

        <Text style={styles.heroAmount}>{formatINR(totals.total)}</Text>

        <View style={styles.splitBarTrack}>
          <View
            style={[
              styles.splitBarPersonal,
              { flex: Math.max(totals.personal, totals.total === 0 ? 1 : 0) },
            ]}
          />
          {totals.split > 0 ? (
            <View style={[styles.splitBarSplit, { flex: totals.split }]} />
          ) : null}
        </View>

        <View style={styles.heroMetaRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: PASTEL_THEME.ink }]} />
            <Text style={styles.legendText}>
              Personal {formatCompactINR(totals.personal)} ({totals.personalPct}%)
            </Text>
          </View>
          <View style={styles.legendItem}>
            <View
              style={[styles.legendDot, { backgroundColor: PASTEL_THEME.butter }]}
            />
            <Text style={styles.legendText}>
              Split {formatCompactINR(totals.split)} ({totals.splitPct}%)
            </Text>
          </View>
        </View>
      </View>

      {/* Split Filter Pills */}
      <View style={styles.splitFilterRow}>
        {SPLIT_FILTERS.map((opt) => {
          const active = splitFilter === opt.key;
          return (
            <Pressable
              key={opt.key}
              onPress={() => {
                triggerLayoutEase();
                setSplitFilter(opt.key);
              }}
              style={[styles.filterPill, active && styles.filterPillActive]}
            >
              <Text
                style={[
                  styles.filterPillText,
                  active && styles.filterPillTextActive,
                ]}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Donut Chart + 2-Column Category Tiles (reference layout) */}
      <View style={styles.chartCard}>
        <View style={styles.chartHeaderRow}>
          <Text style={styles.chartTitle}>Spend Breakdown</Text>
          <View style={styles.mediumHighlightPill}>
            <Text style={styles.mediumHighlightText}>
              {categoryBreakdown.length} categories
            </Text>
          </View>
        </View>

        <DonutChart
          segments={categoryBreakdown}
          centerValue={
            filteredTotal > 0 ? `-${formatCompactINR(filteredTotal)}` : '₹0'
          }
          centerLabel={splitFilter === 'all' ? 'total' : splitFilter}
        />

        {categoryBreakdown.length === 0 ? (
          <Text style={styles.emptyChartText}>
            No expenses recorded for this filter yet.
          </Text>
        ) : (
          <View style={styles.categoryGrid}>
            {categoryBreakdown.map((cat) => (
              <View key={cat.name} style={styles.catTile}>
                <View
                  style={[styles.catPctBubble, { backgroundColor: cat.color }]}
                >
                  <Text
                    style={[
                      styles.catPctText,
                      cat.color === PASTEL_THEME.ink && { color: '#FFFFFF' },
                    ]}
                  >
                    {cat.pct}%
                  </Text>
                </View>
                <View style={styles.catTileBottom}>
                  <Text style={styles.catTileName} numberOfLines={1}>
                    {cat.name}
                  </Text>
                  <Text style={styles.catTileAmount}>
                    -{formatCompactINR(cat.amount)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* 7-Day Spend Trend */}
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>7-Day Spend Trend</Text>
        <View style={styles.barChartRow}>
          {dailyBars.map((bar) => (
            <View key={bar.key} style={styles.barCol}>
              <Text style={styles.barValue} numberOfLines={1}>
                {bar.amount > 0 ? formatCompactINR(bar.amount) : ''}
              </Text>
              <View style={styles.barTrack}>
                <AnimatedVerticalBar
                  heightPct={bar.heightPct}
                  color={bar.color}
                />
              </View>
              <Text style={styles.barDay}>{bar.label}</Text>
            </View>
          ))}
        </View>
      </View>

      <Text style={styles.listHeading}>
        Transactions ({filteredExpenses.length})
      </Text>

      {filteredExpenses.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>
            Tap + on the bottom left to add an expense, or enable apps from the top right to track notifications automatically.
          </Text>
        </View>
      ) : (
        filteredExpenses.map((item) => {
          const badgeBg =
            CATEGORY_COLOR_MAP[item.category] || PASTEL_THEME.surfaceAlt;
          const badgeInk =
            CATEGORY_INK_MAP[item.category] || PASTEL_THEME.textPrimary;

          return (
            <Pressable
              key={item.id}
              onPress={() => setInspectedExpense(item)}
              style={({ pressed }) => [
                styles.expenseCard,
                pressed && styles.cardPressed,
              ]}
            >
              <View style={styles.expenseTopRow}>
                <View style={styles.expenseTags}>
                  <View style={[styles.catBadge, { backgroundColor: badgeBg }]}>
                    <Text style={[styles.catBadgeText, { color: badgeInk }]}>
                      {item.category}
                    </Text>
                  </View>
                  {item.subcategory ? (
                    <View style={styles.subBadge}>
                      <Text style={styles.subBadgeText}>{item.subcategory}</Text>
                    </View>
                  ) : null}
                  {item.isSplit ? (
                    <View style={styles.splitBadge}>
                      <Text style={styles.splitBadgeText}>SPLIT</Text>
                    </View>
                  ) : null}
                </View>

                <Text style={styles.expenseAmount}>
                  -{formatINR(item.amount)}
                </Text>
              </View>

              <View style={styles.expenseBottomRow}>
                <Text style={styles.expenseSubline} numberOfLines={1}>
                  {[item.merchant, item.note, item.sourceApp]
                    .filter(Boolean)
                    .join(' • ') || 'Saved expense'}
                </Text>
                <Text style={styles.expenseTime}>{formatTime(item.spentAt)}</Text>
              </View>
            </Pressable>
          );
        })
      )}

      <SmoothBottomSheetModal
        visible={inspectedExpense != null}
        onClose={() => setInspectedExpense(null)}
        sheetStyle={styles.modalCard}
      >
        {modalExpense ? (
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {modalExpense.category}
                {modalExpense.subcategory
                  ? ` • ${modalExpense.subcategory}`
                  : ''}
              </Text>
              <CloseButton onPress={() => setInspectedExpense(null)} />
            </View>

            <Text style={styles.modalAmount}>
              {formatINR(modalExpense.amount)}
            </Text>
            <Text style={styles.modalMeta}>
              {formatFullTimestamp(modalExpense.spentAt)} •{' '}
              {modalExpense.isSplit ? 'Split Expense' : 'Personal Expense'}
            </Text>

            {modalExpense.merchant ? (
              <Text style={styles.modalDetail}>
                Merchant: {modalExpense.merchant}
              </Text>
            ) : null}
            {modalExpense.note ? (
              <Text style={styles.modalDetail}>
                Note: {modalExpense.note}
              </Text>
            ) : null}
            {modalExpense.sourceApp ? (
              <Text style={styles.modalDetail}>
                Source: {modalExpense.sourceApp}
              </Text>
            ) : null}

            <Pressable
              onPress={() => {
                const id = modalExpense.id;
                setInspectedExpense(null);
                onDeleteExpense(id);
              }}
              style={styles.deleteBtn}
            >
              <Text style={styles.deleteBtnText}>Delete Expense</Text>
            </Pressable>
          </ScrollView>
        ) : null}
      </SmoothBottomSheetModal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  periodRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 14,
    paddingHorizontal: 10,
  },
  periodTab: {
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  periodText: {
    fontSize: 14,
    fontWeight: '600',
    color: PASTEL_THEME.textMuted,
  },
  periodTextActive: {
    color: PASTEL_THEME.textPrimary,
    fontWeight: '800',
  },
  periodUnderline: {
    marginTop: 4,
    height: 2.5,
    width: '100%',
    borderRadius: 2,
    backgroundColor: PASTEL_THEME.ink,
  },
  mintHeroCard: {
    backgroundColor: PASTEL_THEME.mint,
    borderRadius: 24,
    padding: 20,
    marginBottom: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  heroCircleDecor: {
    position: 'absolute',
    right: -36,
    top: -28,
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 1.5,
    borderColor: 'rgba(26, 27, 30, 0.16)',
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  heroLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: PASTEL_THEME.inkSoft,
  },
  heroCountPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  heroCount: {
    fontSize: 11,
    fontWeight: '700',
    color: PASTEL_THEME.ink,
  },
  heroAmount: {
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -1,
    color: PASTEL_THEME.ink,
    marginBottom: 14,
  },
  splitBarTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(26, 27, 30, 0.12)',
    flexDirection: 'row',
    overflow: 'hidden',
    marginBottom: 10,
  },
  splitBarPersonal: {
    backgroundColor: PASTEL_THEME.ink,
  },
  splitBarSplit: {
    backgroundColor: PASTEL_THEME.butter,
  },
  heroMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 12,
    color: PASTEL_THEME.ink,
    fontWeight: '700',
  },
  splitFilterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  filterPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: PASTEL_THEME.surface,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
    alignItems: 'center',
  },
  filterPillActive: {
    backgroundColor: PASTEL_THEME.butter,
    borderColor: PASTEL_THEME.butter,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: PASTEL_THEME.textSecondary,
  },
  filterPillTextActive: {
    color: PASTEL_THEME.butterInk,
    fontWeight: '800',
  },
  chartCard: {
    backgroundColor: PASTEL_THEME.surface,
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
    marginBottom: 12,
  },
  chartHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
    color: PASTEL_THEME.textPrimary,
    marginBottom: 10,
  },
  mediumHighlightPill: {
    backgroundColor: PASTEL_THEME.butterSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 10,
  },
  mediumHighlightText: {
    fontSize: 11,
    fontWeight: '700',
    color: PASTEL_THEME.butterInk,
  },
  emptyChartText: {
    fontSize: 13,
    color: PASTEL_THEME.textMuted,
    textAlign: 'center',
    marginTop: 14,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 18,
  },
  catTile: {
    width: '48%',
    backgroundColor: PASTEL_THEME.bg,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
  },
  catPctBubble: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    marginBottom: 10,
  },
  catPctText: {
    fontSize: 12,
    fontWeight: '800',
    color: PASTEL_THEME.ink,
  },
  catTileBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 6,
  },
  catTileName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: PASTEL_THEME.textPrimary,
  },
  catTileAmount: {
    fontSize: 13,
    fontWeight: '800',
    color: PASTEL_THEME.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  barChartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 116,
    gap: 6,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
  },
  barValue: {
    fontSize: 9,
    fontWeight: '700',
    color: PASTEL_THEME.textSecondary,
    marginBottom: 4,
    height: 12,
  },
  barTrack: {
    flex: 1,
    width: '66%',
    justifyContent: 'flex-end',
    backgroundColor: PASTEL_THEME.bg,
    borderRadius: 8,
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 8,
  },
  barDay: {
    fontSize: 11,
    fontWeight: '700',
    color: PASTEL_THEME.textSecondary,
    marginTop: 5,
  },
  listHeading: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
    color: PASTEL_THEME.textPrimary,
    marginTop: 4,
    marginBottom: 10,
  },
  emptyCard: {
    backgroundColor: PASTEL_THEME.surface,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
  },
  emptyText: {
    fontSize: 13,
    lineHeight: 19,
    color: PASTEL_THEME.textSecondary,
    textAlign: 'center',
  },
  expenseCard: {
    backgroundColor: PASTEL_THEME.surface,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
    marginBottom: 9,
  },
  cardPressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.9,
  },
  expenseTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    gap: 8,
  },
  expenseTags: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  catBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  catBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  subBadge: {
    backgroundColor: PASTEL_THEME.surfaceAlt,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  subBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: PASTEL_THEME.textSecondary,
  },
  splitBadge: {
    backgroundColor: PASTEL_THEME.butterSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  splitBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: PASTEL_THEME.butterInk,
  },
  expenseAmount: {
    fontSize: 16,
    fontWeight: '800',
    color: PASTEL_THEME.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  expenseBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  expenseSubline: {
    flex: 1,
    fontSize: 12,
    color: PASTEL_THEME.textSecondary,
  },
  expenseTime: {
    fontSize: 11,
    color: PASTEL_THEME.textMuted,
    fontVariant: ['tabular-nums'],
  },
  modalCard: {
    backgroundColor: PASTEL_THEME.bg,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    borderColor: PASTEL_THEME.border,
    padding: 20,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: PASTEL_THEME.textPrimary,
    flex: 1,
  },
  modalAmount: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.7,
    color: PASTEL_THEME.textPrimary,
    marginBottom: 4,
  },
  modalMeta: {
    fontSize: 12,
    color: PASTEL_THEME.textSecondary,
    marginBottom: 14,
  },
  modalDetail: {
    fontSize: 14,
    color: PASTEL_THEME.textPrimary,
    marginBottom: 8,
  },
  deleteBtn: {
    backgroundColor: PASTEL_THEME.dangerBg,
    borderWidth: 1,
    borderColor: PASTEL_THEME.dangerBorder,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 12,
  },
  deleteBtnText: {
    color: PASTEL_THEME.danger,
    fontSize: 14,
    fontWeight: '800',
  },
});
