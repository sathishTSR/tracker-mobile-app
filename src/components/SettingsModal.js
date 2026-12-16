import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { DARK_THEME } from '../constants/theme';

export function SettingsModal({
  visible,
  onClose,
  onChangePassphrase,
  onClearHistory,
  onResetVault,
}) {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleClose = () => {
    setCurrentPin('');
    setNewPin('');
    setError('');
    setMessage('');
    onClose();
  };

  const handleChangePin = async () => {
    setError('');
    setMessage('');
    if (!currentPin || newPin.length < 4) {
      setError('Enter current PIN and a new PIN of at least 4 characters.');
      return;
    }

    setBusy(true);
    try {
      const ok = await onChangePassphrase(currentPin, newPin);
      if (!ok) {
        setError('Current PIN / passphrase is incorrect.');
      } else {
        setCurrentPin('');
        setNewPin('');
        setMessage('Vault PIN updated. Existing history remains intact.');
      }
    } catch (e) {
      setError(e?.message || 'Failed to update PIN.');
    } finally {
      setBusy(false);
    }
  };

  const handleClearHistory = () => {
    Alert.alert(
      'Clear Encrypted History?',
      'Deletes all saved notifications while keeping your vault PIN and selected apps.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            await onClearHistory();
            handleClose();
          },
        },
      ]
    );
  };

  const handleResetVault = () => {
    Alert.alert(
      'Wipe & Reset Vault?',
      'Deletes encryption keys and all saved notifications on this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Wipe Vault',
          style: 'destructive',
          onPress: async () => {
            await onResetVault();
            handleClose();
          },
        },
      ]
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>Vault Settings</Text>
            <Pressable onPress={handleClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>Done</Text>
            </Pressable>
          </View>

          <Text style={styles.sectionTitle}>Change PIN / Passphrase</Text>
          <TextInput
            value={currentPin}
            onChangeText={setCurrentPin}
            placeholder="Current PIN or passphrase"
            placeholderTextColor={DARK_THEME.textMuted}
            secureTextEntry
            autoCapitalize="none"
            style={styles.input}
          />
          <TextInput
            value={newPin}
            onChangeText={setNewPin}
            placeholder="New PIN or passphrase (min 4 chars)"
            placeholderTextColor={DARK_THEME.textMuted}
            secureTextEntry
            autoCapitalize="none"
            style={styles.input}
          />

          {error ? <Text style={styles.errorText}>{error}</Text> : null}
          {message ? <Text style={styles.successText}>{message}</Text> : null}

          <Pressable
            onPress={handleChangePin}
            disabled={busy}
            style={styles.primaryBtn}
          >
            {busy ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryBtnText}>Update Vault PIN</Text>
            )}
          </Pressable>

          <View style={styles.divider} />

          <Pressable onPress={handleClearHistory} style={styles.secondaryBtn}>
            <Text style={styles.secondaryBtnText}>Clear Notification History</Text>
          </Pressable>

          <Pressable onPress={handleResetVault} style={styles.dangerBtn}>
            <Text style={styles.dangerBtnText}>Wipe & Reset Vault</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: DARK_THEME.overlay,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: DARK_THEME.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: DARK_THEME.textPrimary,
  },
  closeBtn: {
    backgroundColor: DARK_THEME.surfaceElevated,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  closeText: {
    fontSize: 13,
    fontWeight: '600',
    color: DARK_THEME.textSecondary,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: DARK_THEME.textSecondary,
    marginBottom: 8,
  },
  input: {
    backgroundColor: DARK_THEME.surfaceAlt,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: DARK_THEME.textPrimary,
    marginBottom: 10,
  },
  errorText: {
    fontSize: 13,
    color: DARK_THEME.danger,
    marginBottom: 8,
  },
  successText: {
    fontSize: 13,
    color: DARK_THEME.accentBright,
    marginBottom: 8,
  },
  primaryBtn: {
    backgroundColor: DARK_THEME.accent,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: DARK_THEME.bg,
    fontSize: 14,
    fontWeight: '800',
  },
  divider: {
    height: 1,
    backgroundColor: DARK_THEME.border,
    marginVertical: 16,
  },
  secondaryBtn: {
    backgroundColor: DARK_THEME.surfaceElevated,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  secondaryBtnText: {
    color: DARK_THEME.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  dangerBtn: {
    backgroundColor: DARK_THEME.dangerBg,
    borderWidth: 1,
    borderColor: DARK_THEME.dangerBorder,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  dangerBtnText: {
    color: DARK_THEME.danger,
    fontSize: 14,
    fontWeight: '700',
  },
});
