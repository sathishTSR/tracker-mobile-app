import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { PASTEL_THEME } from '../constants/theme';

function RingSlice({ size, startDeg, sweepDeg, color }) {
  const half = size / 2;
  const clampedSweep = Math.max(0, Math.min(180, sweepDeg));

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: size,
        height: size,
        transform: [{ rotate: `${startDeg}deg` }],
      }}
    >
      <View
        style={{
          position: 'absolute',
          left: half,
          top: 0,
          width: half,
          height: size,
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            position: 'absolute',
            left: -half,
            top: 0,
            width: size,
            height: size,
            borderRadius: half,
            transform: [{ rotate: `${clampedSweep - 180}deg` }],
          }}
        >
          <View
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: half,
              height: size,
              backgroundColor: color,
            }}
          />
        </View>
      </View>
    </View>
  );
}

export function DonutChart({
  segments,
  centerValue,
  centerLabel,
  size = 186,
  thickness = 32,
}) {
  const [scaleAnim] = useState(() => new Animated.Value(0.9));
  const [fadeAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    scaleAnim.setValue(0.92);
    fadeAnim.setValue(0.35);
    Animated.parallel([
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 420,
        easing: Easing.bezier(0.22, 1, 0.36, 1),
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 340,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [segments, centerValue, scaleAnim, fadeAnim]);

  const slices = useMemo(() => {
    const total = segments.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
    if (total <= 0) {
      return [];
    }

    const built = [];
    let cursorDeg = 0;

    for (const seg of segments) {
      const value = Number(seg.amount) || 0;
      if (value <= 0) continue;
      const sweep = (value / total) * 360;
      if (sweep > 180) {
        built.push({
          key: `${seg.name}-a`,
          startDeg: cursorDeg,
          sweepDeg: 180,
          color: seg.color,
        });
        built.push({
          key: `${seg.name}-b`,
          startDeg: cursorDeg + 180,
          sweepDeg: sweep - 180,
          color: seg.color,
        });
      } else {
        built.push({
          key: seg.name,
          startDeg: cursorDeg,
          sweepDeg: sweep,
          color: seg.color,
        });
      }
      cursorDeg += sweep;
    }

    return built;
  }, [segments]);

  const innerSize = size - thickness * 2;

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {
          width: size,
          height: size,
          opacity: fadeAnim,
          transform: [{ scale: scaleAnim }],
        },
      ]}
    >
      <View
        style={[
          styles.ringBase,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
          },
        ]}
      >
        {slices.map((slice) => (
          <RingSlice
            key={slice.key}
            size={size}
            startDeg={slice.startDeg}
            sweepDeg={slice.sweepDeg}
            color={slice.color}
          />
        ))}
      </View>

      <View
        style={[
          styles.centerHole,
          {
            width: innerSize,
            height: innerSize,
            borderRadius: innerSize / 2,
          },
        ]}
      >
        <Text style={styles.centerAmount} numberOfLines={1} adjustsFontSizeToFit>
          {centerValue}
        </Text>
        {centerLabel ? (
          <Text style={styles.centerLabel}>{centerLabel}</Text>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  ringBase: {
    backgroundColor: PASTEL_THEME.surfaceAlt,
    overflow: 'hidden',
    position: 'relative',
  },
  centerHole: {
    position: 'absolute',
    backgroundColor: PASTEL_THEME.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  centerAmount: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.6,
    color: PASTEL_THEME.textPrimary,
  },
  centerLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: PASTEL_THEME.textSecondary,
    marginTop: 2,
  },
});
