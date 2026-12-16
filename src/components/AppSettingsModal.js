import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { RULE_PRESETS, formatINR } from '../constants/categories';
import { PASTEL_THEME } from '../constants/theme';
import { triggerLayoutEase } from '../utils/animations';
import { formatFullTimestamp } from '../utils/formatters';
import { scrollInputIntoView, useKeyboardHeight } from '../utils/keyboard';
import { CloseButton } from './CloseButton';
import { SmoothBottomSheetModal } from './SmoothBottomSheetModal';

export function AppSettingsModal({
  visible,
  apps,
  allowedPackages,
  appsByPackage,
  pendingNotifications,
  listeningRules,
  listenerEnabled,
  overlayEnabled,
  onClose,
  onOpenListenerSettings,
  onOpenOverlaySettings,
  onTrackExpenseFromNotification,
  onIgnorePendingNotification,
  onClearAllPending,
  onSaveRulesForApp,
  onChangePassphrase,
  onClearHistory,
  onLockApp,
  onResetAppData,
}) {
  const [innerTab, setInnerTab] = useState('listeners');
  const [showRulesEditor, setShowRulesEditor] = useState(false);

  const [selectedRuleAppPkg, setSelectedRuleAppPkg] = useState(
    allowedPackages[0] || apps[0]?.packageName || ''
  );
  const [ruleName, setRuleName] = useState('');
  const [senderInput, setSenderInput] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [matchMode, setMatchMode] = useState('all');
  const [extractAmount, setExtractAmount] = useState(true);
  const [autoPrompt, setAutoPrompt] = useState(true);
  const [includeSilent, setIncludeSilent] = useState(true);

  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [pinMsg, setPinMsg] = useState('');
  const [pinErr, setPinErr] = useState('');

  const rulesScrollRef = useRef(null);
  const pinScrollRef = useRef(null);
  const keyboardHeight = useKeyboardHeight();

  const effectiveRulePkg =
    selectedRuleAppPkg || allowedPackages[0] || apps[0]?.packageName || '';

  const handleApplyPreset = (preset) => {
    setRuleName(preset.name);
    setSenderInput((preset.senderKeywords || []).join(', '));
    setMessageInput((preset.messageKeywords || []).join(', '));
    setMatchMode(preset.matchMode);
    setExtractAmount(preset.extractAmount);
    setAutoPrompt(preset.autoPrompt);
    setIncludeSilent(preset.includeSilent !== false);
  };

  const handleAddRule = () => {
    if (!effectiveRulePkg) {
      return;
    }
    const senderKeywords = senderInput
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);
    const messageKeywords = messageInput
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);
    const defaultName =
      senderKeywords[0] || messageKeywords[0] || 'All Notifications';

    const newRule = {
      id: `rule-${Date.now()}`,
      packageName: effectiveRulePkg,
      name: ruleName.trim() || defaultName,
      enabled: true,
      senderKeywords,
      messageKeywords,
      matchMode,
      extractAmount,
      autoPrompt,
      includeSilent,
    };

    const existingForPkg = listeningRules.filter(
      (r) => r.packageName === effectiveRulePkg
    );
    onSaveRulesForApp(effectiveRulePkg, [...existingForPkg, newRule], true);
    setRuleName('');
    setSenderInput('');
    setMessageInput('');
    setShowRulesEditor(false);
  };

  const handleToggleRule = (rule) => {
    const nextForPkg = listeningRules
      .filter((r) => r.packageName === rule.packageName)
      .map((r) => (r.id === rule.id ? { ...r, enabled: !r.enabled } : r));
    onSaveRulesForApp(rule.packageName, nextForPkg, false);
  };

  const handleDeleteRule = (rule) => {
    const nextForPkg = listeningRules.filter(
      (r) => !(r.packageName === rule.packageName && r.id === rule.id)
    );
    onSaveRulesForApp(rule.packageName, nextForPkg, false);
  };

  const handleChangePin = async () => {
    setPinErr('');
    setPinMsg('');
    if (!currentPin || newPin.length < 4) {
      setPinErr('Enter current PIN and a new PIN of at least 4 characters.');
      return;
    }
    setBusy(true);
    try {
      const ok = await onChangePassphrase(currentPin, newPin);
      if (!ok) {
        setPinErr('Current PIN is incorrect.');
      } else {
        setCurrentPin('');
        setNewPin('');
        setPinMsg('App PIN updated successfully.');
      }
    } catch (e) {
      setPinErr(e?.message || 'Failed to update PIN.');
    } finally {
      setBusy(false);
    }
  };

  const renderMissedItem = ({ item }) => {
    const appLabel = item.appName || item.packageName || 'Notification';
    return (
      <View style={styles.missedCard}>
        <View style={styles.missedTop}>
          <View style={styles.missedMeta}>
            <Text style={styles.missedApp}>{appLabel}</Text>
            <Text style={styles.missedTime}>
              {formatFullTimestamp(item.postTime)}
            </Text>
          </View>
          {item.detectedAmount != null ? (
            <Text style={styles.missedAmount}>
              {formatINR(item.detectedAmount)}
            </Text>
          ) : null}
        </View>

        {item.title ? (
          <Text style={styles.missedTitle} numberOfLines={1}>
            {item.title}
          </Text>
        ) : null}
        <Text style={styles.missedBody} numberOfLines={2}>
          {item.text || item.subText || '(No notification body)'}
        </Text>

        <View style={styles.missedActions}>
          <Pressable
            onPress={() => onIgnorePendingNotification(item.id)}
            style={styles.clearItemBtn}
          >
            <Text style={styles.clearItemText}>Clear</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              onClose();
              onTrackExpenseFromNotification(item);
            }}
            style={styles.addItemBtn}
          >
            <Text style={styles.addItemText}>Add Expense</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <SmoothBottomSheetModal
      visible={visible}
      onClose={onClose}
      sheetStyle={styles.sheet}
    >
      <View style={styles.header}>
        <Text style={styles.title}>Settings</Text>
        <CloseButton onPress={onClose} />
      </View>

          <View style={styles.tabsRow}>
            {[
              { key: 'listeners', label: `Listeners (${pendingNotifications.length})` },
              { key: 'rules', label: `Rules (${listeningRules.length})` },
              { key: 'pin', label: 'PIN' },
            ].map((t) => {
              const active = innerTab === t.key;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => {
                    triggerLayoutEase();
                    setInnerTab(t.key);
                  }}
                  style={[styles.tabPill, active && styles.tabPillActive]}
                >
                  <Text
                    style={[styles.tabText, active && styles.tabTextActive]}
                    numberOfLines={1}
                  >
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {innerTab === 'listeners' ? (
            <View style={styles.flexBody}>
              <View style={styles.missedHeaderRow}>
                <Text style={styles.sectionHeading}>
                  Missed Expenses ({pendingNotifications.length})
                </Text>
                {pendingNotifications.length > 0 ? (
                  <Pressable onPress={onClearAllPending} style={styles.clearAllBtn}>
                    <Text style={styles.clearAllText}>Clear All</Text>
                  </Pressable>
                ) : null}
              </View>

              <FlatList
                data={pendingNotifications}
                keyExtractor={(item) => item.id}
                renderItem={renderMissedItem}
                contentContainerStyle={
                  pendingNotifications.length === 0
                    ? styles.emptyContainer
                    : styles.listGap
                }
                ListEmptyComponent={
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyTitle}>No Missed Expenses</Text>
                    <Text style={styles.emptyBody}>
                      Detected Rs. notifications that were not added yet appear here so you can add or clear them anytime.
                    </Text>
                  </View>
                }
              />
            </View>
          ) : innerTab === 'rules' ? (
            <ScrollView
              ref={rulesScrollRef}
              style={styles.flexBody}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: keyboardHeight + 20 }}
            >
              <View style={styles.permCard}>
                <View style={styles.permRow}>
                  <Text style={styles.permLabel}>Notification Access</Text>
                  <Pressable
                    onPress={onOpenListenerSettings}
                    style={styles.permAction}
                  >
                    <Text style={styles.permActionText}>
                      {listenerEnabled ? 'Enabled' : 'Enable'}
                    </Text>
                  </Pressable>
                </View>
                <View style={styles.permRow}>
                  <Text style={styles.permLabel}>Floating Bubble Permission</Text>
                  <Pressable
                    onPress={onOpenOverlaySettings}
                    style={styles.permAction}
                  >
                    <Text style={styles.permActionText}>
                      {overlayEnabled ? 'Enabled' : 'Enable'}
                    </Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.missedHeaderRow}>
                <Text style={styles.sectionHeading}>
                  Keyword Rules ({listeningRules.length})
                </Text>
                <Pressable
                  onPress={() => {
                    triggerLayoutEase();
                    setShowRulesEditor((v) => !v);
                  }}
                  style={styles.addRuleToggle}
                >
                  <Text style={styles.addRuleToggleText}>
                    {showRulesEditor ? 'Close' : '+ New Rule'}
                  </Text>
                </Pressable>
              </View>

              {showRulesEditor ? (
                <View style={styles.ruleFormCard}>
                  <Text style={styles.label}>Target App</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.appSelectScroll}
                  >
                    {(allowedPackages.length > 0
                      ? apps.filter((a) => allowedPackages.includes(a.packageName))
                      : apps.slice(0, 20)
                    ).map((app) => {
                      const active = app.packageName === effectiveRulePkg;
                      return (
                        <Pressable
                          key={app.packageName}
                          onPress={() => setSelectedRuleAppPkg(app.packageName)}
                          style={[
                            styles.appChip,
                            active && styles.appChipActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.appChipText,
                              active && styles.appChipTextActive,
                            ]}
                          >
                            {app.appName}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>

                  <View style={styles.presetsRow}>
                    {RULE_PRESETS.map((preset) => (
                      <Pressable
                        key={preset.name}
                        onPress={() => handleApplyPreset(preset)}
                        style={styles.presetPill}
                      >
                        <Text style={styles.presetText}>{preset.name}</Text>
                      </Pressable>
                    ))}
                  </View>

                  <Text style={styles.label}>Rule Label</Text>
                  <TextInput
                    value={ruleName}
                    onChangeText={setRuleName}
                    onFocus={(e) => scrollInputIntoView(rulesScrollRef, e)}
                    placeholder="e.g. HDFC Bank Debit Email"
                    placeholderTextColor={PASTEL_THEME.textMuted}
                    style={styles.input}
                  />

                  <Text style={styles.label}>Sender to Track (comma-separated)</Text>
                  <TextInput
                    value={senderInput}
                    onChangeText={setSenderInput}
                    onFocus={(e) => scrollInputIntoView(rulesScrollRef, e)}
                    placeholder="e.g. alerts@hdfcbank.bank.in, HDFC Bank"
                    placeholderTextColor={PASTEL_THEME.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={styles.input}
                  />

                  <Text style={styles.label}>Message Keywords to Track</Text>
                  <TextInput
                    value={messageInput}
                    onChangeText={setMessageInput}
                    onFocus={(e) => scrollInputIntoView(rulesScrollRef, e)}
                    placeholder="e.g. debited, spent"
                    placeholderTextColor={PASTEL_THEME.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={styles.input}
                  />

                  <View style={styles.modeRow}>
                    <Pressable
                      onPress={() => setMatchMode('all')}
                      style={[
                        styles.modeBtn,
                        matchMode === 'all' && styles.modeBtnActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.modeBtnText,
                          matchMode === 'all' && styles.modeBtnTextActive,
                        ]}
                      >
                        Match ALL
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setMatchMode('any')}
                      style={[
                        styles.modeBtn,
                        matchMode === 'any' && styles.modeBtnActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.modeBtnText,
                          matchMode === 'any' && styles.modeBtnTextActive,
                        ]}
                      >
                        Match ANY
                      </Text>
                    </Pressable>
                  </View>

                  <View style={styles.toggleRow}>
                    <Text style={styles.toggleLabel}>Extract Rs. / INR / ₹</Text>
                    <Switch
                      value={extractAmount}
                      onValueChange={setExtractAmount}
                      trackColor={{ false: PASTEL_THEME.borderStrong, true: PASTEL_THEME.mintDeep }}
                      thumbColor="#FFFFFF"
                    />
                  </View>
                  <View style={styles.toggleRow}>
                    <Text style={styles.toggleLabel}>Show Floating Popup</Text>
                    <Switch
                      value={autoPrompt}
                      onValueChange={setAutoPrompt}
                      trackColor={{ false: PASTEL_THEME.borderStrong, true: PASTEL_THEME.mintDeep }}
                      thumbColor="#FFFFFF"
                    />
                  </View>
                  <View style={styles.toggleRow}>
                    <Text style={styles.toggleLabel}>Track Silent Notifications</Text>
                    <Switch
                      value={includeSilent}
                      onValueChange={setIncludeSilent}
                      trackColor={{ false: PASTEL_THEME.borderStrong, true: PASTEL_THEME.mintDeep }}
                      thumbColor="#FFFFFF"
                    />
                  </View>

                  <Pressable onPress={handleAddRule} style={styles.primaryBtn}>
                    <Text style={styles.primaryBtnText}>Save Rule</Text>
                  </Pressable>
                </View>
              ) : null}

              {listeningRules.length === 0 ? (
                <Text style={styles.emptyRulesText}>
                  No keyword rules added yet. Tap &quot;+ New Rule&quot; to filter by sender and message keywords.
                </Text>
              ) : (
                listeningRules.map((rule) => {
                  const appName =
                    appsByPackage.get(rule.packageName)?.appName ||
                    rule.packageName;
                  return (
                    <View key={rule.id} style={styles.ruleCard}>
                      <View style={styles.ruleTop}>
                        <View style={styles.ruleMeta}>
                          <Text style={styles.ruleTitle}>
                            {rule.name} • {appName}
                          </Text>
                          <Text style={styles.ruleDetail}>
                            {rule.senderKeywords?.length > 0
                              ? `Sender: ${rule.senderKeywords.join(', ')}`
                              : 'Any sender'}
                            {' • '}
                            {rule.messageKeywords?.length > 0
                              ? `Msg: ${rule.messageKeywords.join(', ')}`
                              : 'Any message'}
                          </Text>
                        </View>
                        <Switch
                          value={rule.enabled}
                          onValueChange={() => handleToggleRule(rule)}
                          trackColor={{ false: PASTEL_THEME.borderStrong, true: PASTEL_THEME.mintDeep }}
                          thumbColor="#FFFFFF"
                        />
                      </View>
                      <Pressable onPress={() => handleDeleteRule(rule)}>
                        <Text style={styles.deleteRuleText}>Remove</Text>
                      </Pressable>
                    </View>
                  );
                })
              )}
            </ScrollView>
          ) : (
            <ScrollView
              ref={pinScrollRef}
              style={styles.flexBody}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: keyboardHeight + 20 }}
            >
              <Text style={styles.sectionHeading}>Change App PIN</Text>
              <TextInput
                value={currentPin}
                onChangeText={setCurrentPin}
                onFocus={(e) => scrollInputIntoView(pinScrollRef, e)}
                placeholder="Current PIN or passphrase"
                placeholderTextColor={PASTEL_THEME.textMuted}
                secureTextEntry
                autoCapitalize="none"
                style={styles.input}
              />
              <TextInput
                value={newPin}
                onChangeText={setNewPin}
                onFocus={(e) => scrollInputIntoView(pinScrollRef, e)}
                placeholder="New PIN or passphrase (min 4 chars)"
                placeholderTextColor={PASTEL_THEME.textMuted}
                secureTextEntry
                autoCapitalize="none"
                style={styles.input}
              />
              {pinErr ? <Text style={styles.errorText}>{pinErr}</Text> : null}
              {pinMsg ? <Text style={styles.successText}>{pinMsg}</Text> : null}

              <Pressable
                onPress={handleChangePin}
                disabled={busy}
                style={styles.primaryBtn}
              >
                {busy ? (
                  <ActivityIndicator color={PASTEL_THEME.surface} />
                ) : (
                  <Text style={styles.primaryBtnText}>Update PIN</Text>
                )}
              </Pressable>

              <View style={styles.divider} />

              <Pressable
                onPress={() => {
                  onClose();
                  onLockApp();
                }}
                style={styles.secondaryBtn}
              >
                <Text style={styles.secondaryBtnText}>Lock App Now</Text>
              </Pressable>

              <Pressable
                onPress={() =>
                  Alert.alert(
                    'Clear Notification History?',
                    'Removes saved notifications while keeping your expenses and splits.',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Clear',
                        style: 'destructive',
                        onPress: onClearHistory,
                      },
                    ]
                  )
                }
                style={styles.secondaryBtn}
              >
                <Text style={styles.secondaryBtnText}>
                  Clear Notification History
                </Text>
              </Pressable>

              <Pressable
                onPress={() =>
                  Alert.alert(
                    'Reset All App Data?',
                    'Deletes your PIN, saved expenses, splits, and notification history from this device.',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Reset Everything',
                        style: 'destructive',
                        onPress: async () => {
                          await onResetAppData();
                          onClose();
                        },
                      },
                    ]
                  )
                }
                style={styles.dangerBtn}
              >
                <Text style={styles.dangerBtnText}>Reset All App Data</Text>
              </Pressable>
            </ScrollView>
          )}
    </SmoothBottomSheetModal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: PASTEL_THEME.bg,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    borderColor: PASTEL_THEME.border,
    padding: 18,
    height: '88%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
    color: PASTEL_THEME.textPrimary,
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: PASTEL_THEME.surfaceAlt,
    borderRadius: 14,
    padding: 4,
    marginBottom: 12,
    gap: 4,
  },
  tabPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  tabPillActive: {
    backgroundColor: PASTEL_THEME.butter,
  },
  tabText: {
    fontSize: 11,
    fontWeight: '600',
    color: PASTEL_THEME.textSecondary,
  },
  tabTextActive: {
    color: PASTEL_THEME.butterInk,
    fontWeight: '800',
  },
  flexBody: {
    flex: 1,
  },
  missedHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: PASTEL_THEME.textPrimary,
    marginBottom: 6,
  },
  clearAllBtn: {
    backgroundColor: PASTEL_THEME.dangerBg,
    borderWidth: 1,
    borderColor: PASTEL_THEME.dangerBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  clearAllText: {
    fontSize: 11,
    fontWeight: '700',
    color: PASTEL_THEME.danger,
  },
  listGap: {
    gap: 10,
    paddingBottom: 24,
  },
  missedCard: {
    backgroundColor: PASTEL_THEME.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
  },
  missedTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  missedMeta: {
    flex: 1,
  },
  missedApp: {
    fontSize: 13,
    fontWeight: '700',
    color: PASTEL_THEME.textPrimary,
  },
  missedTime: {
    fontSize: 11,
    color: PASTEL_THEME.textMuted,
    marginTop: 1,
  },
  missedAmount: {
    fontSize: 15,
    fontWeight: '800',
    color: PASTEL_THEME.mintDeep,
    backgroundColor: PASTEL_THEME.mintSoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  missedTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: PASTEL_THEME.textPrimary,
    marginBottom: 2,
  },
  missedBody: {
    fontSize: 12,
    lineHeight: 17,
    color: PASTEL_THEME.textSecondary,
    marginBottom: 10,
  },
  missedActions: {
    flexDirection: 'row',
    gap: 8,
  },
  clearItemBtn: {
    backgroundColor: PASTEL_THEME.surfaceAlt,
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  clearItemText: {
    fontSize: 12,
    fontWeight: '700',
    color: PASTEL_THEME.textSecondary,
  },
  addItemBtn: {
    flex: 1,
    backgroundColor: PASTEL_THEME.ink,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  addItemText: {
    fontSize: 12,
    fontWeight: '800',
    color: PASTEL_THEME.surface,
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  emptyCard: {
    backgroundColor: PASTEL_THEME.surface,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: PASTEL_THEME.textPrimary,
    marginBottom: 6,
  },
  emptyBody: {
    fontSize: 13,
    lineHeight: 19,
    color: PASTEL_THEME.textSecondary,
    textAlign: 'center',
  },
  permCard: {
    backgroundColor: PASTEL_THEME.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
    gap: 10,
    marginBottom: 14,
  },
  permRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  permLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: PASTEL_THEME.textPrimary,
  },
  permAction: {
    backgroundColor: PASTEL_THEME.mintSoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  permActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: PASTEL_THEME.mintDeep,
  },
  addRuleToggle: {
    backgroundColor: PASTEL_THEME.butter,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  addRuleToggleText: {
    fontSize: 12,
    fontWeight: '800',
    color: PASTEL_THEME.butterInk,
  },
  ruleFormCard: {
    backgroundColor: PASTEL_THEME.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
    marginBottom: 14,
  },
  appSelectScroll: {
    marginBottom: 10,
  },
  appChip: {
    backgroundColor: PASTEL_THEME.bg,
    borderWidth: 1,
    borderColor: PASTEL_THEME.borderStrong,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    marginRight: 6,
  },
  appChipActive: {
    backgroundColor: PASTEL_THEME.mint,
    borderColor: PASTEL_THEME.mint,
  },
  appChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: PASTEL_THEME.textSecondary,
  },
  appChipTextActive: {
    color: PASTEL_THEME.ink,
    fontWeight: '800',
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  presetPill: {
    backgroundColor: PASTEL_THEME.butterSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  presetText: {
    fontSize: 11,
    fontWeight: '700',
    color: PASTEL_THEME.butterInk,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: PASTEL_THEME.textSecondary,
    marginBottom: 5,
  },
  input: {
    backgroundColor: PASTEL_THEME.bg,
    borderWidth: 1,
    borderColor: PASTEL_THEME.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: PASTEL_THEME.textPrimary,
    marginBottom: 10,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: PASTEL_THEME.surfaceAlt,
    alignItems: 'center',
  },
  modeBtnActive: {
    backgroundColor: PASTEL_THEME.ink,
  },
  modeBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: PASTEL_THEME.textSecondary,
  },
  modeBtnTextActive: {
    color: PASTEL_THEME.surface,
    fontWeight: '700',
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    marginBottom: 6,
  },
  toggleLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: PASTEL_THEME.textPrimary,
  },
  emptyRulesText: {
    fontSize: 13,
    color: PASTEL_THEME.textSecondary,
    textAlign: 'center',
    paddingVertical: 20,
  },
  ruleCard: {
    backgroundColor: PASTEL_THEME.surface,
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
    marginBottom: 8,
  },
  ruleTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  ruleMeta: {
    flex: 1,
  },
  ruleTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: PASTEL_THEME.textPrimary,
  },
  ruleDetail: {
    fontSize: 12,
    color: PASTEL_THEME.textSecondary,
    marginTop: 2,
  },
  deleteRuleText: {
    fontSize: 12,
    fontWeight: '700',
    color: PASTEL_THEME.danger,
    marginTop: 6,
  },
  errorText: {
    fontSize: 13,
    color: PASTEL_THEME.danger,
    marginBottom: 8,
  },
  successText: {
    fontSize: 13,
    color: PASTEL_THEME.mintDeep,
    marginBottom: 8,
  },
  primaryBtn: {
    backgroundColor: PASTEL_THEME.ink,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: PASTEL_THEME.surface,
    fontSize: 14,
    fontWeight: '800',
  },
  divider: {
    height: 1,
    backgroundColor: PASTEL_THEME.border,
    marginVertical: 16,
  },
  secondaryBtn: {
    backgroundColor: PASTEL_THEME.surface,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  secondaryBtnText: {
    color: PASTEL_THEME.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  dangerBtn: {
    backgroundColor: PASTEL_THEME.dangerBg,
    borderWidth: 1,
    borderColor: PASTEL_THEME.dangerBorder,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  dangerBtnText: {
    color: PASTEL_THEME.danger,
    fontSize: 14,
    fontWeight: '800',
  },
});
