import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { DARK_THEME } from '../constants/theme';

export function VaultScreen({
  configured,
  storedCount,
  onSetup,
  onUnlock,
  onResetVault,
}) {
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    setError('');
    if (passphrase.length < 4) {
      setError('Enter at least 4 characters for your PIN or passphrase.');
      return;
    }

    if (!configured && passphrase !== confirmPassphrase) {
      setError('PIN / passphrase confirmation does not match.');
      return;
    }

    setBusy(true);
    try {
      if (configured) {
        const ok = await onUnlock(passphrase);
        if (!ok) {
          setError('Incorrect PIN or passphrase. Decryption failed.');
        } else {
          setPassphrase('');
        }
      } else {
        await onSetup(passphrase);
        setPassphrase('');
        setConfirmPassphrase('');
      }
    } catch (e) {
      setError(e?.message || 'Vault operation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetConfirm = () => {
    Alert.alert(
      'Wipe & Reset Vault?',
      'This permanently deletes your encryption keys and all stored encrypted notifications on this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Wipe Everything',
          style: 'destructive',
          onPress: () => {
            onResetVault();
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <View style={styles.dotRow}>
          <View style={styles.accentDot} />
          <Text style={styles.eyebrow}>ON-DEVICE ENCRYPTED VAULT</Text>
        </View>

        <Text style={styles.title}>
          {configured ? 'Unlock Notification History' : 'Create Vault PIN'}
        </Text>

        <Text style={styles.subtitle}>
          {configured
            ? `${storedCount} encrypted ${storedCount === 1 ? 'notification' : 'notifications'} stored locally. Enter your PIN or passphrase to decrypt in memory.`
            : 'Incoming notifications from your selected apps are encrypted immediately with AES-256-GCM + RSA-2048 and stored only on this phone.'}
        </Text>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>
            {configured ? 'PIN or Passphrase' : 'New PIN or Passphrase'}
          </Text>
          <View style={styles.inputRow}>
            <TextInput
              value={passphrase}
              onChangeText={(value) => {
                setPassphrase(value);
                if (error) setError('');
              }}
              placeholder="Minimum 4 characters"
              placeholderTextColor={DARK_THEME.textMuted}
              secureTextEntry={!showSecret}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
              onSubmitEditing={configured ? handleSubmit : undefined}
            />
            <Pressable
              onPress={() => setShowSecret((prev) => !prev)}
              style={styles.toggleBtn}
            >
              <Text style={styles.toggleText}>{showSecret ? 'Hide' : 'Show'}</Text>
            </Pressable>
          </View>
        </View>

        {!configured ? (
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Confirm PIN or Passphrase</Text>
            <TextInput
              value={confirmPassphrase}
              onChangeText={(value) => {
                setConfirmPassphrase(value);
                if (error) setError('');
              }}
              placeholder="Re-enter PIN or passphrase"
              placeholderTextColor={DARK_THEME.textMuted}
              secureTextEntry={!showSecret}
              autoCapitalize="none"
              autoCorrect={false}
              style={[styles.input, styles.standaloneInput]}
              onSubmitEditing={handleSubmit}
            />
          </View>
        ) : null}

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <Pressable
          onPress={handleSubmit}
          disabled={busy}
          style={({ pressed }) => [
            styles.primaryBtn,
            busy && styles.btnDisabled,
            pressed && styles.btnPressed,
          ]}
        >
          {busy ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryBtnText}>
              {configured ? 'Decrypt & Open' : 'Initialize Encrypted Vault'}
            </Text>
          )}
        </Pressable>

        {configured ? (
          <Pressable onPress={handleResetConfirm} style={styles.resetBtn}>
            <Text style={styles.resetBtnText}>Forgot PIN? Wipe & Reset Vault</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 16,
  },
  card: {
    backgroundColor: DARK_THEME.surface,
    borderRadius: 20,
    padding: 22,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
  },
  dotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  accentDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: DARK_THEME.accent,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: DARK_THEME.accentBright,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: DARK_THEME.textPrimary,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: DARK_THEME.textSecondary,
    marginBottom: 20,
  },
  inputGroup: {
    marginBottom: 14,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: DARK_THEME.textSecondary,
    marginBottom: 6,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: DARK_THEME.surfaceAlt,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
    borderRadius: 12,
  },
  input: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: DARK_THEME.textPrimary,
  },
  standaloneInput: {
    flex: 0,
    backgroundColor: DARK_THEME.surfaceAlt,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
    borderRadius: 12,
  },
  toggleBtn: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  toggleText: {
    fontSize: 13,
    fontWeight: '600',
    color: DARK_THEME.textSecondary,
  },
  errorText: {
    color: DARK_THEME.danger,
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 12,
  },
  primaryBtn: {
    backgroundColor: DARK_THEME.accent,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    color: DARK_THEME.bg,
    fontSize: 15,
    fontWeight: '800',
  },
  btnDisabled: {
    opacity: 0.6,
  },
  btnPressed: {
    opacity: 0.85,
  },
  resetBtn: {
    marginTop: 14,
    alignItems: 'center',
    paddingVertical: 6,
  },
  resetBtnText: {
    fontSize: 13,
    color: DARK_THEME.danger,
    fontWeight: '600',
  },
});
