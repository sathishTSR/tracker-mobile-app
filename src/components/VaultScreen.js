import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAppTheme, useThemedStyles } from '../constants/theme';
import { scrollInputIntoView, useKeyboardHeight } from '../utils/keyboard';
import { ThemedConfirmModal } from './ThemedConfirmModal';

export function VaultScreen({
  configured,
  storedCount,
  onSetup,
  onSkipPin,
  onUnlock,
  onResetVault,
}) {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [resetConfirmVisible, setResetConfirmVisible] = useState(false);

  const scrollRef = useRef(null);
  const keyboardHeight = useKeyboardHeight();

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
          setError('Incorrect PIN or passphrase.');
        } else {
          setPassphrase('');
        }
      } else {
        await onSetup(passphrase);
        setPassphrase('');
        setConfirmPassphrase('');
      }
    } catch (e) {
      setError(e?.message || 'Unable to unlock.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetConfirm = () => {
    setResetConfirmVisible(true);
  };

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.scroll}
      contentContainerStyle={[
        styles.container,
        { paddingBottom: keyboardHeight + 24 },
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.card}>
        <View style={styles.highlightPill}>
          <View style={styles.accentDot} />
          <Text style={styles.eyebrow}>PRIVATE OFFLINE</Text>
        </View>

        <Text style={styles.title}>
          {configured ? 'Enter App PIN' : 'Set App PIN'}
        </Text>

        <Text style={styles.subtitle}>
          {configured
            ? `${storedCount} saved ${storedCount === 1 ? 'record' : 'records'} stored on this device. Enter your PIN or passphrase to continue.`
            : 'All your expenses, splits, and notification history stay strictly offline on this phone. Set an optional PIN or continue without one.'}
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
              onFocus={(e) => scrollInputIntoView(scrollRef, e)}
              placeholder="Minimum 4 characters"
              placeholderTextColor={theme.textMuted}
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
              onFocus={(e) => scrollInputIntoView(scrollRef, e)}
              placeholder="Re-enter PIN or passphrase"
              placeholderTextColor={theme.textMuted}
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
            <ActivityIndicator color={theme.onInk} />
          ) : (
            <Text style={styles.primaryBtnText}>
              {configured ? 'Unlock' : 'Set PIN & Continue'}
            </Text>
          )}
        </Pressable>

        {configured ? (
          <Pressable onPress={handleResetConfirm} style={styles.resetBtn}>
            <Text style={styles.resetBtnText}>Forgot PIN? Reset App Data</Text>
          </Pressable>
        ) : onSkipPin ? (
          <Pressable
            onPress={async () => {
              setBusy(true);
              setError('');
              try {
                await onSkipPin();
              } catch (e) {
                setError(e?.message || 'Unable to continue.');
              } finally {
                setBusy(false);
              }
            }}
            disabled={busy}
            style={styles.skipBtn}
          >
            <Text style={styles.skipBtnText}>Continue without PIN</Text>
          </Pressable>
        ) : null}
      </View>

      <ThemedConfirmModal
        visible={resetConfirmVisible}
        title="Reset App Data?"
        message="This permanently deletes your PIN and all saved expenses, splits, and notifications on this device."
        confirmLabel="Reset Everything"
        destructive
        onCancel={() => setResetConfirmVisible(false)}
        onConfirm={() => {
          setResetConfirmVisible(false);
          onResetVault();
        }}
      />
    </ScrollView>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    scroll: {
      flex: 1,
    },
    container: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingVertical: 16,
    },
    card: {
      backgroundColor: theme.surface,
      borderRadius: 24,
      padding: 22,
      borderWidth: 1,
      borderColor: theme.border,
    },
    highlightPill: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      backgroundColor: theme.mintSoft,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
      marginBottom: 12,
    },
    accentDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: theme.mintDeep,
    },
    eyebrow: {
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 1.1,
      color: theme.mintDeep,
    },
    title: {
      fontSize: 25,
      fontWeight: '800',
      letterSpacing: -0.6,
      color: theme.textPrimary,
      marginBottom: 8,
    },
    subtitle: {
      fontSize: 14,
      lineHeight: 20,
      color: theme.textSecondary,
      marginBottom: 20,
    },
    inputGroup: {
      marginBottom: 14,
    },
    label: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.textSecondary,
      marginBottom: 6,
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.bg,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      borderRadius: 14,
    },
    input: {
      flex: 1,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 15,
      fontWeight: '600',
      color: theme.textPrimary,
    },
    standaloneInput: {
      flex: 0,
      backgroundColor: theme.bg,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      borderRadius: 14,
    },
    toggleBtn: {
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    toggleText: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.textSecondary,
    },
    errorText: {
      color: theme.danger,
      fontSize: 13,
      fontWeight: '600',
      marginBottom: 12,
    },
    primaryBtn: {
      backgroundColor: theme.ink,
      borderRadius: 14,
      paddingVertical: 14,
      alignItems: 'center',
      marginTop: 4,
    },
    primaryBtnText: {
      color: theme.onInk,
      fontSize: 15,
      fontWeight: '800',
    },
    btnDisabled: {
      opacity: 0.6,
    },
    btnPressed: {
      transform: [{ scale: 0.98 }],
      opacity: 0.9,
    },
    resetBtn: {
      marginTop: 14,
      alignItems: 'center',
      paddingVertical: 6,
    },
    resetBtnText: {
      fontSize: 13,
      color: theme.danger,
      fontWeight: '700',
    },
    skipBtn: {
      marginTop: 12,
      backgroundColor: theme.surfaceAlt,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      borderRadius: 14,
      paddingVertical: 13,
      alignItems: 'center',
    },
    skipBtnText: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.textSecondary,
    },
  });
