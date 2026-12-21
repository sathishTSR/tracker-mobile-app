import { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { RULE_PRESETS } from '../constants/categories';
import { PASTEL_THEME } from '../constants/theme';
import { triggerLayoutEase } from '../utils/animations';
import { createUniqueId } from '../utils/formatters';
import { scrollInputIntoView, useKeyboardHeight } from '../utils/keyboard';
import { CloseButton } from './CloseButton';
import { CheckIcon, ChevronIcon, PencilIcon, TrashIcon } from './Icons';
import { SmoothBottomSheetModal } from './SmoothBottomSheetModal';
import { ThemedConfirmModal } from './ThemedConfirmModal';

const BUILTIN_EXTRACTOR_OPTIONS = [
  { value: 'all', label: 'All (Rs. / INR / ₹)' },
  { value: 'rs', label: 'Rs.' },
  { value: 'inr', label: 'INR' },
  { value: 'inr_symbol', label: '₹' },
  { value: 'off', label: 'Off' },
];

export function AppSettingsModal({
  visible,
  apps,
  allowedPackages,
  appsByPackage,
  listeningRules,
  customExtractors,
  listenerEnabled,
  overlayEnabled,
  pinEnabled,
  onClose,
  onOpenListenerSettings,
  onOpenOverlaySettings,
  onSaveRule,
  onToggleRule,
  onDeleteRule,
  onAddCustomExtractor,
  onRemoveCustomExtractor,
  onCreatePin,
  onChangePassphrase,
  onRemovePin,
  onClearHistory,
  onLockApp,
  onResetAppData,
  onExportData,
  onImportData,
}) {
  const [innerTab, setInnerTab] = useState('rules');

  const [ruleEditorVisible, setRuleEditorVisible] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState(null);

  const [selectedRuleAppPkg, setSelectedRuleAppPkg] = useState(
    allowedPackages[0] || apps[0]?.packageName || ''
  );
  const [appDropdownOpen, setAppDropdownOpen] = useState(false);
  const [appSearchQuery, setAppSearchQuery] = useState('');
  const [dropdownRect, setDropdownRect] = useState({
    x: 18,
    y: 220,
    width: 320,
    height: 52,
  });
  const keyboardHeight = useKeyboardHeight();
  const { height: windowHeight } = useWindowDimensions();

  const [ruleName, setRuleName] = useState('');
  const [senderList, setSenderList] = useState([]);
  const [senderDraft, setSenderDraft] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [matchMode, setMatchMode] = useState('all');
  const [amountExtractor, setAmountExtractor] = useState('all');
  const [customExtractorInput, setCustomExtractorInput] = useState('');
  const [autoPrompt, setAutoPrompt] = useState(true);
  const [includeSilent, setIncludeSilent] = useState(true);

  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [createPinInput, setCreatePinInput] = useState('');
  const [confirmCreatePinInput, setConfirmCreatePinInput] = useState('');
  const [removePinInput, setRemovePinInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [backupAction, setBackupAction] = useState(null);
  const [backupMsg, setBackupMsg] = useState('');
  const [backupErr, setBackupErr] = useState('');
  const [pinMsg, setPinMsg] = useState('');
  const [pinErr, setPinErr] = useState('');
  const [removePinErr, setRemovePinErr] = useState('');
  const [confirmAction, setConfirmAction] = useState(null);

  const rulesScrollRef = useRef(null);
  const ruleEditorScrollRef = useRef(null);
  const pinScrollRef = useRef(null);
  const appTriggerRef = useRef(null);

  const selectableApps = useMemo(() => {
    if (allowedPackages.length > 0) {
      return apps.filter((a) => allowedPackages.includes(a.packageName));
    }
    return apps;
  }, [apps, allowedPackages]);

  const filteredDropdownApps = useMemo(() => {
    const query = appSearchQuery.trim().toLowerCase();
    if (!query) {
      return selectableApps;
    }
    return selectableApps.filter(
      (app) =>
        app.appName.toLowerCase().includes(query) ||
        app.packageName.toLowerCase().includes(query)
    );
  }, [selectableApps, appSearchQuery]);

  const effectiveRulePkg =
    selectableApps.some((a) => a.packageName === selectedRuleAppPkg)
      ? selectedRuleAppPkg
      : selectableApps[0]?.packageName || apps[0]?.packageName || '';

  const selectedAppObj = useMemo(
    () =>
      selectableApps.find((a) => a.packageName === effectiveRulePkg) ||
      appsByPackage.get(effectiveRulePkg) ||
      null,
    [selectableApps, appsByPackage, effectiveRulePkg]
  );

  const extractorOptions = useMemo(() => {
    const list = BUILTIN_EXTRACTOR_OPTIONS.map((opt) => ({
      ...opt,
      isCustom: false,
    }));
    const seen = new Set(list.map((o) => o.value.toLowerCase()));
    for (const raw of customExtractors || []) {
      const clean = String(raw || '').trim();
      if (clean && !seen.has(clean.toLowerCase())) {
        seen.add(clean.toLowerCase());
        list.push({ value: clean, label: clean, isCustom: true });
      }
    }
    if (
      amountExtractor &&
      !seen.has(amountExtractor.toLowerCase())
    ) {
      list.push({
        value: amountExtractor,
        label: amountExtractor,
        isCustom: true,
      });
    }
    return list;
  }, [customExtractors, amountExtractor]);

  const handleToggleAppDropdown = () => {
    if (appDropdownOpen) {
      setAppDropdownOpen(false);
      return;
    }
    if (typeof appTriggerRef.current?.measureInWindow === 'function') {
      appTriggerRef.current.measureInWindow((x, y, width, height) => {
        setDropdownRect({
          x,
          y,
          width: width > 0 ? width : 300,
          height: height > 0 ? height : 52,
        });
        setAppDropdownOpen(true);
      });
    } else {
      setAppDropdownOpen(true);
    }
  };

  const resetRuleForm = () => {
    setEditingRuleId(null);
    setAppDropdownOpen(false);
    setAppSearchQuery('');
    setRuleName('');
    setSenderList([]);
    setSenderDraft('');
    setMessageInput('');
    setMatchMode('all');
    setAmountExtractor('all');
    setCustomExtractorInput('');
    setAutoPrompt(true);
    setIncludeSilent(true);
  };

  const handleOpenNewRule = () => {
    resetRuleForm();
    setRuleEditorVisible(true);
  };

  const handleApplyPreset = (preset) => {
    setRuleName(preset.name);
    setSenderList(
      (preset.senderKeywords || []).map((k) => k.trim()).filter(Boolean)
    );
    setSenderDraft('');
    setMessageInput((preset.messageKeywords || []).join(', '));
    setMatchMode(preset.matchMode);
    setAmountExtractor(
      preset.amountExtractor || (preset.extractAmount ? 'all' : 'off')
    );
    setAutoPrompt(preset.autoPrompt);
    setIncludeSilent(preset.includeSilent !== false);
  };

  const handleStartEditRule = (rule) => {
    setEditingRuleId(rule.id);
    setSelectedRuleAppPkg(rule.packageName || '');
    setAppDropdownOpen(false);
    setAppSearchQuery('');
    setRuleName(rule.name || '');
    setSenderList(
      Array.isArray(rule.senderKeywords)
        ? rule.senderKeywords.map((k) => String(k).trim()).filter(Boolean)
        : []
    );
    setSenderDraft('');
    setMessageInput((rule.messageKeywords || []).join(', '));
    setMatchMode(rule.matchMode === 'any' ? 'any' : 'all');
    const ruleExtractor =
      rule.amountExtractor ||
      (rule.extractAmount === false ? 'off' : 'all');
    setAmountExtractor(ruleExtractor);
    setCustomExtractorInput('');
    setAutoPrompt(rule.autoPrompt !== false);
    setIncludeSilent(rule.includeSilent !== false);
    setRuleEditorVisible(true);
  };

  const handleAddSender = () => {
    const clean = senderDraft.trim();
    if (!clean) {
      return;
    }
    setSenderList((prev) => {
      if (prev.some((s) => s.toLowerCase() === clean.toLowerCase())) {
        return prev;
      }
      return [...prev, clean];
    });
    setSenderDraft('');
  };

  const handleRemoveSender = (target) => {
    const targetLower = target.toLowerCase();
    setSenderList((prev) =>
      prev.filter((s) => s.toLowerCase() !== targetLower)
    );
  };

  const handleAddCustomExtractorOption = () => {
    const clean = customExtractorInput.trim();
    if (!clean) {
      return;
    }
    onAddCustomExtractor?.(clean);
    setAmountExtractor(clean);
    setCustomExtractorInput('');
  };

  const handleSaveRuleSubmit = () => {
    if (!effectiveRulePkg) {
      return;
    }
    const pendingSender = senderDraft.trim();
    const senderKeywords = pendingSender &&
      !senderList.some((s) => s.toLowerCase() === pendingSender.toLowerCase())
      ? [...senderList, pendingSender]
      : senderList;
    const messageKeywords = messageInput
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);
    const defaultName =
      senderKeywords[0] || messageKeywords[0] || 'All Notifications';

    const existingRule = editingRuleId
      ? listeningRules.find((r) => r.id === editingRuleId)
      : null;

    const savedRule = {
      id: existingRule ? existingRule.id : createUniqueId('rule'),
      packageName: effectiveRulePkg,
      name: ruleName.trim() || defaultName,
      enabled: existingRule ? existingRule.enabled !== false : true,
      senderKeywords,
      messageKeywords,
      matchMode,
      extractAmount: amountExtractor !== 'off',
      amountExtractor,
      autoPrompt,
      includeSilent,
    };

    onSaveRule(savedRule, true);
    setRuleEditorVisible(false);
    resetRuleForm();
  };

  const handleCancelRuleEditor = () => {
    setRuleEditorVisible(false);
    resetRuleForm();
  };

  const handleToggleRule = (rule) => {
    onToggleRule(rule.id);
  };

  const handleDeleteRule = (rule) => {
    if (editingRuleId === rule.id) {
      setRuleEditorVisible(false);
      resetRuleForm();
    }
    onDeleteRule(rule.id);
  };

  const handleExportBackup = async () => {
    setBackupErr('');
    setBackupMsg('');
    setBackupAction('export');
    try {
      const res = await onExportData?.();
      if (!res || res.cancelled) {
        return;
      }
      const c = res.counts || {};
      setBackupMsg(
        `Exported ${c.expenses || 0} expenses, ${c.splits || 0} splits, ${c.notifications || 0} notifications, and ${c.rules || 0} rules.`
      );
    } catch (e) {
      setBackupErr(e?.message || 'Failed to export backup.');
    } finally {
      setBackupAction(null);
    }
  };

  const handleImportBackup = async () => {
    setBackupErr('');
    setBackupMsg('');
    setBackupAction('import');
    try {
      const res = await onImportData?.();
      if (!res || res.cancelled) {
        return;
      }
      const c = res.counts || {};
      setBackupMsg(
        `Imported ${c.expenses || 0} expenses, ${c.splits || 0} splits, ${c.notifications || 0} notifications, and ${c.rules || 0} rules.`
      );
    } catch (e) {
      setBackupErr(e?.message || 'Failed to import backup.');
    } finally {
      setBackupAction(null);
    }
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

  const handleCreatePin = async () => {
    setPinErr('');
    setPinMsg('');
    if (createPinInput.length < 4) {
      setPinErr('Enter at least 4 characters for your PIN or passphrase.');
      return;
    }
    if (createPinInput !== confirmCreatePinInput) {
      setPinErr('PIN / passphrase confirmation does not match.');
      return;
    }
    setBusy(true);
    try {
      const ok = await onCreatePin?.(createPinInput);
      if (!ok) {
        setPinErr('Failed to set App PIN.');
      } else {
        setCreatePinInput('');
        setConfirmCreatePinInput('');
        setPinMsg('App PIN added successfully.');
      }
    } catch (e) {
      setPinErr(e?.message || 'Failed to set App PIN.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemovePin = async () => {
    setRemovePinErr('');
    setPinMsg('');
    if (!removePinInput) {
      setRemovePinErr('Enter your current PIN to remove it.');
      return;
    }
    setBusy(true);
    try {
      const ok = await onRemovePin?.(removePinInput);
      if (!ok) {
        setRemovePinErr('Current PIN is incorrect.');
      } else {
        setRemovePinInput('');
        setCurrentPin('');
        setNewPin('');
        setPinErr('');
        setPinMsg('App PIN removed. Your saved data remains intact.');
      }
    } catch (e) {
      setRemovePinErr(e?.message || 'Failed to remove PIN.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <SmoothBottomSheetModal
        visible={visible}
        onClose={onClose}
        sheetStyle={styles.sheet}
      >
        <View style={styles.header}>
          <View style={styles.headerTitleRow}>
            <Text style={styles.title}>Settings</Text>
            <View style={styles.versionPill}>
              <Text style={styles.versionPillText}>alpha 1.0.0</Text>
            </View>
          </View>
          <CloseButton onPress={onClose} />
        </View>

        <View style={styles.tabsRow}>
          {[
            { key: 'rules', label: 'Rules' },
            { key: 'backup', label: 'Backup' },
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

        {innerTab === 'rules' ? (
          <View style={styles.flexBody}>
            <View style={styles.permHeaderRow}>
              <Pressable
                onPress={onOpenListenerSettings}
                style={({ pressed }) => [
                  styles.permHeaderPill,
                  listenerEnabled
                    ? styles.permHeaderEnabled
                    : styles.permHeaderDisabled,
                  pressed && styles.permHeaderPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Notification ${listenerEnabled ? 'enabled' : 'disabled'}`}
              >
                <Text
                  style={[
                    styles.permHeaderTitle,
                    listenerEnabled
                      ? styles.permHeaderTitleEnabled
                      : styles.permHeaderTitleDisabled,
                  ]}
                  numberOfLines={1}
                >
                  Notification
                </Text>
              </Pressable>

              <Pressable
                onPress={onOpenOverlaySettings}
                style={({ pressed }) => [
                  styles.permHeaderPill,
                  overlayEnabled
                    ? styles.permHeaderEnabled
                    : styles.permHeaderDisabled,
                  pressed && styles.permHeaderPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Bubble ${overlayEnabled ? 'enabled' : 'disabled'}`}
              >
                <Text
                  style={[
                    styles.permHeaderTitle,
                    overlayEnabled
                      ? styles.permHeaderTitleEnabled
                      : styles.permHeaderTitleDisabled,
                  ]}
                  numberOfLines={1}
                >
                  Bubble
                </Text>
              </Pressable>
            </View>

            <ScrollView
              ref={rulesScrollRef}
              style={styles.flexBody}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 20 }}
            >

              <View style={styles.missedHeaderRow}>
                <Text style={styles.sectionHeading}>
                  Keyword Rules
                </Text>
                <Pressable
                  onPress={handleOpenNewRule}
                  style={styles.addRuleToggle}
                >
                  <Text style={styles.addRuleToggleText}>+ New Rule</Text>
                </Pressable>
              </View>

              {listeningRules.length === 0 ? (
                <Text style={styles.emptyRulesText}>
                  No keyword rules added yet. Tap &quot;+ New Rule&quot; to filter by sender and message keywords.
                </Text>
              ) : (
                listeningRules.map((rule, index) => {
                  const senderText =
                    rule.senderKeywords?.length > 0
                      ? rule.senderKeywords.join(', ')
                      : 'Any sender';
                  const disabled = rule.enabled === false;
                  return (
                    <View key={rule.id || `rule-${index}`} style={styles.ruleCard}>
                      <Pressable
                        onPress={() => handleToggleRule(rule)}
                        hitSlop={4}
                        style={({ pressed }) => [
                          styles.ruleCheckBtn,
                          pressed && styles.ruleIconBtnPressed,
                        ]}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: !disabled }}
                        accessibilityLabel={`${rule.name}, ${disabled ? 'paused, tap circle to enable' : 'active, tap circle to pause'}`}
                      >
                        <View
                          style={[
                            styles.ruleCheckCircle,
                            !disabled && styles.ruleCheckCircleActive,
                          ]}
                        >
                          {!disabled ? (
                            <CheckIcon color="#FFFFFF" size={12} />
                          ) : null}
                        </View>
                      </Pressable>

                      <View
                        style={[
                          styles.ruleMeta,
                          disabled && styles.ruleMetaDisabled,
                        ]}
                      >
                        <Text style={styles.ruleTitle} numberOfLines={1}>
                          {rule.name}
                        </Text>
                        <Text style={styles.ruleDetail} numberOfLines={1}>
                          {senderText}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.ruleRightActions,
                          disabled && styles.ruleMetaDisabled,
                        ]}
                      >
                        <Pressable
                          onPress={() => handleStartEditRule(rule)}
                          style={({ pressed }) => [
                            styles.ruleIconBtn,
                            pressed && styles.ruleIconBtnPressed,
                          ]}
                          accessibilityLabel={`Edit ${rule.name}`}
                        >
                          <PencilIcon
                            color={PASTEL_THEME.textSecondary}
                            size={15}
                          />
                        </Pressable>
                        <Pressable
                          onPress={() => handleDeleteRule(rule)}
                          style={({ pressed }) => [
                            styles.ruleIconBtn,
                            styles.ruleDeleteBtn,
                            pressed && styles.ruleIconBtnPressed,
                          ]}
                          accessibilityLabel={`Delete ${rule.name}`}
                        >
                          <TrashIcon color={PASTEL_THEME.danger} size={15} />
                        </Pressable>
                      </View>
                    </View>
                  );
                })
              )}
            </ScrollView>
          </View>
        ) : innerTab === 'backup' ? (
          <ScrollView
            style={styles.flexBody}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 20 }}
          >
            <View style={styles.backupInfoCard}>
              <Text style={styles.sectionHeading}>Data Migration & Backup</Text>
              <Text style={styles.backupHintText}>
                Export or restore all expenses, splits, notification history, monitored apps, keyword rules, and custom extractors as a versioned JSON backup.
              </Text>
              <Text style={styles.backupSubHint}>
                Backups are re-encrypted with this device&apos;s SQLite vault key on import, so they migrate cleanly across phones and rebuilds.
              </Text>
            </View>

            {backupErr ? <Text style={styles.errorText}>{backupErr}</Text> : null}
            {backupMsg ? <Text style={styles.successText}>{backupMsg}</Text> : null}

            <Pressable
              onPress={handleExportBackup}
              disabled={backupAction != null}
              style={({ pressed }) => [
                styles.primaryBtn,
                pressed && styles.btnPressed,
              ]}
            >
              {backupAction === 'export' ? (
                <ActivityIndicator color={PASTEL_THEME.surface} />
              ) : (
                <Text style={styles.primaryBtnText}>Export Full Backup</Text>
              )}
            </Pressable>

            <Pressable
              onPress={handleImportBackup}
              disabled={backupAction != null}
              style={({ pressed }) => [
                styles.secondaryBtn,
                pressed && styles.btnPressed,
              ]}
            >
              {backupAction === 'import' ? (
                <ActivityIndicator color={PASTEL_THEME.ink} />
              ) : (
                <Text style={styles.secondaryBtnText}>Import Backup</Text>
              )}
            </Pressable>

            <Text style={styles.backupFootnote}>
              Importing merges new items and updates matching IDs in SQLite without changing your current PIN.
            </Text>
          </ScrollView>
        ) : (
          <ScrollView
            ref={pinScrollRef}
            style={styles.flexBody}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 20 }}
          >
            {pinEnabled ? (
              <>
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

                <Text style={styles.sectionHeading}>Remove App PIN</Text>
                <TextInput
                  value={removePinInput}
                  onChangeText={(val) => {
                    setRemovePinInput(val);
                    if (removePinErr) setRemovePinErr('');
                  }}
                  onFocus={(e) => scrollInputIntoView(pinScrollRef, e)}
                  placeholder="Enter current PIN to delete"
                  placeholderTextColor={PASTEL_THEME.textMuted}
                  secureTextEntry
                  autoCapitalize="none"
                  style={styles.input}
                />
                {removePinErr ? (
                  <Text style={styles.errorText}>{removePinErr}</Text>
                ) : null}

                <Pressable
                  onPress={handleRemovePin}
                  disabled={busy}
                  style={styles.dangerBtn}
                >
                  <Text style={styles.dangerBtnText}>Delete PIN</Text>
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
              </>
            ) : (
              <>
                <Text style={styles.sectionHeading}>Add App PIN</Text>
                <Text style={styles.pinHintText}>
                  PIN lock is currently off. Add an optional PIN anytime to lock your data.
                </Text>
                <TextInput
                  value={createPinInput}
                  onChangeText={(val) => {
                    setCreatePinInput(val);
                    if (pinErr) setPinErr('');
                  }}
                  onFocus={(e) => scrollInputIntoView(pinScrollRef, e)}
                  placeholder="New PIN or passphrase (min 4 chars)"
                  placeholderTextColor={PASTEL_THEME.textMuted}
                  secureTextEntry
                  autoCapitalize="none"
                  style={styles.input}
                />
                <TextInput
                  value={confirmCreatePinInput}
                  onChangeText={(val) => {
                    setConfirmCreatePinInput(val);
                    if (pinErr) setPinErr('');
                  }}
                  onFocus={(e) => scrollInputIntoView(pinScrollRef, e)}
                  placeholder="Confirm PIN or passphrase"
                  placeholderTextColor={PASTEL_THEME.textMuted}
                  secureTextEntry
                  autoCapitalize="none"
                  style={styles.input}
                />
                {pinErr ? <Text style={styles.errorText}>{pinErr}</Text> : null}
                {pinMsg ? <Text style={styles.successText}>{pinMsg}</Text> : null}

                <Pressable
                  onPress={handleCreatePin}
                  disabled={busy}
                  style={styles.primaryBtn}
                >
                  {busy ? (
                    <ActivityIndicator color={PASTEL_THEME.surface} />
                  ) : (
                    <Text style={styles.primaryBtnText}>Add PIN</Text>
                  )}
                </Pressable>

                <View style={styles.divider} />
              </>
            )}

            <Pressable
              onPress={() =>
                setConfirmAction({
                  type: 'clearHistory',
                  title: 'Clear Notification History?',
                  message:
                    'Removes saved notifications while keeping your expenses and splits.',
                  confirmLabel: 'Clear',
                })
              }
              style={styles.secondaryBtn}
            >
              <Text style={styles.secondaryBtnText}>
                Clear Notification History
              </Text>
            </Pressable>

            <Pressable
              onPress={() =>
                setConfirmAction({
                  type: 'resetAll',
                  title: 'Reset All App Data?',
                  message:
                    'Deletes your PIN, saved expenses, splits, and notification history from this device.',
                  confirmLabel: 'Reset Everything',
                })
              }
              style={styles.dangerBtn}
            >
              <Text style={styles.dangerBtnText}>Reset All App Data</Text>
            </Pressable>
          </ScrollView>
        )}
      </SmoothBottomSheetModal>

      {/* Rule Editor Popup */}
      <SmoothBottomSheetModal
        visible={ruleEditorVisible}
        onClose={handleCancelRuleEditor}
        sheetStyle={styles.ruleModalSheet}
      >
        <View style={styles.header}>
          <Text style={styles.title}>
            {editingRuleId ? 'Edit Rule' : 'New Rule'}
          </Text>
          <CloseButton onPress={handleCancelRuleEditor} />
        </View>

        <ScrollView
          ref={ruleEditorScrollRef}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 12 }}
        >
          <Text style={styles.label}>Target App</Text>
          <Pressable
            ref={appTriggerRef}
            onPress={handleToggleAppDropdown}
            style={[
              styles.dropdownTrigger,
              appDropdownOpen && styles.dropdownTriggerOpen,
            ]}
          >
            <View style={styles.dropdownTriggerTextWrap}>
              <Text style={styles.dropdownTriggerText} numberOfLines={1}>
                {selectedAppObj?.appName ||
                  effectiveRulePkg ||
                  'Select a monitored app'}
              </Text>
              {selectedAppObj?.packageName ? (
                <Text style={styles.dropdownTriggerSub} numberOfLines={1}>
                  {selectedAppObj.packageName}
                </Text>
              ) : null}
            </View>
            <View style={styles.dropdownChevronWrap}>
              <ChevronIcon
                color={
                  appDropdownOpen
                    ? PASTEL_THEME.ink
                    : PASTEL_THEME.textSecondary
                }
                size={16}
                direction={appDropdownOpen ? 'up' : 'down'}
              />
            </View>
          </Pressable>

          <Text style={styles.label}>Presets</Text>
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
            onFocus={(e) => scrollInputIntoView(ruleEditorScrollRef, e, 24)}
            placeholder="HDFC Bank Debit Email"
            placeholderTextColor={PASTEL_THEME.textMuted}
            style={styles.input}
          />

          <Text style={styles.label}>Sender to Track</Text>
          {senderList.length > 0 ? (
            <View style={styles.extractorWrap}>
              {senderList.map((sender) => (
                <View key={sender} style={styles.extractorChip}>
                  <Text style={styles.extractorChipText}>{sender}</Text>
                  <Pressable
                    onPress={() => handleRemoveSender(sender)}
                    style={styles.extractorRemoveBtn}
                    accessibilityLabel={`Remove ${sender}`}
                  >
                    <Text style={styles.extractorRemoveText}>✕</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}

          <View style={styles.customExtractorRow}>
            <TextInput
              value={senderDraft}
              onChangeText={setSenderDraft}
              onFocus={(e) => scrollInputIntoView(ruleEditorScrollRef, e, 24)}
              placeholder="alerts@hdfcbank.bank.in"
              placeholderTextColor={PASTEL_THEME.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.customExtractorInput}
              onSubmitEditing={handleAddSender}
            />
            <Pressable
              onPress={handleAddSender}
              style={styles.customExtractorAddBtn}
            >
              <Text style={styles.customExtractorAddText}>+ Add</Text>
            </Pressable>
          </View>

          <Text style={styles.label}>Message Keywords to Track</Text>
          <TextInput
            value={messageInput}
            onChangeText={setMessageInput}
            onFocus={(e) => scrollInputIntoView(ruleEditorScrollRef, e, 24)}
            placeholder="debited, spent"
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

          <Text style={styles.label}>Amount Extractor (Single Selection)</Text>
          <View style={styles.extractorWrap}>
            {extractorOptions.map((opt) => {
              const active =
                amountExtractor.toLowerCase() === opt.value.toLowerCase();
              return (
                <View
                  key={opt.value}
                  style={[
                    styles.extractorChip,
                    active && styles.extractorChipActive,
                  ]}
                >
                  <Pressable
                    onPress={() => setAmountExtractor(opt.value)}
                    style={styles.extractorSelectTap}
                  >
                    <Text
                      style={[
                        styles.extractorChipText,
                        active && styles.extractorChipTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                  {opt.isCustom ? (
                    <Pressable
                      onPress={() => {
                        if (active) {
                          setAmountExtractor('all');
                        }
                        onRemoveCustomExtractor?.(opt.value);
                      }}
                      style={styles.extractorRemoveBtn}
                      accessibilityLabel={`Remove ${opt.label}`}
                    >
                      <Text
                        style={[
                          styles.extractorRemoveText,
                          active && styles.extractorChipTextActive,
                        ]}
                      >
                        ✕
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </View>

          <View style={styles.customExtractorRow}>
            <TextInput
              value={customExtractorInput}
              onChangeText={setCustomExtractorInput}
              onFocus={(e) => scrollInputIntoView(ruleEditorScrollRef, e, 24)}
              placeholder="Add custom extractor (USD, $, Paid)"
              placeholderTextColor={PASTEL_THEME.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.customExtractorInput}
              onSubmitEditing={handleAddCustomExtractorOption}
            />
            <Pressable
              onPress={handleAddCustomExtractorOption}
              style={styles.customExtractorAddBtn}
            >
              <Text style={styles.customExtractorAddText}>+ Add</Text>
            </Pressable>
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
        </ScrollView>

        <View style={styles.popupFooterActions}>
          <Pressable
            onPress={handleCancelRuleEditor}
            style={styles.cancelPopupBtn}
          >
            <Text style={styles.cancelPopupText}>Cancel</Text>
          </Pressable>
          <Pressable
            onPress={handleSaveRuleSubmit}
            disabled={!effectiveRulePkg}
            style={[
              styles.savePopupBtn,
              !effectiveRulePkg && { opacity: 0.5 },
            ]}
          >
            <Text style={styles.savePopupText}>
              {editingRuleId ? 'Update Rule' : 'Save'}
            </Text>
          </Pressable>
        </View>
      </SmoothBottomSheetModal>

      <Modal
        visible={ruleEditorVisible && appDropdownOpen}
        transparent
        animationType="none"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => {
          Keyboard.dismiss();
          setAppDropdownOpen(false);
        }}
      >
        <Pressable
          style={styles.dropdownModalRoot}
          collapsable={false}
          onPress={() => {
            Keyboard.dismiss();
            setAppDropdownOpen(false);
          }}
          accessibilityLabel="Close app dropdown"
        >
          <View
            collapsable={false}
            onStartShouldSetResponder={() => true}
            style={[
              styles.dropdownPanel,
              {
                top: dropdownRect.y + dropdownRect.height + 4,
                left: dropdownRect.x,
                width: dropdownRect.width,
                maxHeight: Math.max(
                  140,
                  Math.min(
                    260,
                    windowHeight -
                      keyboardHeight -
                      (dropdownRect.y + dropdownRect.height + 20)
                  )
                ),
              },
            ]}
          >
            <TextInput
              value={appSearchQuery}
              onChangeText={setAppSearchQuery}
              placeholder={
                allowedPackages.length > 0
                  ? 'Search selected apps...'
                  : 'Search installed apps...'
              }
              placeholderTextColor={PASTEL_THEME.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.dropdownSearchInput}
            />
            <ScrollView
              style={styles.dropdownList}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {filteredDropdownApps.length === 0 ? (
                <Text style={styles.dropdownEmptyText}>
                  No matching apps found.
                </Text>
              ) : (
                filteredDropdownApps.map((app) => {
                  const active = app.packageName === effectiveRulePkg;
                  return (
                    <Pressable
                      key={app.packageName}
                      onPress={() => {
                        setSelectedRuleAppPkg(app.packageName);
                        setAppDropdownOpen(false);
                        setAppSearchQuery('');
                      }}
                      style={[
                        styles.dropdownItem,
                        active && styles.dropdownItemActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.dropdownItemTitle,
                          active && styles.dropdownItemTitleActive,
                        ]}
                        numberOfLines={1}
                      >
                        {app.appName}
                      </Text>
                      <Text style={styles.dropdownItemPkg} numberOfLines={1}>
                        {app.packageName}
                      </Text>
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>

      <ThemedConfirmModal
        visible={confirmAction != null}
        title={confirmAction?.title || ''}
        message={confirmAction?.message || ''}
        confirmLabel={confirmAction?.confirmLabel || 'Confirm'}
        destructive
        onCancel={() => setConfirmAction(null)}
        onConfirm={async () => {
          const action = confirmAction;
          setConfirmAction(null);
          if (action?.type === 'clearHistory') {
            await onClearHistory();
          } else if (action?.type === 'resetAll') {
            await onResetAppData();
            onClose();
          }
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: PASTEL_THEME.bg,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    borderColor: PASTEL_THEME.border,
    padding: 20,
    height: '88%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
    color: PASTEL_THEME.textPrimary,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  versionPill: {
    backgroundColor: PASTEL_THEME.surfaceAlt,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  versionPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: PASTEL_THEME.textSecondary,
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
  pinHintText: {
    fontSize: 13,
    lineHeight: 19,
    color: PASTEL_THEME.textSecondary,
    marginBottom: 10,
  },
  permHeaderRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  permHeaderPill: {
    flex: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permHeaderEnabled: {
    backgroundColor: PASTEL_THEME.mintSoft,
    borderColor: PASTEL_THEME.mint,
  },
  permHeaderDisabled: {
    backgroundColor: PASTEL_THEME.dangerBg,
    borderColor: PASTEL_THEME.dangerBorder,
  },
  permHeaderPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  permHeaderTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  permHeaderTitleEnabled: {
    color: PASTEL_THEME.mintDeep,
  },
  permHeaderTitleDisabled: {
    color: PASTEL_THEME.danger,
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: PASTEL_THEME.surface,
    borderRadius: 16,
    paddingHorizontal: 15,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
    marginBottom: 8,
    gap: 10,
  },
  ruleCheckBtn: {
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ruleCheckCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: PASTEL_THEME.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ruleCheckCircleActive: {
    backgroundColor: PASTEL_THEME.mintDeep,
    borderColor: PASTEL_THEME.mintDeep,
  },
  ruleMeta: {
    flex: 1,
    gap: 3,
  },
  ruleMetaDisabled: {
    opacity: 0.45,
  },
  ruleTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
    color: PASTEL_THEME.textPrimary,
  },
  ruleDetail: {
    fontSize: 13,
    color: PASTEL_THEME.textSecondary,
  },
  ruleRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ruleIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: PASTEL_THEME.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ruleDeleteBtn: {
    backgroundColor: PASTEL_THEME.dangerBg,
  },
  ruleIconBtnPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.94 }],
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
  ruleModalSheet: {
    backgroundColor: PASTEL_THEME.bg,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    borderColor: PASTEL_THEME.border,
    padding: 18,
    maxHeight: '88%',
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: PASTEL_THEME.surface,
    borderWidth: 1,
    borderColor: PASTEL_THEME.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    gap: 10,
  },
  dropdownTriggerOpen: {
    borderColor: PASTEL_THEME.ink,
  },
  dropdownTriggerTextWrap: {
    flex: 1,
  },
  dropdownTriggerText: {
    fontSize: 14,
    fontWeight: '700',
    color: PASTEL_THEME.textPrimary,
  },
  dropdownTriggerSub: {
    fontSize: 11,
    color: PASTEL_THEME.textMuted,
    marginTop: 1,
  },
  dropdownChevronWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: PASTEL_THEME.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownModalRoot: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.01)',
  },
  dropdownPanel: {
    position: 'absolute',
    backgroundColor: PASTEL_THEME.surface,
    borderWidth: 1,
    borderColor: PASTEL_THEME.borderStrong,
    borderRadius: 14,
    padding: 10,
    elevation: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
  },
  dropdownSearchInput: {
    backgroundColor: PASTEL_THEME.bg,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: PASTEL_THEME.textPrimary,
    marginBottom: 8,
  },
  dropdownList: {
    flexGrow: 0,
  },
  dropdownEmptyText: {
    fontSize: 12,
    color: PASTEL_THEME.textMuted,
    textAlign: 'center',
    paddingVertical: 14,
  },
  dropdownItem: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    marginBottom: 4,
  },
  dropdownItemActive: {
    backgroundColor: PASTEL_THEME.mintSoft,
  },
  dropdownItemTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: PASTEL_THEME.textPrimary,
  },
  dropdownItemTitleActive: {
    color: PASTEL_THEME.mintDeep,
  },
  dropdownItemPkg: {
    fontSize: 11,
    color: PASTEL_THEME.textMuted,
  },
  extractorWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  extractorChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PASTEL_THEME.surface,
    borderWidth: 1,
    borderColor: PASTEL_THEME.borderStrong,
    borderRadius: 999,
    paddingLeft: 12,
    paddingRight: 10,
    paddingVertical: 6,
    gap: 6,
  },
  extractorChipActive: {
    backgroundColor: PASTEL_THEME.ink,
    borderColor: PASTEL_THEME.ink,
  },
  extractorSelectTap: {
    paddingVertical: 1,
  },
  extractorChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: PASTEL_THEME.textSecondary,
  },
  extractorChipTextActive: {
    color: PASTEL_THEME.surface,
  },
  extractorRemoveBtn: {
    paddingHorizontal: 2,
  },
  extractorRemoveText: {
    fontSize: 11,
    fontWeight: '800',
    color: PASTEL_THEME.textMuted,
  },
  customExtractorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  customExtractorInput: {
    flex: 1,
    backgroundColor: PASTEL_THEME.surface,
    borderWidth: 1,
    borderColor: PASTEL_THEME.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: PASTEL_THEME.textPrimary,
  },
  customExtractorAddBtn: {
    backgroundColor: PASTEL_THEME.butter,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  customExtractorAddText: {
    fontSize: 12,
    fontWeight: '800',
    color: PASTEL_THEME.butterInk,
  },
  popupFooterActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  cancelPopupBtn: {
    flex: 1,
    backgroundColor: PASTEL_THEME.surfaceAlt,
    borderWidth: 1,
    borderColor: PASTEL_THEME.borderStrong,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  cancelPopupText: {
    fontSize: 14,
    fontWeight: '700',
    color: PASTEL_THEME.textSecondary,
  },
  savePopupBtn: {
    flex: 1.3,
    backgroundColor: PASTEL_THEME.ink,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  savePopupText: {
    fontSize: 14,
    fontWeight: '800',
    color: PASTEL_THEME.surface,
  },
  backupInfoCard: {
    backgroundColor: PASTEL_THEME.surface,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
    marginBottom: 12,
  },
  backupHintText: {
    fontSize: 13,
    lineHeight: 19,
    color: PASTEL_THEME.textSecondary,
    marginBottom: 6,
  },
  backupSubHint: {
    fontSize: 12,
    lineHeight: 17,
    color: PASTEL_THEME.textMuted,
  },
  backupFootnote: {
    fontSize: 12,
    lineHeight: 17,
    color: PASTEL_THEME.textMuted,
    textAlign: 'center',
    marginTop: 4,
  },
  btnPressed: {
    opacity: 0.85,
  },
});
