import { Image, StyleSheet, View } from 'react-native';

const appsIcon = require('../../assets/apps-icon.png');

export function PlusIcon({ color = '#F6F4EC', size = 20 }) {
  const barThickness = 2.5;
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View
        style={{
          position: 'absolute',
          width: size * 0.72,
          height: barThickness,
          borderRadius: barThickness,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          width: barThickness,
          height: size * 0.72,
          borderRadius: barThickness,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

export function CloseIcon({ color = '#18191C', size = 16 }) {
  const barThickness = Math.max(1.8, size * 0.12);
  const barLength = size * 0.82;
  return (
    <View
      style={[
        styles.center,
        {
          width: size,
          height: size,
          transform: [{ rotate: '45deg' }],
        },
      ]}
    >
      <View
        style={{
          position: 'absolute',
          width: barLength,
          height: barThickness,
          borderRadius: barThickness,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          width: barThickness,
          height: barLength,
          borderRadius: barThickness,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

export function AppsGridIcon({ color = '#18191C', size = 22 }) {
  return (
    <Image
      source={appsIcon}
      style={{ width: size, height: size, tintColor: color }}
      resizeMode="contain"
    />
  );
}

export function SettingsIcon({ color = '#F6F4EC', size = 20 }) {
  const rowWidth = size;
  const knobSize = 5;
  const lineH = 2;

  return (
    <View
      style={{
        width: rowWidth,
        height: size,
        justifyContent: 'space-evenly',
      }}
    >
      {[0.25, 0.65, 0.35].map((pos, idx) => (
        <View key={idx} style={styles.sliderRow}>
          <View
            style={{
              height: lineH,
              width: rowWidth,
              borderRadius: lineH,
              backgroundColor: color,
              opacity: 0.7,
            }}
          />
          <View
            style={{
              position: 'absolute',
              left: (rowWidth - knobSize) * pos,
              width: knobSize,
              height: knobSize,
              borderRadius: knobSize / 2,
              backgroundColor: color,
            }}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  sliderRow: {
    justifyContent: 'center',
  },
});
