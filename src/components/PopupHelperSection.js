import { useRef, useState } from 'react';
import {
  Animated,
  Image,
  Modal,
  PixelRatio,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  getBubbleDuration,
  getBubblePosition,
  previewBubblePosition,
  resetBubblePosition,
  setBubbleDuration,
  setBubblePosition,
} from '../../modules/notification-listener';
import { useAppTheme, useThemedStyles } from '../constants/theme';
import { CheckIcon } from './Icons';

const APP_LOGO = require('../../assets/app-logo.png');

const DURATION_PRESETS = [3, 5, 8, 10, 15];

const PRESET_SPOTS = [
  { key: 'top-left', label: 'Top Left', isRightEdge: false, yRatio: 0 },
  { key: 'top-right', label: 'Top Right', isRightEdge: true, yRatio: 0 },
  { key: 'mid-left', label: 'Middle Left', isRightEdge: false, yRatio: 0.5 },
  { key: 'mid-right', label: 'Middle Right', isRightEdge: true, yRatio: 0.5 },
  { key: 'bottom-left', label: 'Bottom Left', isRightEdge: false, yRatio: 1 },
  { key: 'bottom-right', label: 'Bottom Right', isRightEdge: true, yRatio: 1 },
];

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function getVerticalRatio(y, bounds) {
  const span = Math.max(1, bounds.maxY - bounds.minY);
  return clamp((y - bounds.minY) / span, 0, 1);
}

function describePosition(pos, bounds) {
  const side = pos.isRightEdge ? 'Right' : 'Left';
  const ratio = getVerticalRatio(pos.y, bounds);
  if (ratio <= 0.16) return `Top ${side}`;
  if (ratio >= 0.84) return `Bottom ${side}`;
  if (ratio >= 0.38 && ratio <= 0.62) return `Middle ${side}`;
  return `${side} Edge • ${Math.round(ratio * 100)}%`;
}

export function PopupHelperSection({
  overlayEnabled,
  onOpenOverlaySettings,
  onOpenAppInfoSettings,
}) {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const scale = PixelRatio.get() || 1;

  const [spec, setSpec] = useState(() => getBubblePosition());
  const [durationSeconds, setDurationSeconds] = useState(() =>
    getBubbleDuration()
  );

  const [placerVisible, setPlacerVisible] = useState(false);
  const [draftPos, setDraftPos] = useState(() => ({
    x: spec.x,
    y: spec.y,
    isRightEdge: spec.isRightEdge,
  }));
  const [isDragging, setIsDragging] = useState(false);
  const [bubbleAnim] = useState(() => new Animated.ValueXY({ x: 0, y: 0 }));

  const dragStateRef = useRef({
    startPageX: 0,
    startPageY: 0,
    baseDpX: 0,
    baseDpY: 0,
    currentDpX: 0,
    currentDpY: 0,
  });

  const minXdp = spec.minX / scale;
  const maxXdp = Math.max(minXdp, spec.maxX / scale);
  const minYdp = spec.minY / scale;
  const maxYdp = Math.max(minYdp, spec.maxY / scale);
  const bubbleSizeDp = Math.max(46, Math.round(spec.bubbleSizePx / scale));
  const placerWidthDp = spec.screenWidthPx
    ? spec.screenWidthPx / scale
    : windowWidth;

  const openFullScreenPlacer = () => {
    const latest = getBubblePosition();
    const latestScale = PixelRatio.get() || 1;
    const initDpX = latest.x / latestScale;
    const initDpY = latest.y / latestScale;
    setSpec(latest);
    setDraftPos({
      x: latest.x,
      y: latest.y,
      isRightEdge: latest.isRightEdge,
    });
    setIsDragging(false);
    bubbleAnim.stopAnimation();
    bubbleAnim.setValue({ x: initDpX, y: initDpY });
    dragStateRef.current = {
      startPageX: 0,
      startPageY: 0,
      baseDpX: initDpX,
      baseDpY: initDpY,
      currentDpX: initDpX,
      currentDpY: initDpY,
    };
    setPlacerVisible(true);
  };

  const snapDraftTo = (targetDpX, targetDpY, snapRight, animated = true) => {
    const clampedX = snapRight ? maxXdp : minXdp;
    const clampedY = clamp(targetDpY, minYdp, maxYdp);
    dragStateRef.current.currentDpX = clampedX;
    dragStateRef.current.currentDpY = clampedY;
    setDraftPos({
      x: Math.round(clampedX * scale),
      y: Math.round(clampedY * scale),
      isRightEdge: snapRight,
    });
    if (animated) {
      Animated.spring(bubbleAnim, {
        toValue: { x: clampedX, y: clampedY },
        useNativeDriver: false,
        speed: 24,
        bounciness: 5,
      }).start();
    } else {
      bubbleAnim.setValue({ x: clampedX, y: clampedY });
    }
  };

  const savePositionPx = (xPx, yPx, isRightEdge) => {
    const updated = setBubblePosition(xPx, yPx, isRightEdge);
    if (updated) {
      setSpec(updated);
      return true;
    }
    setSpec((prev) => ({
      ...prev,
      x: clamp(Math.round(xPx), prev.minX, prev.maxX),
      y: clamp(Math.round(yPx), prev.minY, prev.maxY),
      isRightEdge: Boolean(isRightEdge),
      hasSaved: true,
    }));
    return false;
  };

  const handleApplyPreset = (preset) => {
    const targetX = preset.isRightEdge ? spec.maxX : spec.minX;
    const targetY = Math.round(
      spec.minY + (spec.maxY - spec.minY) * preset.yRatio
    );
    savePositionPx(targetX, targetY, preset.isRightEdge);
  };

  const handleResetDefault = () => {
    const resetInfo = resetBubblePosition();
    setSpec(resetInfo);
  };

  const handlePreviewLive = () => {
    if (!overlayEnabled) {
      return;
    }
    previewBubblePosition();
  };

  const handleChangeDuration = (nextSeconds) => {
    const saved = setBubbleDuration(nextSeconds);
    setDurationSeconds(saved);
  };

  const handleConfirmPlacer = () => {
    savePositionPx(draftPos.x, draftPos.y, draftPos.isRightEdge);
    setPlacerVisible(false);
  };

  const previewPhoneHeight = 176;
  const previewPhoneWidth = Math.round(
    previewPhoneHeight * (windowWidth / Math.max(1, windowHeight))
  );
  const previewDotSize = 20;
  const previewYRatio = getVerticalRatio(spec.y, spec);
  const previewDotTop = Math.round(
    20 + previewYRatio * (previewPhoneHeight - 36 - previewDotSize)
  );
  const previewDotLeft = spec.isRightEdge
    ? previewPhoneWidth - previewDotSize - 8
    : 8;

  const currentLabel = describePosition(spec, spec);

  return (
    <>
      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {!overlayEnabled ? (
          <View style={styles.permCard}>
            <Text style={styles.permTitle}>Floating Popup is Off</Text>
            <Text style={styles.permBody}>
              Allow Display over other apps so the payment bubble appears when an alert arrives.
            </Text>
            <View style={styles.permActions}>
              <Pressable
                onPress={onOpenOverlaySettings}
                style={({ pressed }) => [
                  styles.permPrimaryBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.permPrimaryText}>Allow Floating Popup</Text>
              </Pressable>
              <Pressable
                onPress={onOpenAppInfoSettings}
                style={({ pressed }) => [
                  styles.permSecondaryBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.permSecondaryText}>
                  Restricted? App Info
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <View style={styles.summaryCard}>
          <View style={styles.phoneFrameWrap}>
            <View
              style={[
                styles.phoneFrame,
                { width: previewPhoneWidth, height: previewPhoneHeight },
              ]}
            >
              <View style={styles.phoneNotch} />
              <View style={styles.phoneMockLineShort} />
              <View style={styles.phoneMockLineLong} />
              <View style={styles.phoneMockBox} />
              <View
                style={[
                  styles.phoneBubbleDot,
                  {
                    width: previewDotSize,
                    height: previewDotSize,
                    borderRadius: previewDotSize / 2,
                    top: previewDotTop,
                    left: previewDotLeft,
                  },
                ]}
              >
                <Image
                  source={APP_LOGO}
                  style={styles.phoneBubbleLogo}
                  resizeMode="cover"
                />
              </View>
            </View>
          </View>

          <View style={styles.summaryMetaCol}>
            <Text style={styles.summaryEyebrow}>CURRENT LOCATION</Text>
            <Text style={styles.summaryTitle}>{currentLabel}</Text>
            <Text style={styles.summaryHint}>
              When a payment alert arrives, the bubble slides in from this spot.
            </Text>

            <Pressable
              onPress={openFullScreenPlacer}
              style={({ pressed }) => [
                styles.primaryBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.primaryBtnText}>Drag on Screen</Text>
            </Pressable>

            {overlayEnabled ? (
              <Pressable
                onPress={handlePreviewLive}
                style={({ pressed }) => [
                  styles.secondaryBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.secondaryBtnText}>Test Live Popup</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        <View style={styles.presetsCard}>
          <View style={styles.presetsHeaderRow}>
            <Text style={styles.presetsHeading}>Quick Snap Positions</Text>
            {spec.hasSaved ? (
              <Pressable
                onPress={handleResetDefault}
                hitSlop={6}
                style={({ pressed }) => [pressed && styles.pressed]}
              >
                <Text style={styles.resetLink}>Reset Default</Text>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.presetsGrid}>
            {PRESET_SPOTS.map((preset) => {
              const targetY = Math.round(
                spec.minY + (spec.maxY - spec.minY) * preset.yRatio
              );
              const isSelected =
                spec.isRightEdge === preset.isRightEdge &&
                Math.abs(spec.y - targetY) <= Math.round(24 * scale);

              return (
                <Pressable
                  key={preset.key}
                  onPress={() => handleApplyPreset(preset)}
                  style={({ pressed }) => [
                    styles.presetChip,
                    isSelected && styles.presetChipActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.presetChipText,
                      isSelected && styles.presetChipTextActive,
                    ]}
                    numberOfLines={1}
                  >
                    {preset.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.presetsCard}>
          <View style={styles.durationHeaderRow}>
            <View style={styles.durationMeta}>
              <Text style={styles.presetsHeading}>Popup Stay Time</Text>
              <Text style={styles.durationHint}>
                Auto-hides if untouched (1s to 15s max).
              </Text>
            </View>
            <View style={styles.durationStepper}>
              <Pressable
                onPress={() => handleChangeDuration(durationSeconds - 1)}
                disabled={durationSeconds <= 1}
                style={({ pressed }) => [
                  styles.stepBtn,
                  durationSeconds <= 1 && styles.stepBtnDisabled,
                  pressed && styles.pressed,
                ]}
                accessibilityLabel="Decrease stay time"
              >
                <Text style={styles.stepBtnText}>-</Text>
              </Pressable>
              <View style={styles.durationValuePill}>
                <Text style={styles.durationValueText}>{durationSeconds}s</Text>
              </View>
              <Pressable
                onPress={() => handleChangeDuration(durationSeconds + 1)}
                disabled={durationSeconds >= 15}
                style={({ pressed }) => [
                  styles.stepBtn,
                  durationSeconds >= 15 && styles.stepBtnDisabled,
                  pressed && styles.pressed,
                ]}
                accessibilityLabel="Increase stay time"
              >
                <Text style={styles.stepBtnText}>+</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.durationPresetsRow}>
            {DURATION_PRESETS.map((secs) => {
              const active = durationSeconds === secs;
              return (
                <Pressable
                  key={secs}
                  onPress={() => handleChangeDuration(secs)}
                  style={({ pressed }) => [
                    styles.durationChip,
                    active && styles.durationChipActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.durationChipText,
                      active && styles.durationChipTextActive,
                    ]}
                  >
                    {secs}s
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>

      <Modal
        visible={placerVisible}
        animationType="fade"
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setPlacerVisible(false)}
      >
        <View style={styles.placerScreen}>
          <Pressable
            onPress={(event) => {
              const pageX = event.nativeEvent.pageX;
              const pageY = event.nativeEvent.pageY;
              const snapRight = pageX >= placerWidthDp / 2;
              snapDraftTo(
                snapRight ? maxXdp : minXdp,
                pageY - bubbleSizeDp / 2,
                snapRight,
                true
              );
            }}
            style={styles.placerBackdrop}
          />

          <View
            pointerEvents={isDragging ? 'none' : 'box-none'}
            style={[
              styles.placerCenterWrap,
              { paddingHorizontal: Math.max(84, bubbleSizeDp + 34) },
              isDragging && styles.placerCenterFaded,
            ]}
          >
            <View style={styles.placerCard}>
              <Text style={styles.placerEyebrow}>POPUP PLACEMENT</Text>
              <Text style={styles.placerHint}>
                Drag the bubble to set where alerts arrive.
              </Text>

              <Pressable
                onPress={handleConfirmPlacer}
                style={({ pressed }) => [
                  styles.placerConfirmBtn,
                  pressed && styles.pressed,
                ]}
              >
                <CheckIcon color={theme.onInk} size={15} />
                <Text style={styles.placerConfirmText}>Confirm Location</Text>
              </Pressable>

              <Pressable
                onPress={() => setPlacerVisible(false)}
                hitSlop={6}
                style={({ pressed }) => [
                  styles.placerCancelBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.placerCancelText}>Cancel</Text>
              </Pressable>
            </View>
          </View>

          <Animated.View
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderGrant={(event) => {
              bubbleAnim.stopAnimation();
              dragStateRef.current = {
                startPageX: event.nativeEvent.pageX,
                startPageY: event.nativeEvent.pageY,
                baseDpX: dragStateRef.current.currentDpX,
                baseDpY: dragStateRef.current.currentDpY,
                currentDpX: dragStateRef.current.currentDpX,
                currentDpY: dragStateRef.current.currentDpY,
              };
              setIsDragging(true);
            }}
            onResponderMove={(event) => {
              const drag = dragStateRef.current;
              const dx = event.nativeEvent.pageX - drag.startPageX;
              const dy = event.nativeEvent.pageY - drag.startPageY;
              const nextX = clamp(drag.baseDpX + dx, minXdp, maxXdp);
              const nextY = clamp(drag.baseDpY + dy, minYdp, maxYdp);
              drag.currentDpX = nextX;
              drag.currentDpY = nextY;
              bubbleAnim.setValue({ x: nextX, y: nextY });
            }}
            onResponderRelease={() => {
              setIsDragging(false);
              const drag = dragStateRef.current;
              const snapRight =
                drag.currentDpX + bubbleSizeDp / 2 >= placerWidthDp / 2;
              snapDraftTo(
                snapRight ? maxXdp : minXdp,
                drag.currentDpY,
                snapRight,
                true
              );
            }}
            onResponderTerminate={() => {
              setIsDragging(false);
              const drag = dragStateRef.current;
              const snapRight =
                drag.currentDpX + bubbleSizeDp / 2 >= placerWidthDp / 2;
              snapDraftTo(
                snapRight ? maxXdp : minXdp,
                drag.currentDpY,
                snapRight,
                true
              );
            }}
            style={[
              styles.draggableBubble,
              {
                width: bubbleSizeDp,
                height: bubbleSizeDp,
                borderRadius: bubbleSizeDp / 2,
                transform: [
                  { translateX: bubbleAnim.x },
                  { translateY: bubbleAnim.y },
                ],
              },
            ]}
          >
            <Image
              source={APP_LOGO}
              style={styles.draggableBubbleImg}
              resizeMode="cover"
            />
          </Animated.View>
        </View>
      </Modal>
    </>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    scrollContent: {
      paddingBottom: 24,
      gap: 14,
    },
    permCard: {
      backgroundColor: theme.dangerBg,
      borderWidth: 1,
      borderColor: theme.dangerBorder,
      borderRadius: 16,
      padding: 14,
    },
    permTitle: {
      fontSize: 14,
      fontWeight: '800',
      color: theme.danger,
      marginBottom: 4,
    },
    permBody: {
      fontSize: 12,
      lineHeight: 18,
      color: theme.textSecondary,
      marginBottom: 10,
    },
    permActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    permPrimaryBtn: {
      backgroundColor: theme.danger,
      borderRadius: 999,
      paddingHorizontal: 14,
      paddingVertical: 8,
    },
    permPrimaryText: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.onInk,
    },
    permSecondaryBtn: {
      backgroundColor: theme.butterSoft,
      borderWidth: 1,
      borderColor: theme.butter,
      borderRadius: 999,
      paddingHorizontal: 14,
      paddingVertical: 8,
    },
    permSecondaryText: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.butterInk,
    },
    summaryCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 14,
      gap: 14,
    },
    phoneFrameWrap: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    phoneFrame: {
      backgroundColor: theme.bg,
      borderRadius: 18,
      borderWidth: 2,
      borderColor: theme.borderStrong,
      padding: 10,
      position: 'relative',
      overflow: 'hidden',
    },
    phoneNotch: {
      alignSelf: 'center',
      width: 24,
      height: 4,
      borderRadius: 2,
      backgroundColor: theme.borderStrong,
      marginBottom: 14,
    },
    phoneMockLineShort: {
      width: '48%',
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.surfaceAlt,
      marginBottom: 8,
    },
    phoneMockLineLong: {
      width: '78%',
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.surfaceAlt,
      marginBottom: 14,
    },
    phoneMockBox: {
      flex: 1,
      borderRadius: 10,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
    },
    phoneBubbleDot: {
      position: 'absolute',
      backgroundColor: theme.surface,
      borderWidth: 1.5,
      borderColor: theme.ink,
      padding: 1.5,
      elevation: 4,
      shadowColor: '#000',
      shadowOpacity: 0.16,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 2 },
    },
    phoneBubbleLogo: {
      width: '100%',
      height: '100%',
      borderRadius: 999,
    },
    summaryMetaCol: {
      flex: 1,
    },
    summaryEyebrow: {
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.7,
      color: theme.textMuted,
      marginBottom: 2,
    },
    summaryTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: theme.textPrimary,
      marginBottom: 4,
    },
    summaryHint: {
      fontSize: 12,
      lineHeight: 17,
      color: theme.textSecondary,
      marginBottom: 12,
    },
    primaryBtn: {
      backgroundColor: theme.ink,
      borderRadius: 12,
      paddingVertical: 11,
      paddingHorizontal: 14,
      alignItems: 'center',
      marginBottom: 8,
    },
    primaryBtnText: {
      fontSize: 13,
      fontWeight: '800',
      color: theme.onInk,
    },
    secondaryBtn: {
      backgroundColor: theme.surfaceAlt,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.border,
      paddingVertical: 10,
      paddingHorizontal: 14,
      alignItems: 'center',
    },
    secondaryBtnText: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    presetsCard: {
      backgroundColor: theme.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 14,
    },
    presetsHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 10,
    },
    presetsHeading: {
      fontSize: 14,
      fontWeight: '800',
      color: theme.textPrimary,
    },
    resetLink: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.textSecondary,
    },
    presetsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    presetChip: {
      width: '48.5%',
      backgroundColor: theme.bg,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.border,
      paddingVertical: 11,
      paddingHorizontal: 12,
      alignItems: 'center',
    },
    presetChipActive: {
      backgroundColor: theme.ink,
      borderColor: theme.ink,
    },
    presetChipText: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    presetChipTextActive: {
      color: theme.onInk,
    },
    durationHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 10,
      marginBottom: 12,
    },
    durationMeta: {
      flex: 1,
    },
    durationHint: {
      fontSize: 12,
      color: theme.textSecondary,
      marginTop: 2,
    },
    durationStepper: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    stepBtn: {
      width: 30,
      height: 30,
      borderRadius: 10,
      backgroundColor: theme.bg,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepBtnDisabled: {
      opacity: 0.4,
    },
    stepBtnText: {
      fontSize: 16,
      fontWeight: '800',
      color: theme.textPrimary,
      lineHeight: 18,
    },
    durationValuePill: {
      minWidth: 44,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 10,
      backgroundColor: theme.butterSoft,
      alignItems: 'center',
    },
    durationValueText: {
      fontSize: 13,
      fontWeight: '800',
      color: theme.butterInk,
      fontVariant: ['tabular-nums'],
    },
    durationPresetsRow: {
      flexDirection: 'row',
      gap: 8,
    },
    durationChip: {
      flex: 1,
      paddingVertical: 9,
      borderRadius: 12,
      backgroundColor: theme.bg,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
    },
    durationChipActive: {
      backgroundColor: theme.ink,
      borderColor: theme.ink,
    },
    durationChipText: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    durationChipTextActive: {
      color: theme.onInk,
    },
    placerScreen: {
      flex: 1,
      width: '100%',
      height: '100%',
      backgroundColor: theme.bg,
      justifyContent: 'center',
      alignItems: 'center',
    },
    placerBackdrop: {
      ...StyleSheet.absoluteFillObject,
    },
    placerCenterWrap: {
      width: '100%',
      justifyContent: 'center',
      alignItems: 'center',
    },
    placerCenterFaded: {
      opacity: 0.28,
    },
    placerCard: {
      width: '100%',
      backgroundColor: theme.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 16,
      alignItems: 'center',
      elevation: 6,
      shadowColor: '#000',
      shadowOpacity: 0.08,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
    },
    placerEyebrow: {
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.8,
      color: theme.textMuted,
      marginBottom: 6,
    },
    placerHint: {
      fontSize: 12,
      lineHeight: 17,
      color: theme.textSecondary,
      textAlign: 'center',
      marginBottom: 14,
    },
    placerConfirmBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      width: '100%',
      backgroundColor: theme.ink,
      borderRadius: 12,
      paddingVertical: 11,
      paddingHorizontal: 14,
      marginBottom: 8,
    },
    placerConfirmText: {
      fontSize: 13,
      fontWeight: '800',
      color: theme.onInk,
    },
    placerCancelBtn: {
      paddingVertical: 6,
      paddingHorizontal: 12,
    },
    placerCancelText: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.textMuted,
    },
    draggableBubble: {
      position: 'absolute',
      top: 0,
      left: 0,
      backgroundColor: theme.surface,
      borderWidth: 2,
      borderColor: theme.border,
      padding: 2,
      elevation: 10,
      shadowColor: '#000',
      shadowOpacity: 0.2,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
    },
    draggableBubbleImg: {
      width: '100%',
      height: '100%',
      borderRadius: 999,
    },
    pressed: {
      opacity: 0.8,
    },
  });
