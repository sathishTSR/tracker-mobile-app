import { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CATEGORY_COLOR_MAP, formatINR } from '../constants/categories';
import { formatFullTimestamp, formatTime } from '../utils/formatters';

const PERIOD_OPTIONS = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: '7D' },
  { key: '30d', label: '30D' },
  { key: 'all', label: 'All' },
];

const SPLIT_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'personal', label: 'Personal' },
  { key: 'split', label: 'Split' },
];

export function ExpensesTab({
  expenses,
  pendingCount,
  onOpenAddExpense,
  onReviewPending,
  onDeleteExpense,
}) {
  const [period, setPeriod] = useState('30d');
  const [splitFilter, setSplitFilter] = useState('all');
  const [inspectedExpense, setInspectedExpense] = useState(null);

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
      .map(([name, amount]) => ({
        name,
        amount,
        pct: total > 0 ? Math.round((amount / total) * 100) : 0,
        color: CATEGORY_COLOR_MAP[name] || '#4B5563',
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
    return days.map((d) => ({
      ...d,
      heightPct: Math.max(d.amount > 0 ? 10 : 3, Math.round((d.amount / max) * 100)),
    }));
  }, [filteredExpenses]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {pendingCount > 0 ? (
        <Pressable onPress={onReviewPending} style={styles.pendingBanner}>
          <View style={styles.pendingLeft}>
            <View style={styles.pendingDot} />
            <Text style={styles.pendingText}>
              {pendingCount} detected {pendingCount === 1 ? 'expense' : 'expenses'} waiting to categorize
            </Text>
          </View>
          <Text style={styles.pendingAction}>Review →</Text>
        </Pressable>
      ) : null}

      <View style={styles.topActionsRow}>
        <View style={styles.periodChips}>
          {PERIOD_OPTIONS.map((opt) => {
            const active = period === opt.key;
            return (
              <Pressable
                key={opt.key}
                onPress={() => setPeriod(opt.key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable onPress={onOpenAddExpense} style={styles.addBtn}>
          <Text style={styles.addBtnText}>+ Add Expense</Text>
        </Pressable>
      </View>

      <View style={styles.heroCard}>
        <View style={styles.heroHeader}>
          <Text style={styles.heroLabel}>OVERALL SPEND</Text>
          <Text style={styles.heroCount}>
            {periodExpenses.length}{' '}
            {periodExpenses.length === 1 ? 'entry' : 'entries'}
          </Text>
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
            <View style={[styles.legendDot, { backgroundColor: '#FFFFFF' }]} />
            <Text style={styles.legendText}>
              Personal {formatINR(totals.personal)} ({totals.personalPct}%)
            </Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#10B981' }]} />
            <Text style={styles.legendText}>
              Split {formatINR(totals.split)} ({totals.splitPct}%)
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.splitFilterRow}>
        {SPLIT_FILTERS.map((opt) => {
          const active = splitFilter === opt.key;
          return (
            <Pressable
              key={opt.key}
              onPress={() => setSplitFilter(opt.key)}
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

      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>7-Day Spend Trend</Text>
        <View style={styles.barChartRow}>
          {dailyBars.map((bar) => (
            <View key={bar.key} style={styles.barCol}>
              <Text style={styles.barValue} numberOfLines={1}>
                {bar.amount > 0 ? formatINR(bar.amount) : ''}
              </Text>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    {
                      height: `${bar.heightPct}%`,
                      backgroundColor: bar.amount > 0 ? '#111827' : '#E5E7EB',
                    },
                  ]}
                />
              </View>
              <Text style={styles.barDay}>{bar.label}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>Category Breakdown</Text>
        {categoryBreakdown.length === 0 ? (
          <Text style={styles.emptyChartText}>
            No expenses recorded for this filter yet.
          </Text>
        ) : (
          <View style={styles.catList}>
            {categoryBreakdown.map((cat) => (
              <View key={cat.name} style={styles.catRow}>
                <View style={styles.catLabelRow}>
                  <View style={styles.catNameWrap}>
                    <View
                      style={[styles.catDot, { backgroundColor: cat.color }]}
                    />
                    <Text style={styles.catName}>{cat.name}</Text>
                  </View>
                  <Text style={styles.catAmount}>
                    {formatINR(cat.amount)} ({cat.pct}%)
                  </Text>
                </View>
                <View style={styles.catBarBg}>
                  <View
                    style={[
                      styles.catBarFill,
                      {
                        width: `${Math.max(cat.pct, 4)}%`,
                        backgroundColor: cat.color,
                      },
                    ]}
                  />
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      <Text style={styles.listHeading}>
        Saved Encrypted Expenses ({filteredExpenses.length})
      </Text>

      {filteredExpenses.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>
            Add a manual expense or configure a keyword rule on Gmail / Messages to automatically pop up and save Rs. expenses here.
          </Text>
        </View>
      ) : (
        filteredExpenses.map((item) => {
          const color = CATEGORY_COLOR_MAP[item.category] || '#4B5563';
          return (
            <Pressable
              key={item.id}
              onPress={() => setInspectedExpense(item)}
              style={styles.expenseCard}
            >
              <View style={styles.expenseTopRow}>
                <View style={styles.expenseTags}>
                  <View style={[styles.catBadge, { backgroundColor: color }]}>
                    <Text style={styles.catBadgeText}>{item.category}</Text>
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
                  {formatINR(item.amount)}
                </Text>
              </View>

              <View style={styles.expenseBottomRow}>
                <Text style={styles.expenseSubline} numberOfLines={1}>
                  {[item.merchant, item.note, item.sourceApp]
                    .filter(Boolean)
                    .join(' • ') || 'Encrypted entry'}
                </Text>
                <Text style={styles.expenseTime}>{formatTime(item.spentAt)}</Text>
              </View>
            </Pressable>
          );
        })
      )}

      <Modal
        visible={inspectedExpense != null}
        transparent
        animationType="slide"
        onRequestClose={() => setInspectedExpense(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            {inspectedExpense ? (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>
                    {inspectedExpense.category}
                    {inspectedExpense.subcategory
                      ? ` • ${inspectedExpense.subcategory}`
                      : ''}
                  </Text>
                  <Pressable
                    onPress={() => setInspectedExpense(null)}
                    style={styles.modalCloseBtn}
                  >
                    <Text style={styles.modalCloseText}>Close</Text>
                  </Pressable>
                </View>

                <Text style={styles.modalAmount}>
                  {formatINR(inspectedExpense.amount)}
                </Text>
                <Text style={styles.modalMeta}>
                  {formatFullTimestamp(inspectedExpense.spentAt)} •{' '}
                  {inspectedExpense.isSplit ? 'Split Expense' : 'Personal Expense'}
                </Text>

                {inspectedExpense.merchant ? (
                  <Text style={styles.modalDetail}>
                    Merchant: {inspectedExpense.merchant}
                  </Text>
                ) : null}
                {inspectedExpense.note ? (
                  <Text style={styles.modalDetail}>
                    Note: {inspectedExpense.note}
                  </Text>
                ) : null}
                {inspectedExpense.sourceApp ? (
                  <Text style={styles.modalDetail}>
                    Source: {inspectedExpense.sourceApp}
                  </Text>
                ) : null}

                {inspectedExpense.encryptedMeta ? (
                  <View style={styles.cryptoBox}>
                    <Text style={styles.cryptoBoxHeading}>
                      ENCRYPTED ON-DEVICE RECORD
                    </Text>
                    <Text style={styles.cryptoLine}>
                      Cipher: {inspectedExpense.encryptedMeta.cipher}
                    </Text>
                    <Text style={styles.cryptoLine}>
                      IV: {inspectedExpense.encryptedMeta.ivPreview}...
                    </Text>
                    <Text style={styles.cryptoLine}>
                      Wrapped Key: {inspectedExpense.encryptedMeta.dekPreview}...
                    </Text>
                    <Text style={styles.cryptoLine}>
                      Ciphertext: {inspectedExpense.encryptedMeta.ciphertextPreview}...
                    </Text>
                  </View>
                ) : null}

                <Pressable
                  onPress={() => {
                    const id = inspectedExpense.id;
                    setInspectedExpense(null);
                    onDeleteExpense(id);
                  }}
                  style={styles.deleteBtn}
                >
                  <Text style={styles.deleteBtnText}>Delete Expense</Text>
                </Pressable>
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 28,
  },
  pendingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  pendingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  pendingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D71920',
  },
  pendingText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#991B1B',
  },
  pendingAction: {
    fontSize: 12,
    fontWeight: '800',
    color: '#B91C1C',
  },
  topActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    gap: 8,
  },
  periodChips: {
    flexDirection: 'row',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#E5E7EB',
  },
  chipActive: {
    backgroundColor: '#111827',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  addBtn: {
    backgroundColor: '#D71920',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  heroCard: {
    backgroundColor: '#111827',
    borderRadius: 18,
    padding: 18,
    marginBottom: 10,
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  heroLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: '#9CA3AF',
  },
  heroCount: {
    fontSize: 12,
    fontWeight: '600',
    color: '#9CA3AF',
  },
  heroAmount: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 12,
  },
  splitBarTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: '#374151',
    flexDirection: 'row',
    overflow: 'hidden',
    marginBottom: 10,
  },
  splitBarPersonal: {
    backgroundColor: '#FFFFFF',
  },
  splitBarSplit: {
    backgroundColor: '#10B981',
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
    color: '#E5E7EB',
    fontWeight: '600',
  },
  splitFilterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  filterPill: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
  },
  filterPillActive: {
    backgroundColor: '#111827',
    borderColor: '#111827',
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
  },
  chartCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 10,
  },
  chartTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 12,
  },
  barChartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 112,
    gap: 6,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
  },
  barValue: {
    fontSize: 9,
    color: '#6B7280',
    marginBottom: 4,
    height: 12,
  },
  barTrack: {
    flex: 1,
    width: '65%',
    justifyContent: 'flex-end',
    backgroundColor: '#F3F4F6',
    borderRadius: 6,
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 6,
  },
  barDay: {
    fontSize: 11,
    fontWeight: '600',
    color: '#4B5563',
    marginTop: 5,
  },
  emptyChartText: {
    fontSize: 13,
    color: '#6B7280',
  },
  catList: {
    gap: 10,
  },
  catRow: {
    gap: 4,
  },
  catLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  catNameWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  catDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  catName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#111827',
  },
  catAmount: {
    fontSize: 12,
    fontWeight: '700',
    color: '#374151',
  },
  catBarBg: {
    height: 7,
    backgroundColor: '#F3F4F6',
    borderRadius: 999,
    overflow: 'hidden',
  },
  catBarFill: {
    height: '100%',
    borderRadius: 999,
  },
  listHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4B5563',
    marginTop: 4,
    marginBottom: 8,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  emptyText: {
    fontSize: 13,
    lineHeight: 19,
    color: '#6B7280',
    textAlign: 'center',
  },
  expenseCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 8,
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
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  catBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  subBadge: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  subBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#374151',
  },
  splitBadge: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
  },
  splitBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#065F46',
  },
  expenseAmount: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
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
    color: '#6B7280',
  },
  expenseTime: {
    fontSize: 11,
    color: '#9CA3AF',
    fontVariant: ['tabular-nums'],
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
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
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    flex: 1,
  },
  modalCloseBtn: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  modalCloseText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
  },
  modalAmount: {
    fontSize: 28,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 4,
  },
  modalMeta: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 12,
  },
  modalDetail: {
    fontSize: 14,
    color: '#1F2937',
    marginBottom: 6,
  },
  cryptoBox: {
    backgroundColor: '#111827',
    borderRadius: 12,
    padding: 14,
    marginTop: 10,
    marginBottom: 14,
  },
  cryptoBoxHeading: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#34D399',
    marginBottom: 8,
  },
  cryptoLine: {
    fontSize: 11,
    lineHeight: 17,
    color: '#E5E7EB',
    fontFamily: 'monospace',
  },
  deleteBtn: {
    backgroundColor: '#FEE2E2',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  deleteBtnText: {
    color: '#B91C1C',
    fontSize: 14,
    fontWeight: '700',
  },
});
