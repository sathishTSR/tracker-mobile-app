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
import { formatINR, RULE_PRESETS } from '../constants/categories';
import {
  FULL_SCREEN_BOTTOM_PADDING,
  FULL_SCREEN_TOP_PADDING,
  useAppTheme,
  useThemedStyles,
} from '../constants/theme';
import { triggerLayoutEase } from '../utils/animations';
import { createUniqueId, formatFullTimestamp } from '../utils/formatters';
import { scrollInputIntoView, useKeyboardHeight } from '../utils/keyboard';
import { CategoryManagerSection } from './CategoryManagerSection';
import { CloseButton } from './CloseButton';
import { CheckIcon, ChevronIcon, PencilIcon, TrashIcon } from './Icons';
import { PopupHelperSection } from './PopupHelperSection';
import { SmoothBottomSheetModal } from './SmoothBottomSheetModal';
import { ThemedConfirmModal } from './ThemedConfirmModal';

const SECTION_TITLES = {
  general: 'General',
  rules: 'Rules',
  categories: 'Categories',
  popup: 'Popup',
  backup: 'Backup',
};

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
  categories,
  recentNotifications = [],
  listenerEnabled,
  overlayEnabled,
  pinEnabled,
  onClose,
  onOpenListenerSettings,
  onOpenOverlaySettings,
  onOpenAppInfoSettings,
  onOpenInstructions,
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
  onSaveCategories,
  onResetCategories,
}) {
  const { theme, mode, setMode } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const [activeSection, setActiveSection] = useState(null);
  const [prevVisible, setPrevVisible] = useState(visible);

  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      setActiveSection(null);
    }
  }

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
  const [sourceNotificationRef, setSourceNotificationRef] = useState(null);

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
      return apps.filter(
        (a) =>
          allowedPackages.includes(a.packageName) ||
          a.packageName === selectedRuleAppPkg
      );
    }
    return apps;
  }, [apps, allowedPackages, selectedRuleAppPkg]);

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
    selectedRuleAppPkg ||
    selectableApps[0]?.packageName ||
    apps[0]?.packageName ||
    '';

  const selectedAppObj = useMemo(() => {
    const found =
      selectableApps.find((a) => a.packageName === effectiveRulePkg) ||
      appsByPackage.get(effectiveRulePkg);
    if (found) {
      return found;
    }
    if (
      sourceNotificationRef?.packageName &&
      sourceNotificationRef.packageName === effectiveRulePkg
    ) {
      return {
        appName: sourceNotificationRef.appName,
        packageName: sourceNotificationRef.packageName,
      };
    }
    return effectiveRulePkg
      ? { appName: effectiveRulePkg, packageName: effectiveRulePkg }
      : null;
  }, [selectableApps, appsByPackage, effectiveRulePkg, sourceNotificationRef]);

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
    setSelectedRuleAppPkg(allowedPackages[0] || apps[0]?.packageName || '');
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
    setSourceNotificationRef(null);
  };

  const handleOpenNewRule = () => {
    resetRuleForm();
    setRuleEditorVisible(true);
  };

  const applyNotificationToRuleForm = (notif) => {
    const pkg = String(notif?.packageName || '').trim();
    if (pkg) {
      setSelectedRuleAppPkg(pkg);
    }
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
    setSourceNotificationRef({
      appName: String(notif?.appName || pkg || 'App').trim(),
      packageName: pkg,
      sender: String(notif?.title || '').trim(),
      message: String(notif?.text || notif?.subText || '').trim(),
      detectedAmount: notif?.detectedAmount,
    });
  };

  const handleCreateRuleFromNotification = (notif) => {
    setEditingRuleId(null);
    applyNotificationToRuleForm(notif);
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
    setSourceNotificationRef(null);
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

  const handleCloseSettings = () => {
    onClose?.();
  };

  const handleBackToMenu = () => {
    triggerLayoutEase();
    setActiveSection(null);
  };

  const handleSelectSection = (key) => {
    if (key === 'instructions') {
      onOpenInstructions?.();
      return;
    }
    triggerLayoutEase();
    setActiveSection(key);
  };

  const menuItems = [
    {
      key: 'general',
      label: 'General',
      subtitle: pinEnabled
        ? 'Appearance theme, App PIN & data controls'
        : 'Appearance theme, optional PIN & data controls',
    },
    {
      key: 'rules',
      label: 'Rules',
      subtitle: 'Permissions, keyword matching & recent alerts',
    },
    {
      key: 'categories',
      label: 'Categories',
      subtitle: 'Create & customize spend categories',
    },
    {
      key: 'popup',
      label: 'Popup',
      subtitle: 'Position & stay duration for notification alerts',
    },
    {
      key: 'backup',
      label: 'Backup',
      subtitle: 'Export or import your SQLite vault backup',
    },
    {
      key: 'instructions',
      label: 'Instructions',
      subtitle: 'Visual setup guide & restricted settings help',
    },
  ];

  return (
    <>
      <SmoothBottomSheetModal
        visible={visible}
        onClose={() => {
          if (activeSection) {
            handleBackToMenu();
          } else {
            handleCloseSettings();
          }
        }}
        fullScreen
        sheetStyle={styles.sheet}
      >
        <View style={styles.header}>
          {activeSection ? (
            <Pressable
              onPress={handleBackToMenu}
              style={({ pressed }) => [
                styles.backHeaderBtn,
                pressed && styles.btnPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Back to Settings"
            >
              <ChevronIcon
                direction="left"
                size={18}
                color={theme.textPrimary}
              />
              <Text style={styles.title}>
                {SECTION_TITLES[activeSection] || 'Settings'}
              </Text>
            </Pressable>
          ) : (
            <View style={styles.headerTitleRow}>
              <Text style={styles.title}>Settings</Text>
              <View style={styles.versionPill}>
                <Text style={styles.versionPillText}>alpha 1.0.0</Text>
              </View>
            </View>
          )}
          <CloseButton onPress={handleCloseSettings} />
        </View>

        {!activeSection ? (
          <ScrollView
            style={styles.flexBody}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.menuListContainer}
          >
            {menuItems.map((item) => (
              <Pressable
                key={item.key}
                onPress={() => handleSelectSection(item.key)}
                style={({ pressed }) => [
                  styles.menuRow,
                  pressed && styles.menuRowPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={item.label}
              >
                <View style={styles.menuRowTextCol}>
                  <Text style={styles.menuRowTitle}>{item.label}</Text>
                  <Text style={styles.menuRowSubtitle} numberOfLines={1}>
                    {item.subtitle}
                  </Text>
                </View>
                <ChevronIcon
                  direction="right"
                  size={16}
                  color={theme.textMuted}
                />
              </Pressable>
            ))}
          </ScrollView>
        ) : activeSection === 'rules' ? (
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

            {!listenerEnabled || !overlayEnabled ? (
              <View style={styles.restrictedHelperCard}>
                <View style={styles.restrictedHelperTextWrap}>
                  <Text style={styles.restrictedHelperTitle}>
                    Restricted Setting Blocked?
                  </Text>
                  <Text style={styles.restrictedHelperBody}>
                    For sideloaded APKs: open App Info → tap ⋮ (top right) → Allow restricted settings.
                  </Text>
                </View>
                <Pressable
                  onPress={onOpenAppInfoSettings}
                  style={({ pressed }) => [
                    styles.restrictedHelperBtn,
                    pressed && styles.btnPressed,
                  ]}
                >
                  <Text style={styles.restrictedHelperBtnText}>App Info</Text>
                </Pressable>
              </View>
            ) : null}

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
                            <CheckIcon color={theme.onMintDeep} size={12} />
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
                            color={theme.textSecondary}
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
                          <TrashIcon color={theme.danger} size={15} />
                        </Pressable>
                      </View>
                    </View>
                  );
                })
              )}

              <View style={styles.recentNotifsSection}>
                <View style={styles.missedHeaderRow}>
                  <Text style={styles.sectionHeading}>
                    Recent Notifications (Last 10)
                  </Text>
                </View>
                <Text style={styles.recentNotifsHint}>
                  Shows the latest 10 notifications from any app (older alerts are removed automatically). Tap any card to select its app and write a rule.
                </Text>

                {recentNotifications.length === 0 ? (
                  <Text style={styles.emptyRulesText}>
                    No recent notifications captured yet. New notifications will appear here automatically.
                  </Text>
                ) : (
                  recentNotifications.slice(0, 10).map((notif) => {
                    const appLabel =
                      notif.appName || notif.packageName || 'Notification';
                    const senderText = String(notif.title || '').trim();
                    const bodyText =
                      String(notif.text || notif.subText || '').trim() ||
                      '(No message body)';
                    return (
                      <Pressable
                        key={notif.id}
                        onPress={() => handleCreateRuleFromNotification(notif)}
                        style={({ pressed }) => [
                          styles.recentNotifCard,
                          pressed && styles.btnPressed,
                        ]}
                      >
                        <View style={styles.recentNotifTop}>
                          <View style={styles.recentNotifMeta}>
                            <Text style={styles.recentNotifApp} numberOfLines={1}>
                              App: {appLabel}
                            </Text>
                            <Text style={styles.recentNotifTime}>
                              {formatFullTimestamp(notif.postTime)}
                            </Text>
                          </View>
                          <View style={styles.recentNotifRight}>
                            {notif.detectedAmount != null ? (
                              <Text style={styles.recentNotifAmount}>
                                {formatINR(notif.detectedAmount)}
                              </Text>
                            ) : null}
                            <View style={styles.useNotifPill}>
                              <Text style={styles.useNotifPillText}>+ Rule</Text>
                            </View>
                          </View>
                        </View>
                        {senderText ? (
                          <Text style={styles.recentNotifTitle} numberOfLines={1}>
                            Sender: {senderText}
                          </Text>
                        ) : null}
                        <Text style={styles.recentNotifBody} numberOfLines={3}>
                          Message: {bodyText}
                        </Text>
                      </Pressable>
                    );
                  })
                )}
              </View>
            </ScrollView>
          </View>
        ) : activeSection === 'categories' ? (
          <CategoryManagerSection
            categories={categories}
            onSaveCategories={onSaveCategories}
            onResetCategories={onResetCategories}
          />
        ) : activeSection === 'popup' ? (
          <PopupHelperSection
            overlayEnabled={overlayEnabled}
            onOpenOverlaySettings={onOpenOverlaySettings}
            onOpenAppInfoSettings={onOpenAppInfoSettings}
          />
        ) : activeSection === 'backup' ? (
          <ScrollView
            style={styles.flexBody}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 20 }}
          >
            <View style={styles.backupInfoCard}>
              <Text style={styles.sectionHeading}>Data Migration & Backup</Text>
              <Text style={styles.backupHintText}>
                Export or restore all expenses, splits, notification history, monitored apps, keyword rules, custom categories, popup settings, and extractors as a versioned JSON backup.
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
                <ActivityIndicator color={theme.onInk} />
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
                <ActivityIndicator color={theme.ink} />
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
            <View style={styles.appearanceSection}>
              <Text style={styles.sectionHeading}>Appearance</Text>
              <View style={styles.appearanceRow}>
                {[
                  { key: 'system', label: 'System' },
                  { key: 'light', label: 'Light' },
                  { key: 'dark', label: 'Dark' },
                ].map((opt) => {
                  const selected = mode === opt.key;
                  return (
                    <Pressable
                      key={opt.key}
                      onPress={() => setMode(opt.key)}
                      style={({ pressed }) => [
                        styles.appearancePill,
                        selected && styles.appearancePillActive,
                        pressed && styles.btnPressed,
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`Theme ${opt.label}`}
                    >
                      <Text
                        style={[
                          styles.appearancePillText,
                          selected && styles.appearancePillTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.divider} />

            {pinEnabled ? (
              <>
                <Text style={styles.sectionHeading}>Change App PIN</Text>
                <TextInput
                  value={currentPin}
                  onChangeText={setCurrentPin}
                  onFocus={(e) => scrollInputIntoView(pinScrollRef, e)}
                  placeholder="Current PIN or passphrase"
                  placeholderTextColor={theme.textMuted}
                  secureTextEntry
                  autoCapitalize="none"
                  style={styles.input}
                />
                <TextInput
                  value={newPin}
                  onChangeText={setNewPin}
                  onFocus={(e) => scrollInputIntoView(pinScrollRef, e)}
                  placeholder="New PIN or passphrase (min 4 chars)"
                  placeholderTextColor={theme.textMuted}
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
                    <ActivityIndicator color={theme.onInk} />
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
                  placeholderTextColor={theme.textMuted}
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
                    handleCloseSettings();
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
                  placeholderTextColor={theme.textMuted}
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
                  placeholderTextColor={theme.textMuted}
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
                    <ActivityIndicator color={theme.onInk} />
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

      {/* Rule Editor Page */}
      <SmoothBottomSheetModal
        visible={ruleEditorVisible}
        onClose={handleCancelRuleEditor}
        fullScreen
        sheetStyle={styles.sheet}
      >
        <View style={styles.header}>
          <Pressable
            onPress={handleCancelRuleEditor}
            style={({ pressed }) => [
              styles.backHeaderBtn,
              pressed && styles.btnPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Back to Rules"
          >
            <ChevronIcon
              direction="left"
              size={18}
              color={theme.textPrimary}
            />
            <Text style={styles.title}>
              {editingRuleId ? 'Edit Rule' : 'New Rule'}
            </Text>
          </Pressable>
          <CloseButton onPress={handleCancelRuleEditor} />
        </View>

        <ScrollView
          ref={ruleEditorScrollRef}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 12 }}
        >
          {sourceNotificationRef ? (
            <View style={styles.notifRefBox}>
              <View style={styles.notifRefHeader}>
                <Text style={styles.notifRefApp}>
                  App: {sourceNotificationRef.appName}
                </Text>
                {sourceNotificationRef.detectedAmount != null ? (
                  <Text style={styles.recentNotifAmount}>
                    {formatINR(sourceNotificationRef.detectedAmount)}
                  </Text>
                ) : null}
              </View>
              {sourceNotificationRef.sender ? (
                <Text style={styles.notifRefTitle}>
                  Sender: {sourceNotificationRef.sender}
                </Text>
              ) : null}
              {sourceNotificationRef.message ? (
                <Text style={styles.notifRefBody} numberOfLines={4}>
                  Message: {sourceNotificationRef.message}
                </Text>
              ) : null}
            </View>
          ) : null}

          {recentNotifications.length > 0 ? (
            <>
              <Text style={styles.label}>
                Fill from Recent Notification (Last 10)
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.recentRefStrip}
              >
                {recentNotifications.slice(0, 10).map((notif) => {
                  const chipTitle =
                    notif.title || notif.appName || 'Notification';
                  return (
                    <Pressable
                      key={notif.id}
                      onPress={() => applyNotificationToRuleForm(notif)}
                      style={styles.presetPill}
                    >
                      <Text style={styles.presetText} numberOfLines={1}>
                        {chipTitle.slice(0, 26)}
                        {chipTitle.length > 26 ? '…' : ''}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          ) : null}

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
                    ? theme.ink
                    : theme.textSecondary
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
            placeholderTextColor={theme.textMuted}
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
              placeholderTextColor={theme.textMuted}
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
            placeholderTextColor={theme.textMuted}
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
              placeholderTextColor={theme.textMuted}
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
              trackColor={{ false: theme.borderStrong, true: theme.mintDeep }}
              thumbColor="#FFFFFF"
            />
          </View>
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>Track Silent Notifications</Text>
            <Switch
              value={includeSilent}
              onValueChange={setIncludeSilent}
              trackColor={{ false: theme.borderStrong, true: theme.mintDeep }}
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
              placeholderTextColor={theme.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.dropdownSearchInput}
            />
            {!listenerEnabled || !overlayEnabled ? (
              <View style={styles.restrictedHelperCard}>
                <View style={styles.restrictedHelperTextWrap}>
                  <Text style={styles.restrictedHelperTitle}>
                    Restricted Setting Blocked?
                  </Text>
                  <Text style={styles.restrictedHelperBody}>
                    For sideloaded APKs: open App Info → tap ⋮ (top right) → Allow restricted settings.
                  </Text>
                </View>
                <Pressable
                  onPress={onOpenAppInfoSettings}
                  style={({ pressed }) => [
                    styles.restrictedHelperBtn,
                    pressed && styles.btnPressed,
                  ]}
                >
                  <Text style={styles.restrictedHelperBtnText}>App Info</Text>
                </Pressable>
              </View>
            ) : null}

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

              <View style={styles.recentNotifsSection}>
                <View style={styles.missedHeaderRow}>
                  <Text style={styles.sectionHeading}>
                    Recent Notifications (Last 10)
                  </Text>
                </View>
                <Text style={styles.recentNotifsHint}>
                  Shows the latest 10 notifications from any app (older alerts are removed automatically). Tap any card to select its app and write a rule.
                </Text>

                {recentNotifications.length === 0 ? (
                  <Text style={styles.emptyRulesText}>
                    No recent notifications captured yet. New notifications will appear here automatically.
                  </Text>
                ) : (
                  recentNotifications.slice(0, 10).map((notif) => {
                    const appLabel =
                      notif.appName || notif.packageName || 'Notification';
                    const senderText = String(notif.title || '').trim();
                    const bodyText =
                      String(notif.text || notif.subText || '').trim() ||
                      '(No message body)';
                    return (
                      <Pressable
                        key={notif.id}
                        onPress={() => handleCreateRuleFromNotification(notif)}
                        style={({ pressed }) => [
                          styles.recentNotifCard,
                          pressed && styles.btnPressed,
                        ]}
                      >
                        <View style={styles.recentNotifTop}>
                          <View style={styles.recentNotifMeta}>
                            <Text style={styles.recentNotifApp} numberOfLines={1}>
                              App: {appLabel}
                            </Text>
                            <Text style={styles.recentNotifTime}>
                              {formatFullTimestamp(notif.postTime)}
                            </Text>
                          </View>
                          <View style={styles.recentNotifRight}>
                            {notif.detectedAmount != null ? (
                              <Text style={styles.recentNotifAmount}>
                                {formatINR(notif.detectedAmount)}
                              </Text>
                            ) : null}
                            <View style={styles.useNotifPill}>
                              <Text style={styles.useNotifPillText}>+ Rule</Text>
                            </View>
                          </View>
                        </View>
                        {senderText ? (
                          <Text style={styles.recentNotifTitle} numberOfLines={1}>
                            Sender: {senderText}
                          </Text>
                        ) : null}
                        <Text style={styles.recentNotifBody} numberOfLines={3}>
                          Message: {bodyText}
                        </Text>
                      </Pressable>
                    );
                  })
                )}
              </View>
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
            handleCloseSettings();
          }
        }}
      />
    </>
  );
}

const createStyles = (theme) => StyleSheet.create({
  sheet: {
    flex: 1,
    backgroundColor: theme.bg,
    paddingHorizontal: 18,
    paddingTop: FULL_SCREEN_TOP_PADDING,
    paddingBottom: FULL_SCREEN_BOTTOM_PADDING,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
    color: theme.textPrimary,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingRight: 10,
  },
  versionPill: {
    backgroundColor: theme.surfaceAlt,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  versionPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.textSecondary,
  },
  menuListContainer: {
    paddingTop: 4,
    paddingBottom: 24,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 18,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
  },
  menuRowPressed: {
    opacity: 0.65,
  },
  menuRowTextCol: {
    flex: 1,
    paddingRight: 12,
  },
  menuRowTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: theme.textPrimary,
    letterSpacing: -0.2,
  },
  menuRowSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    color: theme.textMuted,
    marginTop: 3,
  },
  flexBody: {
    flex: 1,
  },
  appearanceSection: {
    paddingTop: 2,
    gap: 6,
  },
  appearanceRow: {
    flexDirection: 'row',
    backgroundColor: theme.surfaceAlt,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  appearancePill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appearancePillActive: {
    backgroundColor: theme.ink,
  },
  appearancePillText: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.textSecondary,
  },
  appearancePillTextActive: {
    color: theme.onInk,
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
    color: theme.textPrimary,
    marginBottom: 6,
  },
  pinHintText: {
    fontSize: 13,
    lineHeight: 19,
    color: theme.textSecondary,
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
    backgroundColor: theme.mintSoft,
    borderColor: theme.mint,
  },
  permHeaderDisabled: {
    backgroundColor: theme.dangerBg,
    borderColor: theme.dangerBorder,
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
    color: theme.mintDeep,
  },
  permHeaderTitleDisabled: {
    color: theme.danger,
  },
  addRuleToggle: {
    backgroundColor: theme.butter,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  addRuleToggleText: {
    fontSize: 12,
    fontWeight: '800',
    color: theme.onPastel,
  },
  ruleFormCard: {
    backgroundColor: theme.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: theme.border,
    marginBottom: 14,
  },
  appSelectScroll: {
    marginBottom: 10,
  },
  appChip: {
    backgroundColor: theme.bg,
    borderWidth: 1,
    borderColor: theme.borderStrong,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    marginRight: 6,
  },
  appChipActive: {
    backgroundColor: theme.mint,
    borderColor: theme.mint,
  },
  appChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.textSecondary,
  },
  appChipTextActive: {
    color: theme.ink,
    fontWeight: '800',
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  presetPill: {
    backgroundColor: theme.butterSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  presetText: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.butterInk,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.textSecondary,
    marginBottom: 5,
  },
  input: {
    backgroundColor: theme.bg,
    borderWidth: 1,
    borderColor: theme.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: theme.textPrimary,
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
    backgroundColor: theme.surfaceAlt,
    alignItems: 'center',
  },
  modeBtnActive: {
    backgroundColor: theme.ink,
  },
  modeBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.textSecondary,
  },
  modeBtnTextActive: {
    color: theme.onInk,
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
    color: theme.textPrimary,
  },
  emptyRulesText: {
    fontSize: 13,
    color: theme.textSecondary,
    textAlign: 'center',
    paddingVertical: 20,
  },
  ruleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.surface,
    borderRadius: 16,
    paddingHorizontal: 15,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: theme.border,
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
    borderColor: theme.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ruleCheckCircleActive: {
    backgroundColor: theme.mintDeep,
    borderColor: theme.mintDeep,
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
    color: theme.textPrimary,
  },
  ruleDetail: {
    fontSize: 13,
    color: theme.textSecondary,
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
    backgroundColor: theme.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ruleDeleteBtn: {
    backgroundColor: theme.dangerBg,
  },
  ruleIconBtnPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.94 }],
  },
  errorText: {
    fontSize: 13,
    color: theme.danger,
    marginBottom: 8,
  },
  successText: {
    fontSize: 13,
    color: theme.mintDeep,
    marginBottom: 8,
  },
  primaryBtn: {
    backgroundColor: theme.ink,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: theme.onInk,
    fontSize: 14,
    fontWeight: '800',
  },
  divider: {
    height: 1,
    backgroundColor: theme.border,
    marginVertical: 16,
  },
  secondaryBtn: {
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  secondaryBtnText: {
    color: theme.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  dangerBtn: {
    backgroundColor: theme.dangerBg,
    borderWidth: 1,
    borderColor: theme.dangerBorder,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  dangerBtnText: {
    color: theme.danger,
    fontSize: 14,
    fontWeight: '800',
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    gap: 10,
  },
  dropdownTriggerOpen: {
    borderColor: theme.ink,
  },
  dropdownTriggerTextWrap: {
    flex: 1,
  },
  dropdownTriggerText: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.textPrimary,
  },
  dropdownTriggerSub: {
    fontSize: 11,
    color: theme.textMuted,
    marginTop: 1,
  },
  dropdownChevronWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: theme.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownModalRoot: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.01)',
  },
  dropdownPanel: {
    position: 'absolute',
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.borderStrong,
    borderRadius: 14,
    padding: 10,
    elevation: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
  },
  dropdownSearchInput: {
    backgroundColor: theme.bg,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: theme.textPrimary,
    marginBottom: 8,
  },
  dropdownList: {
    flexGrow: 0,
  },
  dropdownEmptyText: {
    fontSize: 12,
    color: theme.textMuted,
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
    backgroundColor: theme.mintSoft,
  },
  dropdownItemTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.textPrimary,
  },
  dropdownItemTitleActive: {
    color: theme.mintDeep,
  },
  dropdownItemPkg: {
    fontSize: 11,
    color: theme.textMuted,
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
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.borderStrong,
    borderRadius: 999,
    paddingLeft: 12,
    paddingRight: 10,
    paddingVertical: 6,
    gap: 6,
  },
  extractorChipActive: {
    backgroundColor: theme.ink,
    borderColor: theme.ink,
  },
  extractorSelectTap: {
    paddingVertical: 1,
  },
  extractorChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.textSecondary,
  },
  extractorChipTextActive: {
    color: theme.onInk,
  },
  extractorRemoveBtn: {
    paddingHorizontal: 2,
  },
  extractorRemoveText: {
    fontSize: 11,
    fontWeight: '800',
    color: theme.textMuted,
  },
  customExtractorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  customExtractorInput: {
    flex: 1,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: theme.textPrimary,
  },
  customExtractorAddBtn: {
    backgroundColor: theme.butter,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  customExtractorAddText: {
    fontSize: 12,
    fontWeight: '800',
    color: theme.onPastel,
  },
  popupFooterActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  cancelPopupBtn: {
    flex: 1,
    backgroundColor: theme.surfaceAlt,
    borderWidth: 1,
    borderColor: theme.borderStrong,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  cancelPopupText: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.textSecondary,
  },
  savePopupBtn: {
    flex: 1.3,
    backgroundColor: theme.ink,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  savePopupText: {
    fontSize: 14,
    fontWeight: '800',
    color: theme.onInk,
  },
  backupInfoCard: {
    backgroundColor: theme.surface,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: theme.border,
    marginBottom: 12,
  },
  backupHintText: {
    fontSize: 13,
    lineHeight: 19,
    color: theme.textSecondary,
    marginBottom: 6,
  },
  backupSubHint: {
    fontSize: 12,
    lineHeight: 17,
    color: theme.textMuted,
  },
  backupFootnote: {
    fontSize: 12,
    lineHeight: 17,
    color: theme.textMuted,
    textAlign: 'center',
    marginTop: 4,
  },
  btnPressed: {
    opacity: 0.85,
  },
  restrictedHelperCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.butterSoft,
    borderWidth: 1,
    borderColor: theme.butter,
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
    gap: 10,
  },
  restrictedHelperTextWrap: {
    flex: 1,
  },
  restrictedHelperTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: theme.butterInk,
    marginBottom: 2,
  },
  restrictedHelperBody: {
    fontSize: 11,
    lineHeight: 15,
    color: theme.textSecondary,
  },
  restrictedHelperBtn: {
    backgroundColor: theme.ink,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  restrictedHelperBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: theme.onInk,
  },
  recentNotifsSection: {
    marginTop: 14,
  },
  recentNotifsHint: {
    fontSize: 12,
    color: theme.textSecondary,
    marginBottom: 10,
  },
  recentNotifCard: {
    backgroundColor: theme.surface,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: theme.border,
    marginBottom: 8,
  },
  recentNotifTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  recentNotifMeta: {
    flex: 1,
  },
  recentNotifApp: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.textPrimary,
  },
  recentNotifTime: {
    fontSize: 10,
    color: theme.textMuted,
    marginTop: 1,
  },
  recentNotifRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  recentNotifAmount: {
    fontSize: 11,
    fontWeight: '800',
    color: theme.mintDeep,
    backgroundColor: theme.mintSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  useNotifPill: {
    backgroundColor: theme.butterSoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  useNotifPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: theme.butterInk,
  },
  recentNotifTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.textPrimary,
    marginBottom: 2,
  },
  recentNotifBody: {
    fontSize: 11,
    lineHeight: 16,
    color: theme.textSecondary,
  },
  notifRefBox: {
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
  },
  notifRefHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  notifRefApp: {
    fontSize: 12,
    fontWeight: '800',
    color: theme.mintDeep,
  },
  notifRefTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.textPrimary,
    marginBottom: 2,
  },
  notifRefBody: {
    fontSize: 12,
    lineHeight: 17,
    color: theme.textSecondary,
  },
  recentRefStrip: {
    gap: 8,
    paddingBottom: 12,
  },
});
