import { Image, StyleSheet, View } from 'react-native';

const appsIcon = require('../../assets/apps-icon.png');
const checkIcon = require('../../assets/check-icon.png');
const editIcon = require('../../assets/edit-icon.png');
const trashIcon = require('../../assets/trash-icon.png');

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

export function ChevronIcon({
  color = '#5F615C',
  size = 16,
  direction = 'down',
}) {
  const stroke = Math.max(1.8, size * 0.13);
  const arm = size * 0.42;
  const rotationMap = {
    up: '-135deg',
    down: '45deg',
    right: '-45deg',
    left: '135deg',
  };
  const marginTop =
    direction === 'up' ? size * 0.12 : direction === 'down' ? -size * 0.12 : 0;
  const marginLeft =
    direction === 'left' ? size * 0.12 : direction === 'right' ? -size * 0.12 : 0;
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View
        style={{
          width: arm,
          height: arm,
          borderRightWidth: stroke,
          borderBottomWidth: stroke,
          borderColor: color,
          borderBottomRightRadius: 1.5,
          marginTop,
          marginLeft,
          transform: [{ rotate: rotationMap[direction] || '45deg' }],
        }}
      />
    </View>
  );
}

export function PencilIcon({ color = '#18191C', size = 16 }) {
  return (
    <Image
      source={editIcon}
      style={{ width: size, height: size, tintColor: color }}
      resizeMode="contain"
    />
  );
}

export function TrashIcon({ color = '#C94A3F', size = 16 }) {
  return (
    <Image
      source={trashIcon}
      style={{ width: size, height: size, tintColor: color }}
      resizeMode="contain"
    />
  );
}

export function CheckIcon({ color = '#FFFFFF', size = 12 }) {
  return (
    <Image
      source={checkIcon}
      style={{ width: size, height: size, tintColor: color }}
      resizeMode="contain"
    />
  );
}

export function CalendarIcon({ color = '#18191C', size = 15 }) {
  const stroke = Math.max(1.4, size * 0.1);
  const w = size * 0.86;
  const h = size * 0.78;
  const ringW = Math.max(1.8, size * 0.12);
  const ringH = Math.max(3, size * 0.22);

  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View
        style={{
          width: w,
          height: h,
          marginTop: size * 0.12,
          borderRadius: Math.max(2.5, size * 0.18),
          borderWidth: stroke,
          borderColor: color,
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            height: Math.max(2.5, h * 0.28),
            backgroundColor: color,
            opacity: 0.85,
          }}
        />
      </View>
      <View
        style={{
          position: 'absolute',
          top: size * 0.04,
          left: size * 0.27,
          width: ringW,
          height: ringH,
          borderRadius: ringW,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.04,
          right: size * 0.27,
          width: ringW,
          height: ringH,
          borderRadius: ringW,
          backgroundColor: color,
        }}
      />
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
