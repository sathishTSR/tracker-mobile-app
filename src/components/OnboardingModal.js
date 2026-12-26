import { useEffect, useRef, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { APP_NAME } from '../constants/appConfig';
import {
  FULL_SCREEN_BOTTOM_PADDING,
  FULL_SCREEN_TOP_PADDING,
  useThemedStyles,
} from '../constants/theme';
import { SmoothBottomSheetModal } from './SmoothBottomSheetModal';

const ONBOARDING_STEPS = [
  {
    key: 'permissions',
    title: 'Allow Permissions',
    image: require('../../assets/onboarding-permissions.jpg'),
    summary:
      `${APP_NAME} reads payment notifications offline on your phone so you can save spends in seconds — nothing leaves your device.`,
    tipLabel: 'FIRST TIME SETUP',
    tip: 'If blocked on APK installs, tap Open App Info → ⋮ → Allow restricted settings, then turn on both below.',
  },
  {
    key: 'apps-rules',
    title: 'Choose Apps & Rules',
    image: require('../../assets/onboarding-rules.jpg'),
    summary:
      `Turn on your bank, SMS, or UPI apps, then add payment words (like "debited" or "paid") so ${APP_NAME} knows which alerts to pick up.`,
    tipLabel: 'HOW TO ADD',
    tip: 'Tap the bottom-left Apps icon to enable apps, then go to Settings → Rules → + Add Rule (or tap any alert in Last 10 Notifications).',
  },
  {
    key: 'overlay-add',
    title: 'Add From Popup or +',
    image: require('../../assets/onboarding-overlay.jpg'),
    summary:
      'When a payment alert arrives, a floating button appears on your screen. Tap it to save the amount with a category, note, or split.',
    tipLabel: 'ADD MANUALLY',
    tip: 'Paid in cash or missed an alert? Tap + at the bottom of the Home screen to add it yourself.',
  },
  {
    key: 'dashboard-backup',
    title: 'Check Trends & Backup',
    image: require('../../assets/onboarding-dashboard.jpg'),
    summary:
      'Tap any bar in your 7-Day Trend to see spends for just that day, or open the week selector to look at past weeks.',
    tipLabel: 'SAVE OR MOVE DATA',
    tip: 'Open Settings → Backup anytime to save a copy of your expenses, splits, and rules.',
  },
  {
    key: 'try-demo',
    title: 'Try a Sample Expense',
    summary:
      'See how it works right now. Trigger a sample payment alert and try saving or ignoring it on the Home screen.',
    tipLabel: 'YOUR CHOICE',
    tip: 'Tap Save Expense to test your dashboard, or tap Ignore to skip straight to a clean Home screen.',
  },
];

export function OnboardingModal({
  visible,
  listenerEnabled,
  overlayEnabled,
  onComplete,
  onTriggerDemo,
  onOpenListenerSettings,
  onOpenOverlaySettings,
  onOpenAppInfoSettings,
}) {
  const styles = useThemedStyles(createStyles);
  const [stepIndex, setStepIndex] = useState(0);
  const [prevVisible, setPrevVisible] = useState(visible);
  const { width: windowWidth } = useWindowDimensions();
  const pageWidth = Math.max(1, windowWidth);
  const pagerRef = useRef(null);
  const targetStepRef = useRef(null);

  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      setStepIndex(0);
    }
  }

  useEffect(() => {
    if (visible) {
      targetStepRef.current = null;
      pagerRef.current?.scrollTo({ x: 0, y: 0, animated: false });
    }
  }, [visible]);

  const goToStep = (nextIndex, animated = true) => {
    const clamped = Math.max(0, Math.min(ONBOARDING_STEPS.length - 1, nextIndex));
    targetStepRef.current = animated ? clamped : null;
    setStepIndex(clamped);
    pagerRef.current?.scrollTo({
      x: clamped * pageWidth,
      y: 0,
      animated,
    });
  };

  const handlePagerScroll = (event) => {
    const offsetX = event.nativeEvent.contentOffset?.x ?? 0;
    const rounded = Math.max(
      0,
      Math.min(ONBOARDING_STEPS.length - 1, Math.round(offsetX / pageWidth))
    );
    if (targetStepRef.current !== null) {
      if (rounded === targetStepRef.current) {
        targetStepRef.current = null;
      }
      return;
    }
    if (rounded !== stepIndex) {
      setStepIndex(rounded);
    }
  };

  const handlePagerMomentumEnd = (event) => {
    const offsetX = event.nativeEvent.contentOffset?.x ?? 0;
    const settled = Math.max(
      0,
      Math.min(ONBOARDING_STEPS.length - 1, Math.round(offsetX / pageWidth))
    );
    targetStepRef.current = null;
    if (settled !== stepIndex) {
      setStepIndex(settled);
    }
  };

  const handleFinish = () => {
    targetStepRef.current = null;
    onComplete?.();
  };

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === ONBOARDING_STEPS.length - 1;

  return (
    <SmoothBottomSheetModal
      visible={visible}
      onClose={handleFinish}
      fullScreen
      sheetStyle={styles.sheet}
    >
      <View style={styles.topRow}>
        <View style={styles.stepPill}>
          <Text style={styles.stepPillText}>
            Step {stepIndex + 1} of {ONBOARDING_STEPS.length}
          </Text>
        </View>
        <Pressable
          onPress={handleFinish}
          hitSlop={8}
          style={({ pressed }) => [styles.skipBtn, pressed && styles.pressed]}
        >
          <Text style={styles.skipText}>Skip</Text>
        </Pressable>
      </View>

      <ScrollView
        ref={pagerRef}
        horizontal
        pagingEnabled
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScrollBeginDrag={() => {
          targetStepRef.current = null;
        }}
        onScroll={handlePagerScroll}
        onMomentumScrollEnd={handlePagerMomentumEnd}
        style={styles.pager}
      >
        {ONBOARDING_STEPS.map((step) => (
          <ScrollView
            key={step.key}
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
            style={{ width: pageWidth }}
            contentContainerStyle={styles.scrollBody}
          >
            {step.image ? (
              <View style={styles.imageCard}>
                <Image
                  source={step.image}
                  style={styles.illustration}
                  resizeMode="cover"
                />
              </View>
            ) : (
              <View style={styles.demoPreviewCard}>
                <View style={styles.demoNotifHeader}>
                  <View style={styles.demoAppBadge}>
                    <Text style={styles.demoAppBadgeText}>Messages</Text>
                  </View>
                  <Text style={styles.demoTimestamp}>Sample Alert • Now</Text>
                </View>
                <Text style={styles.demoSender}>
                  Impressing Someone Who Doesn&apos;t Care
                </Text>
                <Text style={styles.demoAmount}>Rs. 1,500</Text>
                <Text style={styles.demoMessage}>Debited for Shopping</Text>
              </View>
            )}

            <Text style={styles.title}>{step.title}</Text>
            <Text style={styles.summary}>{step.summary}</Text>

            <View style={styles.tipBox}>
              <Text style={styles.tipLabel}>{step.tipLabel}</Text>
              <Text style={styles.tipText}>{step.tip}</Text>
            </View>

            {step.key === 'try-demo' ? (
              <Pressable
                onPress={onTriggerDemo}
                style={({ pressed }) => [
                  styles.demoTriggerBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.demoTriggerBtnText}>
                  Try Sample Expense
                </Text>
              </Pressable>
            ) : null}

            {step.key === 'permissions' ? (
              <View style={styles.quickActionsWrap}>
                <Pressable
                  onPress={onOpenListenerSettings}
                  style={({ pressed }) => [
                    styles.permChip,
                    listenerEnabled
                      ? styles.permChipDone
                      : styles.permChipPending,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.permChipText,
                      listenerEnabled
                        ? styles.permChipTextDone
                        : styles.permChipTextPending,
                    ]}
                  >
                    {listenerEnabled
                      ? 'Notification Access ✓'
                      : 'Allow Notification Access'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={onOpenOverlaySettings}
                  style={({ pressed }) => [
                    styles.permChip,
                    overlayEnabled ? styles.permChipDone : styles.permChipPending,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.permChipText,
                      overlayEnabled
                        ? styles.permChipTextDone
                        : styles.permChipTextPending,
                    ]}
                  >
                    {overlayEnabled ? 'Floating Popup ✓' : 'Allow Floating Popup'}
                  </Text>
                </Pressable>

                {!listenerEnabled || !overlayEnabled ? (
                  <Pressable
                    onPress={onOpenAppInfoSettings}
                    style={({ pressed }) => [
                      styles.appInfoChip,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.appInfoChipText}>
                      Restricted? Open App Info
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </ScrollView>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.dotsRow}>
          {ONBOARDING_STEPS.map((item, idx) => {
            const active = idx === stepIndex;
            return (
              <Pressable
                key={item.key}
                onPress={() => goToStep(idx)}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`Go to step ${idx + 1}`}
              >
                <View style={[styles.dot, active && styles.dotActive]} />
              </Pressable>
            );
          })}
        </View>

        <View style={styles.navBtns}>
          {!isFirst ? (
            <Pressable
              onPress={() => goToStep(stepIndex - 1)}
              style={({ pressed }) => [
                styles.backBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.backBtnText}>Back</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => {
              if (isLast) {
                handleFinish();
              } else {
                goToStep(stepIndex + 1);
              }
            }}
            style={({ pressed }) => [
              styles.nextBtn,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.nextBtnText}>
              {isLast ? 'Get Started' : 'Next'}
            </Text>
          </Pressable>
        </View>
      </View>
    </SmoothBottomSheetModal>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    sheet: {
      flex: 1,
      backgroundColor: theme.bg,
      paddingHorizontal: 24,
      paddingTop: FULL_SCREEN_TOP_PADDING,
      paddingBottom: FULL_SCREEN_BOTTOM_PADDING,
    },
    topRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 18,
    },
    stepPill: {
      backgroundColor: theme.mintSoft,
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: 999,
    },
    stepPillText: {
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.2,
      color: theme.mintDeep,
    },
    skipBtn: {
      backgroundColor: theme.surfaceAlt,
      borderRadius: 999,
      paddingHorizontal: 14,
      paddingVertical: 6,
    },
    skipText: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.textSecondary,
    },
    pager: {
      flex: 1,
      marginHorizontal: -24,
    },
    scrollBody: {
      paddingHorizontal: 24,
      paddingBottom: 20,
    },
    imageCard: {
      backgroundColor: theme.surface,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: theme.border,
      overflow: 'hidden',
      marginBottom: 24,
    },
    illustration: {
      width: '100%',
      height: 248,
    },
    demoPreviewCard: {
      backgroundColor: theme.surface,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 20,
      marginBottom: 24,
    },
    demoNotifHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    demoAppBadge: {
      backgroundColor: theme.butterSoft,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    demoAppBadgeText: {
      fontSize: 12,
      fontWeight: '800',
      color: theme.butterInk,
    },
    demoTimestamp: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.textMuted,
    },
    demoSender: {
      fontSize: 15,
      fontWeight: '700',
      color: theme.textPrimary,
      marginBottom: 6,
    },
    demoAmount: {
      fontSize: 22,
      fontWeight: '800',
      color: theme.mintDeep,
      marginBottom: 2,
    },
    demoMessage: {
      fontSize: 15,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    demoTriggerBtn: {
      backgroundColor: theme.mintDeep,
      borderRadius: 16,
      paddingVertical: 15,
      alignItems: 'center',
      marginTop: 4,
    },
    demoTriggerBtnText: {
      fontSize: 16,
      fontWeight: '800',
      color: theme.onMintDeep,
    },
    title: {
      fontSize: 26,
      lineHeight: 32,
      fontWeight: '800',
      letterSpacing: -0.6,
      color: theme.textPrimary,
      marginBottom: 10,
    },
    summary: {
      fontSize: 16,
      lineHeight: 24,
      fontWeight: '400',
      color: theme.textSecondary,
      marginBottom: 20,
    },
    tipBox: {
      backgroundColor: theme.surface,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: theme.border,
      marginBottom: 16,
    },
    tipLabel: {
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.8,
      color: theme.textMuted,
      marginBottom: 6,
    },
    tipText: {
      fontSize: 14,
      lineHeight: 21,
      color: theme.textPrimary,
      fontWeight: '600',
    },
    quickActionsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
      marginTop: 2,
    },
    permChip: {
      borderRadius: 999,
      borderWidth: 1,
      paddingHorizontal: 14,
      paddingVertical: 9,
    },
    permChipDone: {
      backgroundColor: theme.mintSoft,
      borderColor: theme.mint,
    },
    permChipPending: {
      backgroundColor: theme.dangerBg,
      borderColor: theme.dangerBorder,
    },
    permChipText: {
      fontSize: 13,
      fontWeight: '700',
    },
    permChipTextDone: {
      color: theme.mintDeep,
    },
    permChipTextPending: {
      color: theme.danger,
    },
    appInfoChip: {
      backgroundColor: theme.butterSoft,
      borderWidth: 1,
      borderColor: theme.butter,
      borderRadius: 999,
      paddingHorizontal: 14,
      paddingVertical: 9,
    },
    appInfoChipText: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.butterInk,
    },
    footer: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingTop: 14,
      borderTopWidth: 1,
      borderTopColor: theme.border,
    },
    dotsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.borderStrong,
    },
    dotActive: {
      width: 22,
      backgroundColor: theme.ink,
    },
    navBtns: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    backBtn: {
      backgroundColor: theme.surfaceAlt,
      borderRadius: 14,
      paddingHorizontal: 18,
      paddingVertical: 12,
    },
    backBtnText: {
      fontSize: 15,
      fontWeight: '700',
      color: theme.textSecondary,
    },
    nextBtn: {
      backgroundColor: theme.ink,
      borderRadius: 14,
      paddingHorizontal: 22,
      paddingVertical: 12,
    },
    nextBtnText: {
      fontSize: 15,
      fontWeight: '800',
      color: theme.onInk,
    },
    pressed: {
      opacity: 0.85,
    },
  });
