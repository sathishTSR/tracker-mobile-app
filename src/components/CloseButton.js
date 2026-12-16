import { Pressable, StyleSheet } from 'react-native';
import { PASTEL_THEME } from '../constants/theme';
import { CloseIcon } from './Icons';

export function CloseButton({
  onPress,
  size = 34,
  iconSize = 15,
  accessibilityLabel = 'Close',
  style,
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.button,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
        },
        pressed && styles.pressed,
        style,
      ]}
    >
      <CloseIcon color={PASTEL_THEME.ink} size={iconSize} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: PASTEL_THEME.surfaceAlt,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    transform: [{ scale: 0.92 }],
    opacity: 0.8,
  },
});
