import { Pressable, StyleSheet } from 'react-native';
import { useAppTheme, useThemedStyles } from '../constants/theme';
import { CloseIcon } from './Icons';

export function CloseButton({
  onPress,
  size = 34,
  iconSize = 15,
  accessibilityLabel = 'Close',
  style,
}) {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);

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
      <CloseIcon color={theme.ink} size={iconSize} />
    </Pressable>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    button: {
      backgroundColor: theme.surfaceAlt,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: {
      transform: [{ scale: 0.92 }],
      opacity: 0.8,
    },
  });
