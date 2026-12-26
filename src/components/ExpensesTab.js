import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  buildCategoryColorMaps,
  formatCompactINR,
  formatINR,
} from '../constants/categories';
import {
  adaptChartColor,
  useAppTheme,
  useThemedStyles,
} from '../constants/theme';
import { formatDayLabel, formatFullTimestamp, formatTime } from '../utils/formatters';
import { CloseButton } from './CloseButton';
import { DonutChart } from './DonutChart';
import { CalendarIcon, ChevronIcon } from './Icons';
import { SmoothBottomSheetModal } from './SmoothBottomSheetModal';
import { ThemedConfirmModal } from './ThemedConfirmModal';

const PERIOD_OPTIONS = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: 'Week' },
  { key: '30d', label: 'Month' },
  { key: 'all', label: 'All' },
];

const DAY_MS = 24 * 60 * 60 * 1000;

function getCurrentWeekMonday(now = new Date()) {
  const dayOfWeek = now.getDay();
  const diffFromMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - diffFromMonday
  );
}

function buildWeekRange(currentMonday, offset) {
  const startDate = new Date(
    currentMonday.getFullYear(),
    currentMonday.getMonth(),
    currentMonday.getDate() - offset * 7
  );
  const endDateInclusive = new Date(
    startDate.getFullYear(),
    startDate.getMonth(),
    startDate.getDate() + 6
  );
  const endDateExclusive = new Date(
    startDate.getFullYear(),
    startDate.getMonth(),
    startDate.getDate() + 7
  );

  const startStr = startDate.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  });
  const endStr = endDateInclusive.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  });
  const rangeLabel = `${startStr} – ${endStr}`;

  let title = rangeLabel;
  let subtitle = `${offset} weeks ago`;
  if (offset === 0) {
    title = 'This Week';
    subtitle = rangeLabel;
  } else if (offset === 1) {
    title = 'Last Week';
    subtitle = rangeLabel;
  }

  return {
    offset,
    startDate,
    start: startDate.getTime(),
    end: endDateExclusive.getTime(),
    rangeLabel,
    title,
    subtitle,
  };
}

function getExpenseCategories(item) {
  if (Array.isArray(item?.categories) && item.categories.length > 0) {
    return item.categories.map((c) => String(c).trim()).filter(Boolean);
  }
  if (typeof item?.category === 'string' && item.category.trim()) {
    const parsed = item.category
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    if (parsed.length > 0) {
      return parsed;
    }
  }
  return ['Other'];
}

function AnimatedVerticalBar({ heightPct, color }) {
  const [trackHeight, setTrackHeight] = useState(0);
  const [anim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (trackHeight <= 0) {
      return;
    }
    anim.setValue(0);
    Animated.timing(anim, {
      toValue: 1,
      duration: 340,
      easing: Easing.bezier(0.16, 1, 0.3, 1),
      useNativeDriver: true,
    }).start();
  }, [heightPct, trackHeight, anim]);

  const barPixelHeight =
    (trackHeight * Math.max(0, Math.min(100, heightPct))) / 100;

  return (
    <View
      style={{
        width: '100%',
        height: '100%',
        justifyContent: 'flex-end',
      }}
      onLayout={(e) => {
        const nextH = e.nativeEvent.layout.height;
        if (nextH > 0 && Math.abs(nextH - trackHeight) > 0.5) {
          setTrackHeight(nextH);
        }
      }}
    >
      {trackHeight > 0 ? (
        <Animated.View
          renderToHardwareTextureAndroid
          style={{
            width: '100%',
            borderRadius: 8,
            height: barPixelHeight,
            backgroundColor: color,
            transform: [
              {
                translateY: anim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [barPixelHeight, 0],
                }),
              },
            ],
          }}
        />
      ) : null}
    </View>
  );
}

export function ExpensesTab({
  expenses,
  categories,
  onEditExpense,
  onDeleteExpense,
}) {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const { colorMap: categoryColorMap, inkMap: categoryInkMap } = useMemo(
    () => buildCategoryColorMaps(categories),
    [categories]
  );
  const [period, setPeriod] = useState('7d');
  const [selectedWeekOffset, setSelectedWeekOffset] = useState(0);
  const [weekReloadKey, setWeekReloadKey] = useState(0);
  const [weekDropdownOpen, setWeekDropdownOpen] = useState(false);
  const [weekDropdownRect, setWeekDropdownRect] = useState({
    x: 16,
    y: 120,
    width: 140,
    height: 32,
  });
  const [selectedDayKey, setSelectedDayKey] = useState(null);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState(null);
  const [expenseModal, setExpenseModal] = useState({
    visible: false,
    expense: null,
  });
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [contentFadeAnim] = useState(() => new Animated.Value(1));
  const [dropdownAnim] = useState(() => new Animated.Value(0));

  const modalExpense = expenseModal.expense;

  const weekTabRef = useRef(null);
  const weekCalendarRef = useRef(null);
  const scrollRef = useRef(null);
  const scrollYRef = useRef(0);
  const trendCardYRef = useRef(null);
  const dropdownSourceRef = useRef('tab');
  const contentSizeReadyRef = useRef(false);
  const pendingScrollRestoreRef = useRef(null);
  const dropdownAnimStartedRef = useRef(false);

  const tryRestoreScroll = useCallback(() => {
    const pending = pendingScrollRestoreRef.current;
    if (!pending || !contentSizeReadyRef.current || !scrollRef.current) {
      return;
    }
    if (pending.anchorToTrend && trendCardYRef.current == null) {
      return;
    }
    let targetY = pending.scrollY;
    if (
      pending.anchorToTrend &&
      pending.oldTrendY != null &&
      trendCardYRef.current != null
    ) {
      const delta = trendCardYRef.current - pending.oldTrendY;
      targetY = Math.max(0, pending.scrollY + delta);
    }
    pendingScrollRestoreRef.current = null;
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: targetY, animated: false });
    });
  }, []);

  useEffect(() => {
    contentFadeAnim.setValue(0.25);
    Animated.timing(contentFadeAnim, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [period, selectedWeekOffset, weekReloadKey, contentFadeAnim]);

  const startDropdownAnimation = useCallback(() => {
    if (dropdownAnimStartedRef.current) {
      return;
    }
    dropdownAnimStartedRef.current = true;
    dropdownAnim.stopAnimation();
    dropdownAnim.setValue(0);
    Animated.timing(dropdownAnim, {
      toValue: 1,
      duration: 180,
      easing: Easing.bezier(0.16, 1, 0.3, 1),
      useNativeDriver: false,
    }).start();
  }, [dropdownAnim]);

  useEffect(() => {
    if (weekDropdownOpen) {
      dropdownAnimStartedRef.current = false;
      dropdownAnim.setValue(0);
      const timer = setTimeout(startDropdownAnimation, 32);
      return () => clearTimeout(timer);
    }
    dropdownAnimStartedRef.current = false;
    return undefined;
  }, [weekDropdownOpen, dropdownAnim, startDropdownAnimation]);

  const weekOptions = useMemo(() => {
    const now = new Date();
    const currentMonday = getCurrentWeekMonday(now);
    const currentMondayMs = currentMonday.getTime();
    let oldestTs = currentMondayMs;

    for (const item of expenses) {
      const ts = item.spentAt || 0;
      if (ts > 0 && ts < oldestTs) {
        oldestTs = ts;
      }
    }

    const weeksFromOldest = Math.ceil(
      Math.max(0, currentMondayMs - oldestTs) / (7 * DAY_MS)
    );
    const totalWeeks = Math.min(52, Math.max(8, weeksFromOldest + 1));
    const options = [];

    for (let offset = 0; offset < totalWeeks; offset += 1) {
      const range = buildWeekRange(currentMonday, offset);
      let total = 0;
      let count = 0;
      for (const item of expenses) {
        const ts = item.spentAt || 0;
        if (ts >= range.start && ts < range.end) {
          total += Number(item.amount) || 0;
          count += 1;
        }
      }
      options.push({ ...range, total, count });
    }

    return options;
  }, [expenses]);

  const activeWeekOffset = period === '7d' ? selectedWeekOffset : 0;
  const activeWeek = useMemo(
    () =>
      weekOptions.find((w) => w.offset === activeWeekOffset) ||
      weekOptions[0] ||
      buildWeekRange(getCurrentWeekMonday(), 0),
    [weekOptions, activeWeekOffset]
  );

  const openWeekDropdownFromRef = (triggerRef, source = 'tab') => {
    dropdownSourceRef.current = source;
    if (weekDropdownOpen) {
      setWeekDropdownOpen(false);
      return;
    }
    if (typeof triggerRef?.current?.measureInWindow === 'function') {
      triggerRef.current.measureInWindow((x, y, width, height) => {
        setWeekDropdownRect({
          x,
          y,
          width: width > 0 ? width : 140,
          height: height > 0 ? height : 32,
        });
        setWeekDropdownOpen(true);
      });
    } else {
      setWeekDropdownOpen(true);
    }
  };

  const handleSelectWeek = (offset) => {
    pendingScrollRestoreRef.current = {
      scrollY: scrollYRef.current,
      oldTrendY: trendCardYRef.current,
      anchorToTrend:
        dropdownSourceRef.current === 'calendar' || scrollYRef.current > 100,
    };
    contentSizeReadyRef.current = false;
    trendCardYRef.current = null;
    setSelectedWeekOffset(offset);
    setSelectedDayKey(null);
    setSelectedCategoryFilter(null);
    setWeekReloadKey((n) => n + 1);
    setWeekDropdownOpen(false);
  };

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
        return ts >= activeWeek.start && ts < activeWeek.end;
      }
      if (period === '30d') {
        return ts >= startOfToday - 29 * DAY_MS;
      }
      return true;
    });
  }, [expenses, period, activeWeek]);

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

  const dailyBars = useMemo(() => {
    const now = new Date();
    const mondayDate = activeWeek.startDate;
    const todayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

    const days = [];
    for (let i = 0; i < 7; i += 1) {
      const startDate = new Date(
        mondayDate.getFullYear(),
        mondayDate.getMonth(),
        mondayDate.getDate() + i
      );
      const endDate = new Date(
        mondayDate.getFullYear(),
        mondayDate.getMonth(),
        mondayDate.getDate() + i + 1
      );
      const start = startDate.getTime();
      const end = endDate.getTime();
      const key = `${startDate.getFullYear()}-${startDate.getMonth() + 1}-${startDate.getDate()}`;
      const sum = expenses
        .filter((e) => (e.spentAt || 0) >= start && (e.spentAt || 0) < end)
        .reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
      days.push({
        key,
        start,
        end,
        label: startDate.toLocaleDateString([], { weekday: 'short' }).slice(0, 2),
        shortDate: startDate.toLocaleDateString([], {
          month: 'short',
          day: 'numeric',
        }),
        fullLabel: startDate.toLocaleDateString([], {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        }),
        amount: sum,
        isToday: key === todayKey,
      });
    }
    const max = Math.max(...days.map((d) => d.amount), 1);
    return days.map((d) => {
      const isSelected = selectedDayKey === d.key;
      let color = theme.chartEmpty;
      if (d.amount > 0) {
        color = isSelected || d.isToday ? theme.chartHighlight : theme.chartBar;
      } else if (isSelected) {
        color = theme.borderStrong;
      }

      return {
        ...d,
        color,
        heightPct:
          d.amount > 0
            ? Math.max(12, Math.round((d.amount / max) * 100))
            : 4,
      };
    });
  }, [expenses, activeWeek, selectedDayKey, theme]);

  const selectedDayBar = useMemo(
    () => dailyBars.find((bar) => bar.key === selectedDayKey) || null,
    [dailyBars, selectedDayKey]
  );

  const filteredExpenses = useMemo(() => {
    if (selectedDayBar) {
      return expenses.filter((item) => {
        const ts = item.spentAt || 0;
        return ts >= selectedDayBar.start && ts < selectedDayBar.end;
      });
    }
    return periodExpenses;
  }, [expenses, periodExpenses, selectedDayBar]);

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
      const cats = getExpenseCategories(item);
      const share = amt / cats.length;
      for (const key of cats) {
        map.set(key, (map.get(key) || 0) + share);
      }
    }

    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, amount], index) => {
        const baseColor =
          categoryColorMap[name] ||
          theme.chartPalette[index % theme.chartPalette.length] ||
          theme.mint;
        return {
          name,
          amount,
          pct: total > 0 ? Math.round((amount / total) * 100) : 0,
          color: adaptChartColor(baseColor, theme.isDark),
        };
      });
  }, [filteredExpenses, categoryColorMap, theme]);

  const selectedCategoryBreakdown = useMemo(
    () =>
      categoryBreakdown.find((cat) => cat.name === selectedCategoryFilter) ||
      null,
    [categoryBreakdown, selectedCategoryFilter]
  );

  const visibleExpenses = useMemo(() => {
    if (!selectedCategoryBreakdown) {
      return filteredExpenses;
    }
    return filteredExpenses.filter((item) =>
      getExpenseCategories(item).includes(selectedCategoryBreakdown.name)
    );
  }, [filteredExpenses, selectedCategoryBreakdown]);

  const dropdownPanelWidth = Math.min(264, windowWidth - 28);
  const dropdownPanelLeft = Math.max(
    14,
    Math.min(weekDropdownRect.x, windowWidth - dropdownPanelWidth - 14)
  );
  const dropdownPanelTop = weekDropdownRect.y + weekDropdownRect.height + 6;
  const dropdownPanelMaxHeight = Math.max(
    150,
    Math.min(300, windowHeight - dropdownPanelTop - 24)
  );

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      stickyHeaderIndices={[3]}
      onScroll={(e) => {
        scrollYRef.current = e.nativeEvent.contentOffset.y;
      }}
      scrollEventThrottle={16}
      onContentSizeChange={() => {
        contentSizeReadyRef.current = true;
        tryRestoreScroll();
      }}
    >
      {/* 0: Underlined Period Selector */}
      <View style={styles.periodRow}>
        {PERIOD_OPTIONS.map((opt) => {
          const active = period === opt.key;
          const isWeekTab = opt.key === '7d';
          return (
            <Pressable
              key={opt.key}
              ref={isWeekTab ? weekTabRef : undefined}
              onPress={() => {
                if (isWeekTab && period === '7d') {
                  openWeekDropdownFromRef(weekTabRef, 'tab');
                  return;
                }
                pendingScrollRestoreRef.current = null;
                setWeekDropdownOpen(false);
                setSelectedDayKey(null);
                setSelectedCategoryFilter(null);
                if (isWeekTab) {
                  setSelectedWeekOffset(0);
                }
                setPeriod(opt.key);
              }}
              style={styles.periodTab}
            >
              <View style={styles.periodLabelRow}>
                <Text
                  style={[styles.periodText, active && styles.periodTextActive]}
                >
                  {opt.label}
                </Text>
                {isWeekTab && active ? (
                  <ChevronIcon
                    color={theme.textPrimary}
                    size={12}
                    direction={weekDropdownOpen ? 'up' : 'down'}
                  />
                ) : null}
              </View>
              {active ? <View style={styles.periodUnderline} /> : null}
            </Pressable>
          );
        })}
      </View>

      {/* 1: Mint Card Hero */}
      <View>
        <Animated.View
          key={`hero-${period}-${activeWeekOffset}-${weekReloadKey}`}
          renderToHardwareTextureAndroid
          style={{ opacity: contentFadeAnim }}
        >
          <View style={styles.mintHeroCard}>
        <View style={styles.heroCircleDecor} pointerEvents="none" />
        <View style={styles.heroHeader}>
          <Text style={styles.heroLabel}>
            {period === '7d'
              ? `${activeWeek.offset === 0 ? 'This Week' : activeWeek.title} • ${activeWeek.rangeLabel}`
              : 'Overall Spend'}
          </Text>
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
            <View style={[styles.legendDot, { backgroundColor: theme.heroText }]} />
            <Text style={styles.legendText}>
              Personal {formatCompactINR(totals.personal)} ({totals.personalPct}%)
            </Text>
          </View>
          <View style={styles.legendItem}>
            <View
              style={[styles.legendDot, { backgroundColor: theme.butter }]}
            />
            <Text style={styles.legendText}>
              Split {formatCompactINR(totals.split)} ({totals.splitPct}%)
            </Text>
          </View>
        </View>
          </View>
        </Animated.View>
      </View>

      {/* 2: Donut Chart + 2-Column Category Tiles */}
      <View
        onLayout={(e) => {
          trendCardYRef.current =
            e.nativeEvent.layout.y + e.nativeEvent.layout.height;
          tryRestoreScroll();
        }}
      >
        <Animated.View
          key={`breakdown-${period}-${activeWeekOffset}-${weekReloadKey}`}
          renderToHardwareTextureAndroid
          style={{ opacity: contentFadeAnim }}
        >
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
            selectedCategoryBreakdown
              ? `-${formatCompactINR(selectedCategoryBreakdown.amount)}`
              : filteredTotal > 0
                ? `-${formatCompactINR(filteredTotal)}`
                : '₹0'
          }
          centerLabel={
            selectedCategoryBreakdown
              ? selectedCategoryBreakdown.name
              : selectedDayBar
                ? selectedDayBar.shortDate
                : 'total'
          }
        />

        {categoryBreakdown.length === 0 ? (
          <Text style={styles.emptyChartText}>
            No expenses recorded for this filter yet.
          </Text>
        ) : (
          <View style={styles.categoryGrid}>
            {categoryBreakdown.map((cat) => {
              const isSelected = selectedCategoryBreakdown?.name === cat.name;
              const isDimmed = Boolean(selectedCategoryBreakdown) && !isSelected;
              return (
                <Pressable
                  key={cat.name}
                  onPress={() => {
                    setSelectedCategoryFilter((prev) =>
                      prev === cat.name ? null : cat.name
                    );
                  }}
                  style={[styles.catTile, isDimmed && styles.catTileDimmed]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`Filter by ${cat.name}`}
                >
                  <View
                    style={[styles.catPctBubble, { backgroundColor: cat.color }]}
                  >
                    <Text style={styles.catPctText}>{cat.pct}%</Text>
                  </View>
                  <View style={styles.catTileBottom}>
                    <Text
                      style={[
                        styles.catTileName,
                        isSelected && styles.catTileNameSelected,
                      ]}
                      numberOfLines={1}
                    >
                      {cat.name}
                    </Text>
                    <Text style={styles.catTileAmount}>
                      -{formatCompactINR(cat.amount)}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
          </View>
        </Animated.View>
      </View>

      {/* 3: Sticky 7-Day Spend Trend */}
      <View style={styles.stickyTrendWrapper}>
        <Animated.View
          key={`trend-${period}-${activeWeekOffset}-${weekReloadKey}`}
          renderToHardwareTextureAndroid
          style={{ opacity: contentFadeAnim }}
        >
          <View style={[styles.chartCard, styles.stickyTrendCard]}>
        <View style={styles.trendHeaderRow}>
          <Text style={styles.trendTitle}>7-Day Spend Trend</Text>
          <View style={styles.trendHeaderActions}>
            {selectedDayBar ? (
              <Pressable
                onPress={() => {
                  setSelectedDayKey(null);
                }}
                style={styles.dayFilterClearPill}
              >
                <Text style={styles.dayFilterClearText}>
                  {selectedDayBar.fullLabel} ×
                </Text>
              </Pressable>
            ) : null}
            {period === '7d' ? (
              <Pressable
                ref={weekCalendarRef}
                onPress={() => openWeekDropdownFromRef(weekCalendarRef, 'calendar')}
                style={[
                  styles.weekPickerPill,
                  weekDropdownOpen && styles.weekPickerPillActive,
                ]}
              >
                <CalendarIcon color={theme.ink} size={13} />
                <Text style={styles.weekPickerPillText}>
                  {activeWeek.rangeLabel}
                </Text>
                <ChevronIcon
                  color={theme.ink}
                  size={12}
                  direction={weekDropdownOpen ? 'up' : 'down'}
                />
              </Pressable>
            ) : null}
          </View>
        </View>
        <View style={styles.barChartRow}>
          {dailyBars.map((bar) => {
            const isSelected = selectedDayBar?.key === bar.key;
            const isDimmed = Boolean(selectedDayBar) && !isSelected;
            return (
              <Pressable
                key={bar.key}
                onPress={() => {
                  setSelectedDayKey((prev) =>
                    prev === bar.key ? null : bar.key
                  );
                }}
                style={[styles.barCol, isDimmed && styles.barColDimmed]}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`Filter by ${bar.fullLabel}`}
              >
                <Text
                  style={[styles.barValue, isSelected && styles.barValueSelected]}
                  numberOfLines={1}
                >
                  {bar.amount > 0 ? formatCompactINR(bar.amount) : ''}
                </Text>
                <View style={styles.barTrack}>
                  <AnimatedVerticalBar
                    heightPct={bar.heightPct}
                    color={bar.color}
                  />
                </View>
                <Text
                  style={[styles.barDay, isSelected && styles.barDaySelected]}
                >
                  {bar.label}
                </Text>
              </Pressable>
            );
          })}
            </View>
          </View>
        </Animated.View>
      </View>

      {/* 4: Transactions List */}
      <View>
        <Animated.View
          key={`tx-${period}-${activeWeekOffset}-${weekReloadKey}`}
          renderToHardwareTextureAndroid
          style={{ opacity: contentFadeAnim }}
        >
          <View style={styles.transactionsHeaderRow}>
            <Text style={styles.listHeading}>Transactions</Text>
            {selectedCategoryBreakdown ? (
              <Pressable
                onPress={() => setSelectedCategoryFilter(null)}
                style={styles.dayFilterClearPill}
              >
                <Text style={styles.dayFilterClearText}>
                  {selectedCategoryBreakdown.name} ×
                </Text>
              </Pressable>
            ) : null}
          </View>

      {visibleExpenses.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>
            {selectedCategoryBreakdown
              ? `No ${selectedCategoryBreakdown.name} expenses found. Tap the highlighted tile to clear.`
              : selectedDayBar
                ? `No expenses recorded on ${selectedDayBar.fullLabel}. Tap the highlighted day bar to clear.`
                : 'Tap + on the top right to add an expense, or enable apps from the bottom left to track notifications automatically.'}
          </Text>
        </View>
      ) : (
        visibleExpenses.map((item) => {
          const itemCategories = getExpenseCategories(item);
          const noteText =
            typeof item.note === 'string' ? item.note.trim() : '';
          const typeLabel = item.isSplit ? 'Split' : 'Personal';
          const timeText =
            period === 'today' || selectedDayBar
              ? formatTime(item.spentAt)
              : `${formatDayLabel(item.spentAt)} • ${formatTime(item.spentAt)}`;

          return (
            <Pressable
              key={item.id}
              onPress={() => setExpenseModal({ visible: true, expense: item })}
              style={({ pressed }) => [
                styles.expenseCard,
                pressed && styles.cardPressed,
              ]}
            >
              <View style={styles.expenseTopRow}>
                <View style={styles.expenseTags}>
                  {itemCategories.map((catName) => {
                    const rawColor = categoryColorMap[catName];
                    const badgeBg = rawColor
                      ? adaptChartColor(rawColor, theme.isDark)
                      : theme.surfaceAlt;
                    const badgeInk = theme.isDark
                      ? rawColor
                        ? theme.onPastel
                        : theme.textPrimary
                      : categoryInkMap[catName] || theme.textPrimary;
                    return (
                      <View
                        key={catName}
                        style={[styles.catBadge, { backgroundColor: badgeBg }]}
                      >
                        <Text style={[styles.catBadgeText, { color: badgeInk }]}>
                          {catName}
                        </Text>
                      </View>
                    );
                  })}
                  {item.subcategory ? (
                    <View style={styles.subBadge}>
                      <Text style={styles.subBadgeText}>{item.subcategory}</Text>
                    </View>
                  ) : null}
                  <View
                    style={[
                      styles.typeBadge,
                      item.isSplit
                        ? styles.typeBadgeSplit
                        : styles.typeBadgePersonal,
                    ]}
                  >
                    <Text
                      style={[
                        styles.typeBadgeText,
                        item.isSplit
                          ? styles.typeBadgeTextSplit
                          : styles.typeBadgeTextPersonal,
                      ]}
                    >
                      {typeLabel}
                    </Text>
                  </View>
                </View>

                <Text style={styles.expenseAmount}>
                  -{formatINR(item.amount)}
                </Text>
              </View>

              <View style={styles.expenseBottomRow}>
                {noteText ? (
                  <Text style={styles.expenseNote} numberOfLines={2}>
                    {noteText}
                  </Text>
                ) : (
                  <View />
                )}
                <Text style={styles.expenseTime}>{timeText}</Text>
              </View>
            </Pressable>
          );
        })
      )}
        </Animated.View>
      </View>

      <Modal
        visible={weekDropdownOpen}
        transparent
        animationType="none"
        statusBarTranslucent
        navigationBarTranslucent
        onShow={startDropdownAnimation}
        onRequestClose={() => setWeekDropdownOpen(false)}
      >
        <Pressable
          style={styles.dropdownBackdrop}
          onPress={() => setWeekDropdownOpen(false)}
          accessibilityLabel="Close week selector"
        >
          <Animated.View
            onStartShouldSetResponder={() => true}
            renderToHardwareTextureAndroid
            style={[
              styles.weekDropdownPanel,
              {
                top: dropdownPanelTop,
                left: dropdownPanelLeft,
                width: dropdownPanelWidth,
                maxHeight: dropdownPanelMaxHeight,
                opacity: dropdownAnim,
                transform: [
                  {
                    translateY: dropdownAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-8, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <Text style={styles.weekDropdownHeading}>Select Week</Text>
            <ScrollView
              showsVerticalScrollIndicator={false}
              style={styles.weekDropdownScroll}
            >
              {weekOptions.map((week) => {
                const isActive = week.offset === activeWeekOffset;
                return (
                  <Pressable
                    key={week.offset}
                    onPress={() => handleSelectWeek(week.offset)}
                    style={[
                      styles.weekDropdownItem,
                      isActive && styles.weekDropdownItemActive,
                    ]}
                  >
                    <View style={styles.weekDropdownItemLeft}>
                      <Text
                        style={[
                          styles.weekDropdownTitle,
                          isActive && styles.weekDropdownTitleActive,
                        ]}
                        numberOfLines={1}
                      >
                        {week.title}
                      </Text>
                      <Text style={styles.weekDropdownSub} numberOfLines={1}>
                        {week.subtitle}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.weekDropdownAmount,
                        week.total === 0 && styles.weekDropdownAmountZero,
                        isActive && styles.weekDropdownAmountActive,
                      ]}
                    >
                      {week.total > 0 ? formatCompactINR(week.total) : '₹0'}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Animated.View>
        </Pressable>
      </Modal>

      <SmoothBottomSheetModal
        visible={expenseModal.visible}
        onClose={() =>
          setExpenseModal((prev) => ({ ...prev, visible: false }))
        }
        sheetStyle={styles.modalCard}
      >
        {modalExpense ? (
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {getExpenseCategories(modalExpense).join(', ')}
                {modalExpense.subcategory
                  ? ` • ${modalExpense.subcategory}`
                  : ''}
              </Text>
              <CloseButton
                onPress={() =>
                  setExpenseModal((prev) => ({ ...prev, visible: false }))
                }
              />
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

            <View style={styles.modalActionsRow}>
              <Pressable
                onPress={() => {
                  const target = modalExpense;
                  setExpenseModal((prev) => ({ ...prev, visible: false }));
                  onEditExpense?.(target);
                }}
                style={styles.editBtn}
              >
                <Text style={styles.editBtnText}>Edit Expense</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  const id = modalExpense.id;
                  setExpenseModal((prev) => ({ ...prev, visible: false }));
                  setPendingDeleteId(id);
                }}
                style={styles.deleteBtn}
              >
                <Text style={styles.deleteBtnText}>Delete Expense</Text>
              </Pressable>
            </View>
          </ScrollView>
        ) : null}
      </SmoothBottomSheetModal>

      <ThemedConfirmModal
        visible={pendingDeleteId != null}
        title="Delete Expense?"
        message="Remove this saved expense from your device?"
        confirmLabel="Delete"
        destructive
        onCancel={() => setPendingDeleteId(null)}
        onConfirm={() => {
          const id = pendingDeleteId;
          setPendingDeleteId(null);
          if (id) {
            onDeleteExpense(id);
          }
        }}
      />
    </ScrollView>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    scrollContent: {
      paddingBottom: 24,
    },
    periodRow: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      marginBottom: 12,
      paddingHorizontal: 10,
    },
    periodTab: {
      alignItems: 'center',
      paddingVertical: 4,
      paddingHorizontal: 10,
    },
    periodLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    periodText: {
      fontSize: 14,
      fontWeight: '600',
      color: theme.textMuted,
    },
    periodTextActive: {
      color: theme.textPrimary,
      fontWeight: '800',
    },
    periodUnderline: {
      marginTop: 4,
      height: 2.5,
      width: '100%',
      borderRadius: 2,
      backgroundColor: theme.ink,
    },
    mintHeroCard: {
      backgroundColor: theme.heroBg,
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
      borderColor: theme.isDark
        ? 'rgba(255, 255, 255, 0.12)'
        : 'rgba(26, 27, 30, 0.16)',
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
      color: theme.heroTextMuted,
    },
    heroCountPill: {
      backgroundColor: theme.heroCountBg,
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: 999,
    },
    heroCount: {
      fontSize: 11,
      fontWeight: '700',
      color: theme.heroText,
    },
    heroAmount: {
      fontSize: 34,
      fontWeight: '800',
      letterSpacing: -1,
      color: theme.heroText,
      marginBottom: 14,
    },
    splitBarTrack: {
      height: 8,
      borderRadius: 999,
      backgroundColor: theme.heroBarTrack,
      flexDirection: 'row',
      overflow: 'hidden',
      marginBottom: 10,
    },
    splitBarPersonal: {
      backgroundColor: theme.heroText,
    },
    splitBarSplit: {
      backgroundColor: theme.butter,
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
      color: theme.heroText,
      fontWeight: '700',
    },
    chartCard: {
      backgroundColor: theme.surface,
      borderRadius: 22,
      padding: 16,
      borderWidth: 1,
      borderColor: theme.border,
      marginBottom: 12,
    },
    stickyTrendWrapper: {
      backgroundColor: theme.bg,
      paddingTop: 0,
      paddingBottom: 12,
    },
    stickyTrendCard: {
      marginBottom: 0,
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
      color: theme.textPrimary,
    },
    mediumHighlightPill: {
      backgroundColor: theme.butterSoft,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    mediumHighlightText: {
      fontSize: 11,
      fontWeight: '700',
      color: theme.butterInk,
    },
    emptyChartText: {
      fontSize: 13,
      color: theme.textMuted,
      textAlign: 'center',
      marginTop: 14,
    },
    categoryGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: 10,
      marginTop: 18,
    },
    catTile: {
      width: '48.5%',
      backgroundColor: theme.bg,
      borderRadius: 16,
      padding: 12,
      borderWidth: 1,
      borderColor: theme.border,
    },
    catTileDimmed: {
      opacity: 0.28,
    },
    catTileNameSelected: {
      fontWeight: '800',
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
      color: theme.onPastel,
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
      color: theme.textPrimary,
    },
    catTileAmount: {
      fontSize: 13,
      fontWeight: '800',
      color: theme.textPrimary,
      fontVariant: ['tabular-nums'],
    },
    barChartRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      height: 116,
      gap: 6,
    },
    trendHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      marginBottom: 10,
      gap: 8,
    },
    trendTitle: {
      fontSize: 16,
      fontWeight: '800',
      letterSpacing: -0.3,
      color: theme.textPrimary,
    },
    trendHeaderActions: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 6,
    },
    weekPickerPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: theme.bg,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    weekPickerPillActive: {
      borderColor: theme.chartHighlight,
      backgroundColor: theme.butterSoft,
    },
    weekPickerPillText: {
      fontSize: 11,
      fontWeight: '700',
      color: theme.ink,
    },
    dayFilterClearPill: {
      backgroundColor: theme.ink,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    dayFilterClearText: {
      fontSize: 11,
      fontWeight: '700',
      color: theme.onInk,
    },
    barCol: {
      flex: 1,
      alignItems: 'center',
      height: '100%',
    },
    barColDimmed: {
      opacity: 0.28,
    },
    barValue: {
      fontSize: 9,
      fontWeight: '700',
      color: theme.textSecondary,
      marginBottom: 4,
      height: 12,
    },
    barValueSelected: {
      color: theme.chartHighlight,
      fontWeight: '800',
    },
    barTrack: {
      flex: 1,
      width: '66%',
      justifyContent: 'flex-end',
      backgroundColor: theme.bg,
      borderRadius: 8,
      overflow: 'hidden',
    },
    barDay: {
      fontSize: 11,
      fontWeight: '700',
      color: theme.textSecondary,
      marginTop: 5,
    },
    barDaySelected: {
      color: theme.chartHighlight,
      fontWeight: '800',
    },
    transactionsHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 2,
      marginBottom: 10,
      gap: 8,
    },
    listHeading: {
      fontSize: 18,
      fontWeight: '800',
      letterSpacing: -0.3,
      color: theme.textPrimary,
    },
    emptyCard: {
      backgroundColor: theme.surface,
      borderRadius: 18,
      padding: 20,
      borderWidth: 1,
      borderColor: theme.border,
    },
    emptyText: {
      fontSize: 13,
      lineHeight: 19,
      color: theme.textSecondary,
      textAlign: 'center',
    },
    expenseCard: {
      backgroundColor: theme.surface,
      borderRadius: 18,
      padding: 14,
      borderWidth: 1,
      borderColor: theme.border,
      marginBottom: 10,
    },
    cardPressed: {
      transform: [{ scale: 0.98 }],
      opacity: 0.9,
    },
    expenseTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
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
      backgroundColor: theme.surfaceAlt,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 999,
    },
    subBadgeText: {
      fontSize: 11,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    typeBadge: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 999,
    },
    typeBadgePersonal: {
      backgroundColor: theme.mintSoft,
    },
    typeBadgeSplit: {
      backgroundColor: theme.butterSoft,
    },
    typeBadgeText: {
      fontSize: 10,
      fontWeight: '800',
    },
    typeBadgeTextPersonal: {
      color: theme.mintDeep,
    },
    typeBadgeTextSplit: {
      color: theme.butterInk,
    },
    expenseNote: {
      flex: 1,
      fontSize: 12,
      fontWeight: '600',
      color: theme.textSecondary,
      lineHeight: 17,
    },
    expenseAmount: {
      fontSize: 16,
      fontWeight: '800',
      color: theme.textPrimary,
      fontVariant: ['tabular-nums'],
    },
    expenseBottomRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 10,
    },
    expenseTime: {
      fontSize: 11,
      color: theme.textMuted,
      fontVariant: ['tabular-nums'],
    },
    modalCard: {
      backgroundColor: theme.bg,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      borderTopWidth: 1,
      borderColor: theme.border,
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
      color: theme.textPrimary,
      flex: 1,
    },
    modalAmount: {
      fontSize: 30,
      fontWeight: '800',
      letterSpacing: -0.7,
      color: theme.textPrimary,
      marginBottom: 4,
    },
    modalMeta: {
      fontSize: 12,
      color: theme.textSecondary,
      marginBottom: 14,
    },
    modalDetail: {
      fontSize: 14,
      color: theme.textPrimary,
      marginBottom: 8,
    },
    modalActionsRow: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 12,
    },
    editBtn: {
      flex: 1,
      backgroundColor: theme.ink,
      borderRadius: 14,
      paddingVertical: 13,
      alignItems: 'center',
    },
    editBtnText: {
      color: theme.onInk,
      fontSize: 14,
      fontWeight: '800',
    },
    deleteBtn: {
      flex: 1,
      backgroundColor: theme.dangerBg,
      borderWidth: 1,
      borderColor: theme.dangerBorder,
      borderRadius: 14,
      paddingVertical: 13,
      alignItems: 'center',
    },
    deleteBtnText: {
      color: theme.danger,
      fontSize: 14,
      fontWeight: '800',
    },
    dropdownBackdrop: {
      flex: 1,
    },
    weekDropdownPanel: {
      position: 'absolute',
      backgroundColor: theme.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      padding: 8,
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.14,
      shadowRadius: 14,
      elevation: 10,
    },
    weekDropdownHeading: {
      fontSize: 11,
      fontWeight: '800',
      color: theme.textMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      paddingHorizontal: 8,
      paddingTop: 4,
      paddingBottom: 6,
    },
    weekDropdownScroll: {
      flexGrow: 0,
    },
    weekDropdownItem: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 9,
      paddingHorizontal: 10,
      borderRadius: 11,
      gap: 10,
    },
    weekDropdownItemActive: {
      backgroundColor: theme.butterSoft,
    },
    weekDropdownItemLeft: {
      flex: 1,
    },
    weekDropdownTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    weekDropdownTitleActive: {
      color: theme.butterInk,
      fontWeight: '800',
    },
    weekDropdownSub: {
      fontSize: 11,
      color: theme.textSecondary,
      marginTop: 1,
    },
    weekDropdownAmount: {
      fontSize: 12,
      fontWeight: '800',
      color: theme.textPrimary,
      fontVariant: ['tabular-nums'],
    },
    weekDropdownAmountZero: {
      color: theme.textMuted,
      fontWeight: '600',
    },
    weekDropdownAmountActive: {
      color: theme.butterInk,
    },
  });
