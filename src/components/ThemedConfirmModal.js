import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useThemedStyles } from '../constants/theme';
import { CloseButton } from './CloseButton';
import { SmoothBottomSheetModal } from './SmoothBottomSheetModal';

export function ThemedConfirmModal({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  hideCancel = false,
  onConfirm,
  onCancel,
}) {
  const styles = useThemedStyles(createStyles);

  return (
    <SmoothBottomSheetModal
      visible={visible}
      onClose={onCancel}
      sheetStyle={styles.sheet}
    >
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        <CloseButton onPress={onCancel} />
      </View>

      {message ? <Text style={styles.message}>{message}</Text> : null}

      <View style={styles.actionsRow}>
        {!hideCancel ? (
          <Pressable
            onPress={onCancel}
            style={({ pressed }) => [
              styles.cancelBtn,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.cancelText}>{cancelLabel}</Text>
          </Pressable>
        ) : null}

        <Pressable
          onPress={onConfirm}
          style={({ pressed }) => [
            styles.confirmBtn,
            destructive && styles.confirmBtnDestructive,
            pressed && styles.pressed,
          ]}
        >
          <Text
            style={[
              styles.confirmText,
              destructive && styles.confirmTextDestructive,
            ]}
          >
            {confirmLabel}
          </Text>
        </Pressable>
      </View>
    </SmoothBottomSheetModal>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    sheet: {
      backgroundColor: theme.bg,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      borderTopWidth: 1,
      borderColor: theme.border,
      padding: 20,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },
    title: {
      fontSize: 19,
      fontWeight: '800',
      letterSpacing: -0.3,
      color: theme.textPrimary,
      flex: 1,
      paddingRight: 10,
    },
    message: {
      fontSize: 14,
      lineHeight: 20,
      color: theme.textSecondary,
      marginBottom: 18,
    },
    actionsRow: {
      flexDirection: 'row',
      gap: 10,
    },
    cancelBtn: {
      flex: 1,
      backgroundColor: theme.surfaceAlt,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      borderRadius: 14,
      paddingVertical: 13,
      alignItems: 'center',
    },
    cancelText: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.textSecondary,
    },
    confirmBtn: {
      flex: 1.2,
      backgroundColor: theme.ink,
      borderRadius: 14,
      paddingVertical: 13,
      alignItems: 'center',
    },
    confirmBtnDestructive: {
      backgroundColor: theme.dangerBg,
      borderWidth: 1,
      borderColor: theme.dangerBorder,
    },
    confirmText: {
      fontSize: 14,
      fontWeight: '800',
      color: theme.onInk,
    },
    confirmTextDestructive: {
      color: theme.danger,
    },
    pressed: {
      opacity: 0.85,
    },
  });
