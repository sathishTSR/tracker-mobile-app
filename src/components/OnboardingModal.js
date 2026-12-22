import { useRef, useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { APP_NAME } from '../constants/appConfig';
import { PASTEL_THEME } from '../constants/theme';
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
];

export function OnboardingModal({
  visible,
  listenerEnabled,
  overlayEnabled,
  onComplete,
  onOpenListenerSettings,
  onOpenOverlaySettings,
  onOpenAppInfoSettings,
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const { width: windowWidth } = useWindowDimensions();
  const pageWidth = Math.max(1, windowWidth);
  const pagerRef = useRef(null);
  const targetStepRef = useRef(null);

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
    setStepIndex(0);
    pagerRef.current?.scrollTo({ x: 0, y: 0, animated: false });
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
            <View style={styles.imageCard}>
              <Image
                source={step.image}
                style={styles.illustration}
                resizeMode="cover"
              />
            </View>

            <Text style={styles.title}>{step.title}</Text>
            <Text style={styles.summary}>{step.summary}</Text>

            <View style={styles.tipBox}>
              <Text style={styles.tipLabel}>{step.tipLabel}</Text>
              <Text style={styles.tipText}>{step.tip}</Text>
            </View>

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

const topPadding =
  Platform.OS === 'android' ? (RNStatusBar.currentHeight || 24) + 12 : 56;

const styles = StyleSheet.create({
  sheet: {
    flex: 1,
    backgroundColor: PASTEL_THEME.bg,
    paddingHorizontal: 24,
    paddingTop: topPadding,
    paddingBottom: 24,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  stepPill: {
    backgroundColor: PASTEL_THEME.mintSoft,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  stepPillText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
    color: PASTEL_THEME.mintDeep,
  },
  skipBtn: {
    backgroundColor: PASTEL_THEME.surfaceAlt,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  skipText: {
    fontSize: 13,
    fontWeight: '700',
    color: PASTEL_THEME.textSecondary,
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
    backgroundColor: PASTEL_THEME.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
    overflow: 'hidden',
    marginBottom: 24,
  },
  illustration: {
    width: '100%',
    height: 248,
  },
  title: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '800',
    letterSpacing: -0.6,
    color: PASTEL_THEME.textPrimary,
    marginBottom: 10,
  },
  summary: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '400',
    color: PASTEL_THEME.textSecondary,
    marginBottom: 20,
  },
  tipBox: {
    backgroundColor: PASTEL_THEME.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
    marginBottom: 16,
  },
  tipLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: PASTEL_THEME.textMuted,
    marginBottom: 6,
  },
  tipText: {
    fontSize: 14,
    lineHeight: 21,
    color: PASTEL_THEME.textPrimary,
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
    backgroundColor: PASTEL_THEME.mintSoft,
    borderColor: PASTEL_THEME.mint,
  },
  permChipPending: {
    backgroundColor: PASTEL_THEME.dangerBg,
    borderColor: PASTEL_THEME.dangerBorder,
  },
  permChipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  permChipTextDone: {
    color: PASTEL_THEME.mintDeep,
  },
  permChipTextPending: {
    color: PASTEL_THEME.danger,
  },
  appInfoChip: {
    backgroundColor: PASTEL_THEME.butterSoft,
    borderWidth: 1,
    borderColor: PASTEL_THEME.butter,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  appInfoChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: PASTEL_THEME.butterInk,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: PASTEL_THEME.border,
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
    backgroundColor: PASTEL_THEME.borderStrong,
  },
  dotActive: {
    width: 22,
    backgroundColor: PASTEL_THEME.ink,
  },
  navBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    backgroundColor: PASTEL_THEME.surfaceAlt,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  backBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: PASTEL_THEME.textSecondary,
  },
  nextBtn: {
    backgroundColor: PASTEL_THEME.ink,
    borderRadius: 14,
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  nextBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: PASTEL_THEME.surface,
  },
  pressed: {
    opacity: 0.85,
  },
});
