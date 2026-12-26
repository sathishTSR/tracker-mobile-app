import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useThemedStyles } from '../constants/theme';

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
            overflow: 'hidden',
            transform: [{ rotate: `${clampedSweep}deg` }],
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
  const styles = useThemedStyles(createStyles);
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
    const activeSegs = segments.filter((seg) => (Number(seg.amount) || 0) > 0);

    for (let i = 0; i < activeSegs.length; i += 1) {
      const seg = activeSegs[i];
      const value = Number(seg.amount) || 0;
      const sweep = (value / total) * 360;
      const isLast = i === activeSegs.length - 1;
      const pad = !isLast && activeSegs.length > 1 ? 0.6 : 0;

      if (sweep > 180) {
        built.push({
          key: `${seg.name}-a`,
          startDeg: cursorDeg,
          sweepDeg: 180,
          color: seg.color,
        });
        built.push({
          key: `${seg.name}-b`,
          startDeg: cursorDeg + 179.4,
          sweepDeg: Math.min(180, sweep - 179.4 + pad),
          color: seg.color,
        });
      } else {
        built.push({
          key: seg.name,
          startDeg: cursorDeg,
          sweepDeg: Math.min(180, sweep + pad),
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
      renderToHardwareTextureAndroid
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

const createStyles = (theme) =>
  StyleSheet.create({
    wrapper: {
      alignItems: 'center',
      justifyContent: 'center',
      alignSelf: 'center',
    },
    ringBase: {
      backgroundColor: theme.surfaceAlt,
      overflow: 'hidden',
      position: 'relative',
    },
    centerHole: {
      position: 'absolute',
      backgroundColor: theme.surface,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 10,
    },
    centerAmount: {
      fontSize: 22,
      fontWeight: '800',
      letterSpacing: -0.6,
      color: theme.textPrimary,
    },
    centerLabel: {
      fontSize: 11,
      fontWeight: '600',
      color: theme.textSecondary,
      marginTop: 2,
    },
  });
