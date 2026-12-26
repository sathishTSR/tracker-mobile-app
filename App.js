import { useCallback, useEffect, useMemo, useState } from 'react';
import { Nunito_800ExtraBold, useFonts } from '@expo-google-fonts/nunito';
import { StatusBar } from 'expo-status-bar';
import {
  Animated,
  AppState,
  Easing,
  PermissionsAndroid,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  addNotificationListener,
  addVaultUpdatedListener,
  canDrawOverlays,
  changeVaultPassphrase,
  clearStoredNotifications,
  deleteEncryptedExpense,
  deleteEncryptedSplit,
  deleteStoredNotification,
  enableVaultPassphrase,
  exportAllData,
  getAllowedPackages,
  getCustomExtractors,
  getDecryptedExpenses,
  getDecryptedSplits,
  getExpenseCategories,
  getInstalledApps,
  getListeningRules,
  getPendingExpenseNotifications,
  getRecentNotifications,
  getThemeMode,
  getVaultStatus,
  hasCompletedOnboarding,
  importAllData,
  isLegacyNativeModuleOnly,
  isNotificationListenerAvailable,
  isNotificationListenerEnabled,
  lockVault,
  openAppInfoSettings,
  openExternalApp,
  openNotificationListenerSettings,
  openOverlaySettings,
  removeVaultPassphrase,
  resetExpenseCategories,
  resetVault,
  saveEncryptedExpense,
  saveEncryptedSplit,
  setAllowedPackages as saveAllowedPackages,
  setCustomExtractors as saveCustomExtractors,
  setExpenseCategories,
  setThemeMode,
  setListeningRules as saveListeningRules,
  setOnboardingCompleted,
  setupVaultPassphrase,
  setupVaultWithoutPassphrase,
  triggerTestNotification,
  unlockVault,
} from './modules/notification-listener';
import { AppSettingsModal } from './src/components/AppSettingsModal';
import { AppsModal } from './src/components/AppsModal';
import { ExpensePromptModal } from './src/components/ExpensePromptModal';
import { ExpensesTab } from './src/components/ExpensesTab';
import { AppsGridIcon, PlusIcon, SettingsIcon } from './src/components/Icons';
import { ListenersModal } from './src/components/ListenersModal';
import { OnboardingModal } from './src/components/OnboardingModal';
import { SplitsTab } from './src/components/SplitsTab';
import { VaultScreen } from './src/components/VaultScreen';
import { APP_NAME } from './src/constants/appConfig';
import { EXPENSE_CATEGORIES } from './src/constants/categories';
import {
  FONT_FAMILY,
  FULL_SCREEN_TOP_PADDING,
  ThemeProvider,
  useAppTheme,
  useThemedStyles,
} from './src/constants/theme';
import { triggerLayoutEase } from './src/utils/animations';
import {
  createUniqueId,
  mergeNotifications,
  normalizeListeningRules,
} from './src/utils/formatters';

function buildDraftFromNotification(notif) {
  return {
    amount: notif.detectedAmount || '',
    category: 'Meal',
    categories: ['Meal'],
    subcategory: 'Lunch',
    merchant: '',
    note: '',
    sourceApp: notif.appName || notif.packageName || 'Notification',
    sourceNotificationId: notif.id,
    matchedRuleName: notif.matchedRuleName || '',
    notificationTitle: notif.title || '',
    notificationSnippet: notif.text || notif.subText || '',
    spentAt: notif.postTime || Date.now(),
    isSplit: false,
    splitId: null,
  };
}

function AppContent() {
  const { theme, isDark } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const [fontsLoaded] = useFonts({
    Nunito_800ExtraBold,
  });
  const nativeAvailable = isNotificationListenerAvailable();
  const legacyNativeBuild = isLegacyNativeModuleOnly();

  const [listenerEnabled, setListenerEnabled] = useState(() =>
    nativeAvailable ? isNotificationListenerEnabled() : false
  );
  const [overlayEnabled, setOverlayEnabled] = useState(() =>
    nativeAvailable ? canDrawOverlays() : false
  );
  const [vaultStatus, setVaultStatus] = useState(() =>
    nativeAvailable
      ? getVaultStatus()
      : { configured: false, unlocked: false, pinEnabled: false, storedCount: 0 }
  );
  const [allowedPackages, setAllowedPackages] = useState(() =>
    nativeAvailable ? getAllowedPackages() : []
  );
  const [listeningRules, setListeningRules] = useState(() =>
    nativeAvailable ? normalizeListeningRules(getListeningRules()).rules : []
  );
  const [customExtractors, setCustomExtractors] = useState(() =>
    nativeAvailable ? getCustomExtractors() : []
  );
  const [categories, setCategories] = useState(() =>
    nativeAvailable ? getExpenseCategories() : EXPENSE_CATEGORIES
  );
  const [installedApps, setInstalledApps] = useState([]);
  const [loadingApps, setLoadingApps] = useState(false);
  const [pendingNotifications, setPendingNotifications] = useState([]);
  const [recentNotifications, setRecentNotifications] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [splits, setSplits] = useState([]);
  const [activeTab, setActiveTab] = useState('expenses');
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [onboardingVisible, setOnboardingVisible] = useState(false);
  const [listenersVisible, setListenersVisible] = useState(false);
  const [returnToListenersAfterPrompt, setReturnToListenersAfterPrompt] =
    useState(false);
  const [appsModalVisible, setAppsModalVisible] = useState(false);
  const [expenseDraft, setExpenseDraft] = useState(null);
  const [tabBarWidth, setTabBarWidth] = useState(0);
  const [tabIndicatorX] = useState(() => new Animated.Value(0));
  const [tabContentAnim] = useState(() => new Animated.Value(1));

  const tabKeys = useMemo(() => ['expenses', 'splits'], []);

  useEffect(() => {
    const index = Math.max(0, tabKeys.indexOf(activeTab));
    if (tabBarWidth > 0) {
      const slotWidth = (tabBarWidth - 8) / tabKeys.length;
      Animated.timing(tabIndicatorX, {
        toValue: index * slotWidth,
        duration: 280,
        easing: Easing.bezier(0.22, 1, 0.36, 1),
        useNativeDriver: true,
      }).start();
    }

    tabContentAnim.setValue(0);
    Animated.timing(tabContentAnim, {
      toValue: 1,
      duration: 280,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
      useNativeDriver: true,
    }).start();
  }, [activeTab, tabBarWidth, tabKeys, tabIndicatorX, tabContentAnim]);

  const appsByPackage = useMemo(() => {
    const map = new Map();
    for (const app of installedApps) {
      map.set(app.packageName, app);
    }
    return map;
  }, [installedApps]);

  const requestPostNotificationsIfNeeded = useCallback(async () => {
    if (Platform.OS !== 'android' || Platform.Version < 33) {
      return;
    }
    try {
      await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
      );
    } catch {
      // Non-fatal
    }
  }, []);

  const loadApps = useCallback(async () => {
    if (!nativeAvailable) {
      return;
    }
    setLoadingApps(true);
    try {
      const list = await getInstalledApps();
      setInstalledApps(Array.isArray(list) ? list : []);
    } finally {
      setLoadingApps(false);
    }
  }, [nativeAvailable]);

  const loadUnlockedData = useCallback(async () => {
    if (!nativeAvailable) {
      return { pendingCount: 0 };
    }
    const [pendingItems, recentItems, expenseItems, splitItems] =
      await Promise.all([
        getPendingExpenseNotifications(),
        getRecentNotifications(10),
        getDecryptedExpenses({ limit: 5000, offset: 0 }),
        getDecryptedSplits({ limit: 1000, offset: 0 }),
      ]);

    const validPending = Array.isArray(pendingItems) ? pendingItems : [];
    setPendingNotifications(validPending);
    setRecentNotifications(Array.isArray(recentItems) ? recentItems : []);
    setExpenses(Array.isArray(expenseItems) ? expenseItems : []);
    setSplits(Array.isArray(splitItems) ? splitItems : []);

    if (validPending.length > 0 && !canDrawOverlays()) {
      setExpenseDraft((current) =>
        current || buildDraftFromNotification(validPending[0])
      );
    }

    return { pendingCount: validPending.length };
  }, [nativeAvailable]);

  const syncAllState = useCallback(async () => {
    if (!nativeAvailable) {
      return;
    }
    setListenerEnabled(isNotificationListenerEnabled());
    setOverlayEnabled(canDrawOverlays());
    setAllowedPackages(getAllowedPackages());
    setCustomExtractors(getCustomExtractors());
    setCategories(getExpenseCategories());
    const normalizedRules = normalizeListeningRules(getListeningRules());
    if (normalizedRules.changed) {
      saveListeningRules(normalizedRules.rules);
    }
    setListeningRules(normalizedRules.rules);
    const status = getVaultStatus();
    setVaultStatus(status);
    if (status.unlocked) {
      await loadUnlockedData();
      if (!hasCompletedOnboarding()) {
        setOnboardingVisible(true);
      }
    } else {
      setPendingNotifications([]);
      setRecentNotifications([]);
      setExpenses([]);
      setSplits([]);
    }
  }, [nativeAvailable, loadUnlockedData]);

  useEffect(() => {
    if (!nativeAvailable) {
      return undefined;
    }

    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        syncAllState();
        loadApps();
      }
    });

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        syncAllState();
      }
    });

    const notifSub = addNotificationListener((event) => {
      setVaultStatus(getVaultStatus());
      if (!event || event.locked) {
        return;
      }

      if (event.expenseStatus === 'pending') {
        setPendingNotifications((prev) => mergeNotifications(prev, [event]));
        if (!canDrawOverlays()) {
          setExpenseDraft((current) =>
            current || buildDraftFromNotification(event)
          );
        }
      }
    });

    const vaultUpdatedSub = addVaultUpdatedListener(() => {
      syncAllState();
    });

    return () => {
      cancelled = true;
      appStateSub.remove();
      notifSub.remove();
      vaultUpdatedSub.remove();
    };
  }, [nativeAvailable, syncAllState, loadApps]);

  const handleSetupPin = async (passphrase) => {
    await setupVaultPassphrase(passphrase);
    await requestPostNotificationsIfNeeded();
    setVaultStatus(getVaultStatus());
    await loadUnlockedData();
    await loadApps();
    if (!hasCompletedOnboarding()) {
      setOnboardingVisible(true);
    } else if (allowedPackages.length === 0) {
      setAppsModalVisible(true);
    }
  };

  const handleSetupWithoutPin = async () => {
    await setupVaultWithoutPassphrase();
    await requestPostNotificationsIfNeeded();
    setVaultStatus(getVaultStatus());
    await loadUnlockedData();
    await loadApps();
    if (!hasCompletedOnboarding()) {
      setOnboardingVisible(true);
    } else if (allowedPackages.length === 0) {
      setAppsModalVisible(true);
    }
  };

  const handleCompleteOnboarding = () => {
    setOnboardingCompleted(true);
    setOnboardingVisible(false);
  };

  const handleTriggerDemoNotification = async () => {
    setOnboardingCompleted(true);
    setOnboardingVisible(false);
    setSettingsVisible(false);
    const demoNotif = await triggerTestNotification();
    await loadUnlockedData();
    if (demoNotif) {
      setReturnToListenersAfterPrompt(false);
      setExpenseDraft(buildDraftFromNotification(demoNotif));
    }
  };

  const handleCreatePinInSettings = async (newPassphrase) => {
    const ok = await enableVaultPassphrase(newPassphrase);
    if (ok) {
      setVaultStatus({ ...getVaultStatus(), pinEnabled: true });
    }
    return ok;
  };

  const handleRemovePinInSettings = async (currentPassphrase) => {
    const ok = await removeVaultPassphrase(currentPassphrase);
    if (ok) {
      setVaultStatus({ ...getVaultStatus(), pinEnabled: false });
    }
    return ok;
  };

  const handleUnlockApp = async (passphrase) => {
    const ok = await unlockVault(passphrase);
    if (!ok) {
      return false;
    }
    await requestPostNotificationsIfNeeded();
    setVaultStatus(getVaultStatus());
    await loadUnlockedData();
    if (installedApps.length === 0) {
      await loadApps();
    }
    return true;
  };

  const handleLockApp = () => {
    lockVault();
    setExpenseDraft(null);
    setPendingNotifications([]);
    setRecentNotifications([]);
    setExpenses([]);
    setSplits([]);
    setVaultStatus(getVaultStatus());
  };

  const handleResetAppData = async () => {
    await resetVault();
    setExpenseDraft(null);
    setPendingNotifications([]);
    setRecentNotifications([]);
    setExpenses([]);
    setSplits([]);
    setVaultStatus(getVaultStatus());
  };

  const handleExportData = async () => {
    return exportAllData();
  };

  const handleImportData = async () => {
    const result = await importAllData();
    if (result && !result.cancelled) {
      await syncAllState();
    }
    return result;
  };

  const handleSaveCategories = (nextCategories) => {
    triggerLayoutEase();
    const saved = setExpenseCategories(nextCategories);
    setCategories(saved);
  };

  const handleResetCategories = () => {
    triggerLayoutEase();
    const defaults = resetExpenseCategories();
    setCategories(defaults);
  };

  const handleTogglePackage = (packageName) => {
    triggerLayoutEase();
    setAllowedPackages((prev) => {
      const exists = prev.includes(packageName);
      const next = exists
        ? prev.filter((pkg) => pkg !== packageName)
        : [...prev, packageName];
      saveAllowedPackages(next);
      return next;
    });
  };

  const handleSaveRule = (rule, autoEnableApp) => {
    triggerLayoutEase();
    setListeningRules((prev) => {
      const exists = prev.some((r) => r.id === rule.id);
      const nextRaw = exists
        ? prev.map((r) => (r.id === rule.id ? rule : r))
        : [...prev, rule];
      const { rules: next } = normalizeListeningRules(nextRaw);
      saveListeningRules(next);
      return next;
    });

    if (autoEnableApp && rule.packageName) {
      setAllowedPackages((prev) => {
        if (prev.includes(rule.packageName)) {
          return prev;
        }
        const nextPackages = [...prev, rule.packageName];
        saveAllowedPackages(nextPackages);
        return nextPackages;
      });
    }
  };

  const handleToggleRule = (ruleId) => {
    triggerLayoutEase();
    setListeningRules((prev) => {
      const next = prev.map((r) =>
        r.id === ruleId ? { ...r, enabled: !r.enabled } : r
      );
      saveListeningRules(next);
      return next;
    });
  };

  const handleDeleteRule = (ruleId) => {
    triggerLayoutEase();
    setListeningRules((prev) => {
      const next = prev.filter((r) => r.id !== ruleId);
      saveListeningRules(next);
      return next;
    });
  };

  const handleAddCustomExtractor = (rawExtractor) => {
    const clean = String(rawExtractor || '').trim();
    if (!clean) {
      return;
    }
    const reserved = new Set([
      'all',
      'rs',
      'rs.',
      'inr',
      'inr.',
      '₹',
      'inr_symbol',
      'off',
      'none',
    ]);
    if (reserved.has(clean.toLowerCase())) {
      return;
    }
    setCustomExtractors((prev) => {
      if (prev.some((x) => x.toLowerCase() === clean.toLowerCase())) {
        return prev;
      }
      const next = [...prev, clean];
      saveCustomExtractors(next);
      return next;
    });
  };

  const handleRemoveCustomExtractor = (value) => {
    const targetLower = String(value || '').trim().toLowerCase();
    setCustomExtractors((prev) => {
      const next = prev.filter((x) => x.toLowerCase() !== targetLower);
      saveCustomExtractors(next);
      return next;
    });
  };

  const adjustSplitAmount = async (target, deltaAmount) => {
    const updatedTotal = Math.max(
      0,
      Number(((Number(target.totalAmount) || 0) + deltaAmount).toFixed(2))
    );
    const count = Math.max(target.participants?.length || 1, 1);
    const perPerson = Number((updatedTotal / count).toFixed(2));
    const updatedParticipants = (target.participants || []).map((p, idx) => ({
      ...p,
      share:
        idx === count - 1
          ? Number((updatedTotal - perPerson * (count - 1)).toFixed(2))
          : perPerson,
    }));
    const allPaid =
      updatedParticipants.length > 0 &&
      updatedParticipants.every((p) => p.paid);

    await saveEncryptedSplit({
      ...target,
      totalAmount: updatedTotal,
      participants: updatedParticipants,
      settled: deltaAmount > 0 ? false : allPaid,
    });
  };

  const handleSaveExpense = async (payload) => {
    const existingExpense = payload.id
      ? expenses.find((e) => e.id === payload.id)
      : null;
    let splitId = null;

    if (payload.isSplit && payload.splitConfig) {
      if (payload.splitConfig.mode === 'linked') {
        splitId = payload.splitConfig.splitId;
        const target = splits.find((s) => s.id === splitId);
        if (target && existingExpense) {
          const delta = payload.amount - (Number(existingExpense.amount) || 0);
          if (Math.abs(delta) > 0.001) {
            await adjustSplitAmount(target, delta);
          }
        }
      } else if (payload.splitConfig.mode === 'existing') {
        const target = splits.find(
          (s) => s.id === payload.splitConfig.splitId
        );
        if (target) {
          splitId = target.id;
          const isSameSplit = existingExpense?.splitId === target.id;
          const delta = isSameSplit
            ? payload.amount - (Number(existingExpense.amount) || 0)
            : payload.amount;
          if (Math.abs(delta) > 0.001) {
            await adjustSplitAmount(target, delta);
          }
        }
      } else {
        const allNames = [
          'You',
          ...payload.splitConfig.names.filter(
            (n) => n.toLowerCase() !== 'you'
          ),
        ];
        const perPerson = Number((payload.amount / allNames.length).toFixed(2));
        const participants = allNames.map((name, idx) => ({
          id: createUniqueId('p'),
          name,
          share:
            idx === allNames.length - 1
              ? Number(
                (payload.amount - perPerson * (allNames.length - 1)).toFixed(2)
              )
              : perPerson,
          paid: name === 'You',
        }));

        splitId = await saveEncryptedSplit({
          title:
            payload.merchant ||
            payload.note ||
            `${payload.categories?.[0] || payload.category}${payload.subcategory ? ` (${payload.subcategory})` : ''}`,
          totalAmount: payload.amount,
          paidBy: 'You',
          category: payload.categories?.[0] || payload.category,
          subcategory: payload.subcategory,
          participants,
          settled: false,
          createdAt: payload.spentAt || Date.now(),
        });
      }
    }

    if (
      existingExpense?.isSplit &&
      existingExpense?.splitId &&
      splitId !== existingExpense.splitId
    ) {
      const prevSplit = splits.find((s) => s.id === existingExpense.splitId);
      const prevAmt = Number(existingExpense.amount) || 0;
      if (prevSplit && prevAmt > 0) {
        await adjustSplitAmount(prevSplit, -prevAmt);
      }
    }

    await saveEncryptedExpense({
      id: payload.id,
      amount: payload.amount,
      category: payload.category,
      categories: payload.categories,
      subcategory: payload.subcategory,
      merchant: payload.merchant,
      note: payload.note,
      sourceApp: payload.sourceApp,
      sourceNotificationId: payload.sourceNotificationId,
      spentAt: payload.spentAt,
      isSplit: Boolean(payload.isSplit),
      splitId,
    });

    setExpenseDraft(null);
    setVaultStatus(getVaultStatus());
    const { pendingCount } = await loadUnlockedData();
    if (returnToListenersAfterPrompt) {
      setReturnToListenersAfterPrompt(false);
      if (pendingCount > 0) {
        setListenersVisible(true);
      }
    }
  };

  const handleIgnorePendingNotification = async (notificationId) => {
    triggerLayoutEase();
    await deleteStoredNotification(notificationId);
    const wasPromptingIgnored =
      expenseDraft?.sourceNotificationId === notificationId;
    if (wasPromptingIgnored) {
      setExpenseDraft(null);
    }
    setVaultStatus(getVaultStatus());
    const { pendingCount } = await loadUnlockedData();
    if (wasPromptingIgnored && returnToListenersAfterPrompt) {
      setReturnToListenersAfterPrompt(false);
      if (pendingCount > 0) {
        setListenersVisible(true);
      }
    }
  };

  const handleClearAllPending = async () => {
    triggerLayoutEase();
    await Promise.all(
      pendingNotifications.map((n) => deleteStoredNotification(n.id))
    );
    setVaultStatus(getVaultStatus());
    await loadUnlockedData();
  };

  const handleDeleteExpense = async (id) => {
    const targetExpense = expenses.find((item) => item.id === id);
    await deleteEncryptedExpense(id);
    if (targetExpense?.isSplit && targetExpense?.splitId) {
      const linkedSplit = splits.find((s) => s.id === targetExpense.splitId);
      const amt = Number(targetExpense.amount) || 0;
      if (linkedSplit && amt > 0) {
        await adjustSplitAmount(linkedSplit, -amt);
      }
    }
    setExpenses((prev) => prev.filter((item) => item.id !== id));
    setVaultStatus(getVaultStatus());
    if (targetExpense?.isSplit && targetExpense?.splitId) {
      await loadUnlockedData();
    }
  };

  const handleCreateSplit = async (splitPayload) => {
    await saveEncryptedSplit(splitPayload);
    setVaultStatus(getVaultStatus());
    await loadUnlockedData();
  };

  const handleUpdateSplit = async (splitPayload) => {
    await saveEncryptedSplit(splitPayload);
    setVaultStatus(getVaultStatus());
    await loadUnlockedData();
  };

  const handleToggleParticipantPaid = async (split, participantId) => {
    triggerLayoutEase();
    const nextParticipants = (split.participants || []).map((p) =>
      p.id === participantId ? { ...p, paid: !p.paid } : p
    );
    const allPaid =
      nextParticipants.length > 0 && nextParticipants.every((p) => p.paid);
    await saveEncryptedSplit({
      ...split,
      participants: nextParticipants,
      settled: allPaid,
    });
    await loadUnlockedData();
  };

  const handleDeleteSplit = async (id) => {
    await deleteEncryptedSplit(id);
    const affectedExpenses = expenses.filter((item) => item.splitId === id);
    if (affectedExpenses.length > 0) {
      await Promise.all(
        affectedExpenses.map((item) =>
          saveEncryptedExpense({
            ...item,
            isSplit: false,
            splitId: null,
          })
        )
      );
      setExpenses((prev) =>
        prev.map((item) =>
          item.splitId === id
            ? { ...item, isSplit: false, splitId: null }
            : item
        )
      );
    }
    setSplits((prev) => prev.filter((item) => item.id !== id));
    setVaultStatus(getVaultStatus());
  };

  const handleClearHistory = async () => {
    await clearStoredNotifications();
    setPendingNotifications([]);
    setRecentNotifications([]);
    setVaultStatus(getVaultStatus());
  };

  const openAddManualExpense = () => {
    setReturnToListenersAfterPrompt(false);
    setExpenseDraft({
      amount: '',
      category: 'Meal',
      categories: ['Meal'],
      subcategory: 'Lunch',
      merchant: '',
      note: '',
      sourceApp: 'Manual',
      sourceNotificationId: null,
      spentAt: Date.now(),
      isSplit: false,
      splitId: null,
    });
  };

  const openEditExpense = (expense) => {
    setReturnToListenersAfterPrompt(false);
    setExpenseDraft({
      expenseId: expense.id,
      amount: expense.amount,
      category: expense.category || 'Meal',
      categories:
        Array.isArray(expense.categories) && expense.categories.length > 0
          ? expense.categories
          : undefined,
      subcategory: expense.subcategory || '',
      merchant: expense.merchant || '',
      note: expense.note || '',
      sourceApp: expense.sourceApp || 'Manual',
      sourceNotificationId: expense.sourceNotificationId || null,
      spentAt: expense.spentAt || Date.now(),
      isSplit: Boolean(expense.isSplit),
      splitId: expense.splitId || null,
    });
  };

  const handleOpenListeners = () => {
    setListenersVisible(true);
  };

  const handleCloseExpensePrompt = () => {
    setExpenseDraft(null);
    if (returnToListenersAfterPrompt) {
      setReturnToListenersAfterPrompt(false);
      if (pendingNotifications.length > 0) {
        setListenersVisible(true);
      }
    }
  };

  const handleTrackFromListeners = (notif) => {
    setReturnToListenersAfterPrompt(true);
    setListenersVisible(false);
    setExpenseDraft(buildDraftFromNotification(notif));
  };

  return (
    <View style={styles.container}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <Text
            style={[
              styles.headerTitle,
              fontsLoaded ? styles.headerTitleNunito : styles.headerTitleFallback,
            ]}
            accessibilityLabel={APP_NAME}
          >
            {APP_NAME.toLowerCase() === 'pickit' ? (
              <>
                pick<Text style={styles.headerTitleAccent}>i</Text>t
              </>
            ) : (
              APP_NAME
            )}
          </Text>
          {nativeAvailable && vaultStatus.unlocked ? (
            <View style={styles.topRightActions}>
              <Pressable
                onPress={handleOpenListeners}
                style={({ pressed }) => [
                  styles.unreviewedCountPill,
                  pressed && styles.btnPressed,
                ]}
                accessibilityLabel={`${pendingNotifications.length} pending notifications`}
              >
                <Text style={styles.unreviewedCountText}>
                  {pendingNotifications.length}
                </Text>
              </Pressable>

              <Pressable
                onPress={openAddManualExpense}
                style={({ pressed }) => [
                  styles.topAddBtn,
                  pressed && styles.btnPressed,
                ]}
                accessibilityLabel="Add Expense"
              >
                <PlusIcon color={theme.ink} size={20} />
              </Pressable>
            </View>
          ) : null}
        </View>

        {nativeAvailable && !listenerEnabled ? (
          <View style={styles.permissionBanner}>
            <Pressable
              onPress={openNotificationListenerSettings}
              style={styles.bannerTextPress}
            >
              <Text style={styles.permissionBannerText}>
                Notification Access is off. Tap to enable • Sideloaded? Use App Info → ⋮ → Allow restricted settings.
              </Text>
            </Pressable>
            <Pressable
              onPress={openAppInfoSettings}
              style={({ pressed }) => [
                styles.bannerHelperBtn,
                pressed && styles.btnPressed,
              ]}
            >
              <Text style={styles.bannerHelperBtnText}>App Info</Text>
            </Pressable>
          </View>
        ) : nativeAvailable && listenerEnabled && !overlayEnabled ? (
          <View style={styles.overlayBanner}>
            <Pressable
              onPress={openOverlaySettings}
              style={styles.bannerTextPress}
            >
              <Text style={styles.overlayBannerText}>
                Floating Popup is off. Tap to enable • Sideloaded? Use App Info → ⋮ → Allow restricted settings.
              </Text>
            </Pressable>
            <Pressable
              onPress={openAppInfoSettings}
              style={({ pressed }) => [
                styles.bannerHelperBtn,
                pressed && styles.btnPressed,
              ]}
            >
              <Text style={styles.bannerHelperBtnText}>App Info</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {!nativeAvailable ? (
        <View style={styles.unavailableCard}>
          <Text style={styles.unavailableTitle}>
            {legacyNativeBuild
              ? 'Native Android Rebuild Required'
              : 'Android Native Build Required'}
          </Text>
          <Text style={styles.unavailableBody}>
            {legacyNativeBuild
              ? 'Your installed APK is missing the updated native features. Rebuild and reinstall by running: npx expo run:android'
              : 'NotificationListenerService requires an Android development build (`npx expo run:android`).'}
          </Text>
        </View>
      ) : !vaultStatus.unlocked ? (
        <VaultScreen
          configured={vaultStatus.configured}
          storedCount={vaultStatus.storedCount}
          onSetup={handleSetupPin}
          onSkipPin={handleSetupWithoutPin}
          onUnlock={handleUnlockApp}
          onResetVault={handleResetAppData}
        />
      ) : (
        <View style={styles.mainContent}>
          <Animated.View
            style={[
              styles.tabBody,
              {
                opacity: tabContentAnim,
                transform: [
                  {
                    translateY: tabContentAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [10, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            {activeTab === 'expenses' ? (
              <ExpensesTab
                expenses={expenses}
                categories={categories}
                onEditExpense={openEditExpense}
                onDeleteExpense={handleDeleteExpense}
              />
            ) : (
              <SplitsTab
                splits={splits}
                categories={categories}
                onCreateSplit={handleCreateSplit}
                onUpdateSplit={handleUpdateSplit}
                onToggleParticipantPaid={handleToggleParticipantPaid}
                onDeleteSplit={handleDeleteSplit}
                onOpenPaymentApp={openExternalApp}
              />
            )}
          </Animated.View>

          <View style={styles.bottomDock}>
            <Pressable
              onPress={() => setAppsModalVisible(true)}
              style={({ pressed }) => [
                styles.bottomAppsBtn,
                pressed && styles.btnPressed,
              ]}
              accessibilityLabel="Monitored Apps"
            >
              <AppsGridIcon color={theme.onPastel} size={20} />
            </Pressable>

            <View
              style={styles.bottomTabBar}
              onLayout={(e) => setTabBarWidth(e.nativeEvent.layout.width)}
            >
              {tabBarWidth > 0 ? (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.tabIndicator,
                    {
                      width: (tabBarWidth - 8) / 2,
                      transform: [{ translateX: tabIndicatorX }],
                    },
                  ]}
                />
              ) : null}

              {[
                { key: 'expenses', label: 'Expenses' },
                { key: 'splits', label: 'Splits' },
              ].map((tab) => {
                const active = activeTab === tab.key;
                return (
                  <Pressable
                    key={tab.key}
                    onPress={() => setActiveTab(tab.key)}
                    style={styles.tabBtn}
                  >
                    <Text
                      style={[styles.tabText, active && styles.tabTextActive]}
                      numberOfLines={1}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              onPress={() => setSettingsVisible(true)}
              style={({ pressed }) => [
                styles.bottomSettingsBtn,
                pressed && styles.btnPressed,
              ]}
              accessibilityLabel="Settings"
            >
              <SettingsIcon color={theme.dockIcon} size={20} />
            </Pressable>
          </View>
        </View>
      )}

      <ExpensePromptModal
        visible={expenseDraft != null && vaultStatus.unlocked}
        draft={expenseDraft}
        categories={categories}
        existingSplits={splits.filter((s) => !s.settled)}
        allSplits={splits}
        onClose={handleCloseExpensePrompt}
        onIgnoreNotification={handleIgnorePendingNotification}
        onSaveExpense={handleSaveExpense}
      />

      <AppsModal
        visible={appsModalVisible}
        apps={installedApps}
        loadingApps={loadingApps}
        allowedPackages={allowedPackages}
        onClose={() => setAppsModalVisible(false)}
        onTogglePackage={handleTogglePackage}
      />

      <ListenersModal
        visible={listenersVisible}
        pendingNotifications={pendingNotifications}
        onClose={() => setListenersVisible(false)}
        onTrackExpenseFromNotification={handleTrackFromListeners}
        onIgnorePendingNotification={handleIgnorePendingNotification}
        onClearAllPending={handleClearAllPending}
      />

      <AppSettingsModal
        visible={settingsVisible}
        apps={installedApps}
        allowedPackages={allowedPackages}
        appsByPackage={appsByPackage}
        listeningRules={listeningRules}
        customExtractors={customExtractors}
        categories={categories}
        recentNotifications={recentNotifications}
        listenerEnabled={listenerEnabled}
        overlayEnabled={overlayEnabled}
        pinEnabled={Boolean(vaultStatus.pinEnabled)}
        onClose={() => setSettingsVisible(false)}
        onOpenListenerSettings={openNotificationListenerSettings}
        onOpenOverlaySettings={openOverlaySettings}
        onOpenAppInfoSettings={openAppInfoSettings}
        onOpenInstructions={() => setOnboardingVisible(true)}
        onSaveRule={handleSaveRule}
        onToggleRule={handleToggleRule}
        onDeleteRule={handleDeleteRule}
        onAddCustomExtractor={handleAddCustomExtractor}
        onRemoveCustomExtractor={handleRemoveCustomExtractor}
        onCreatePin={handleCreatePinInSettings}
        onChangePassphrase={changeVaultPassphrase}
        onRemovePin={handleRemovePinInSettings}
        onClearHistory={handleClearHistory}
        onLockApp={handleLockApp}
        onResetAppData={handleResetAppData}
        onExportData={handleExportData}
        onImportData={handleImportData}
        onSaveCategories={handleSaveCategories}
        onResetCategories={handleResetCategories}
      />

      <OnboardingModal
        visible={onboardingVisible && vaultStatus.unlocked}
        listenerEnabled={listenerEnabled}
        overlayEnabled={overlayEnabled}
        onComplete={handleCompleteOnboarding}
        onTriggerDemo={handleTriggerDemoNotification}
        onOpenListenerSettings={openNotificationListenerSettings}
        onOpenOverlaySettings={openOverlaySettings}
        onOpenAppInfoSettings={openAppInfoSettings}
      />
    </View>
  );
}

export default function App() {
  const nativeAvailable = isNotificationListenerAvailable();
  const [initialThemeMode] = useState(() =>
    nativeAvailable ? getThemeMode() : 'system'
  );

  const handleThemeModeChange = useCallback(
    (nextMode) => {
      if (nativeAvailable) {
        setThemeMode(nextMode);
      }
    },
    [nativeAvailable]
  );

  return (
    <ThemeProvider
      initialMode={initialThemeMode}
      onModeChange={handleThemeModeChange}
    >
      <AppContent />
    </ThemeProvider>
  );
}

const createStyles = (theme) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.bg,
    paddingTop: FULL_SCREEN_TOP_PADDING,
    paddingHorizontal: 16,
  },
  header: {
    marginBottom: 6,
  },
  headerTopRow: {
    minHeight: 44,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.6,
    color: theme.brandTitle,
  },
  headerTitleNunito: {
    fontFamily: 'Nunito_800ExtraBold',
  },
  headerTitleFallback: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.7,
    color: theme.textPrimary,
  },
  headerTitleAccent: {
    color: theme.brandAccent,
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  unreviewedCountPill: {
    minWidth: 28,
    height: 28,
    paddingHorizontal: 8,
    borderRadius: 14,
    backgroundColor: theme.butter,
    borderWidth: 1,
    borderColor: theme.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreviewedCountText: {
    color: theme.onPastel,
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  topAddBtn: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPressed: {
    transform: [{ scale: 0.94 }],
    opacity: 0.85,
  },
  permissionBanner: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: theme.dangerBg,
    borderWidth: 1,
    borderColor: theme.dangerBorder,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  permissionBannerText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    color: theme.danger,
  },
  overlayBanner: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: theme.butterSoft,
    borderWidth: 1,
    borderColor: theme.butter,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  overlayBannerText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    color: theme.butterInk,
  },
  bannerTextPress: {
    flex: 1,
  },
  bannerHelperBtn: {
    backgroundColor: theme.ink,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  bannerHelperBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: theme.onInk,
  },
  mainContent: {
    flex: 1,
  },
  tabBody: {
    flex: 1,
  },
  bottomDock: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.dockBg,
    borderRadius: 22,
    padding: 6,
    gap: 8,
    marginTop: 6,
    marginBottom: 14,
  },
  bottomAppsBtn: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: theme.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomTabBar: {
    flex: 1,
    flexDirection: 'row',
    position: 'relative',
    backgroundColor: theme.dockTabBg,
    borderRadius: 16,
    padding: 4,
    height: 44,
  },
  tabIndicator: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    backgroundColor: theme.butter,
    borderRadius: 12,
  },
  tabBtn: {
    flex: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.dockTextMuted,
  },
  tabTextActive: {
    color: theme.onPastel,
    fontWeight: '800',
  },
  bottomSettingsBtn: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: theme.dockTabBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unavailableCard: {
    backgroundColor: theme.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: theme.border,
    marginTop: 20,
  },
  unavailableTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: theme.textPrimary,
    marginBottom: 8,
  },
  unavailableBody: {
    fontSize: 14,
    lineHeight: 20,
    color: theme.textSecondary,
  },
});
