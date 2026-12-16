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
  StatusBar as RNStatusBar,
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
  getAllowedPackages,
  getDecryptedExpenses,
  getDecryptedSplits,
  getInstalledApps,
  getListeningRules,
  getPendingExpenseNotifications,
  getVaultStatus,
  isLegacyNativeModuleOnly,
  isNotificationListenerAvailable,
  isNotificationListenerEnabled,
  lockVault,
  openExternalApp,
  openNotificationListenerSettings,
  openOverlaySettings,
  resetVault,
  saveEncryptedExpense,
  saveEncryptedSplit,
  setAllowedPackages as saveAllowedPackages,
  setListeningRules as saveListeningRules,
  setupVaultPassphrase,
  unlockVault,
  updateNotificationExpenseStatus,
} from './modules/notification-listener';
import { AppSettingsModal } from './src/components/AppSettingsModal';
import { AppsModal } from './src/components/AppsModal';
import { ExpensePromptModal } from './src/components/ExpensePromptModal';
import { ExpensesTab } from './src/components/ExpensesTab';
import { AppsGridIcon, PlusIcon, SettingsIcon } from './src/components/Icons';
import { SplitsTab } from './src/components/SplitsTab';
import { VaultScreen } from './src/components/VaultScreen';
import { FONT_FAMILY, PASTEL_THEME } from './src/constants/theme';
import { triggerLayoutEase } from './src/utils/animations';
import { mergeNotifications } from './src/utils/formatters';

function buildDraftFromNotification(notif) {
  return {
    amount: notif.detectedAmount || '',
    category: 'Meal',
    subcategory: 'Lunch',
    merchant: notif.title || '',
    note: notif.matchedRuleName
      ? `Matched: ${notif.matchedRuleName}`
      : '',
    sourceApp: notif.appName || notif.packageName || 'Notification',
    sourceNotificationId: notif.id,
    matchedRuleName: notif.matchedRuleName || '',
    notificationTitle: notif.title || '',
    notificationSnippet: notif.text || notif.subText || '',
    spentAt: notif.postTime || Date.now(),
    isSplit: false,
  };
}

export default function App() {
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
      : { configured: false, unlocked: false, storedCount: 0 }
  );
  const [allowedPackages, setAllowedPackages] = useState(() =>
    nativeAvailable ? getAllowedPackages() : []
  );
  const [listeningRules, setListeningRules] = useState(() =>
    nativeAvailable ? getListeningRules() : []
  );
  const [installedApps, setInstalledApps] = useState([]);
  const [loadingApps, setLoadingApps] = useState(false);
  const [pendingNotifications, setPendingNotifications] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [splits, setSplits] = useState([]);
  const [activeTab, setActiveTab] = useState('expenses');
  const [settingsVisible, setSettingsVisible] = useState(false);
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
      return;
    }
    const [pendingItems, expenseItems, splitItems] = await Promise.all([
      getPendingExpenseNotifications(),
      getDecryptedExpenses({ limit: 500, offset: 0 }),
      getDecryptedSplits({ limit: 200, offset: 0 }),
    ]);

    const validPending = Array.isArray(pendingItems) ? pendingItems : [];
    setPendingNotifications(validPending);
    setExpenses(Array.isArray(expenseItems) ? expenseItems : []);
    setSplits(Array.isArray(splitItems) ? splitItems : []);

    if (validPending.length > 0 && !canDrawOverlays()) {
      setExpenseDraft((current) =>
        current || buildDraftFromNotification(validPending[0])
      );
    }
  }, [nativeAvailable]);

  const syncAllState = useCallback(async () => {
    if (!nativeAvailable) {
      return;
    }
    setListenerEnabled(isNotificationListenerEnabled());
    setOverlayEnabled(canDrawOverlays());
    setAllowedPackages(getAllowedPackages());
    setListeningRules(getListeningRules());
    const status = getVaultStatus();
    setVaultStatus(status);
    if (status.unlocked) {
      await loadUnlockedData();
    } else {
      setPendingNotifications([]);
      setExpenses([]);
      setSplits([]);
    }
  }, [nativeAvailable, loadUnlockedData]);

  useEffect(() => {
    if (!nativeAvailable) {
      return undefined;
    }

    syncAllState();
    loadApps();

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
    if (allowedPackages.length === 0) {
      setAppsModalVisible(true);
    }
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
    setExpenses([]);
    setSplits([]);
    setVaultStatus(getVaultStatus());
  };

  const handleResetAppData = async () => {
    await resetVault();
    setExpenseDraft(null);
    setPendingNotifications([]);
    setExpenses([]);
    setSplits([]);
    setVaultStatus(getVaultStatus());
  };

  const handleTogglePackage = (packageName) => {
    triggerLayoutEase();
    const exists = allowedPackages.includes(packageName);
    const next = exists
      ? allowedPackages.filter((pkg) => pkg !== packageName)
      : [...allowedPackages, packageName];
    setAllowedPackages(next);
    saveAllowedPackages(next);
  };

  const handleSaveRulesForApp = (packageName, nextAppRules, autoEnableApp) => {
    triggerLayoutEase();
    const otherRules = listeningRules.filter(
      (r) => r.packageName !== packageName
    );
    const mergedRules = [...otherRules, ...nextAppRules];
    setListeningRules(mergedRules);
    saveListeningRules(mergedRules);

    if (autoEnableApp && !allowedPackages.includes(packageName)) {
      const nextPackages = [...allowedPackages, packageName];
      setAllowedPackages(nextPackages);
      saveAllowedPackages(nextPackages);
    }
  };

  const handleSaveExpense = async (payload) => {
    let splitId = null;

    if (payload.isSplit && payload.splitConfig) {
      if (payload.splitConfig.mode === 'existing') {
        const target = splits.find(
          (s) => s.id === payload.splitConfig.splitId
        );
        if (target) {
          splitId = target.id;
          const updatedTotal = Number(
            ((Number(target.totalAmount) || 0) + payload.amount).toFixed(2)
          );
          const count = Math.max(target.participants?.length || 1, 1);
          const perPerson = Number((updatedTotal / count).toFixed(2));
          const updatedParticipants = (target.participants || []).map(
            (p, idx) => ({
              ...p,
              share:
                idx === count - 1
                  ? Number((updatedTotal - perPerson * (count - 1)).toFixed(2))
                  : perPerson,
            })
          );
          await saveEncryptedSplit({
            ...target,
            totalAmount: updatedTotal,
            participants: updatedParticipants,
            settled: false,
          });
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
          id: `p-${idx}-${Date.now()}`,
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
            `${payload.category} (${payload.subcategory})`,
          totalAmount: payload.amount,
          paidBy: 'You',
          category: payload.category,
          subcategory: payload.subcategory,
          participants,
          settled: false,
          createdAt: payload.spentAt || Date.now(),
        });
      }
    }

    await saveEncryptedExpense({
      id: payload.id,
      amount: payload.amount,
      category: payload.category,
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
    await loadUnlockedData();
  };

  const handleIgnorePendingNotification = async (notificationId) => {
    triggerLayoutEase();
    await updateNotificationExpenseStatus(notificationId, 'ignored');
    setExpenseDraft(null);
    await loadUnlockedData();
  };

  const handleClearAllPending = async () => {
    triggerLayoutEase();
    await Promise.all(
      pendingNotifications.map((n) =>
        updateNotificationExpenseStatus(n.id, 'ignored')
      )
    );
    await loadUnlockedData();
  };

  const handleDeleteExpense = async (id) => {
    await deleteEncryptedExpense(id);
    setExpenses((prev) => prev.filter((item) => item.id !== id));
    setVaultStatus(getVaultStatus());
  };

  const handleCreateSplit = async (splitPayload) => {
    await saveEncryptedSplit(splitPayload);
    setVaultStatus(getVaultStatus());
    await loadUnlockedData();
  };

  const handleToggleParticipantPaid = async (split, participantId) => {
    triggerLayoutEase();
    const nextParticipants = (split.participants || []).map((p) =>
      p.id === participantId ? { ...p, paid: !p.paid } : p
    );
    const allPaid = nextParticipants.every((p) => p.paid);
    await saveEncryptedSplit({
      ...split,
      participants: nextParticipants,
      settled: allPaid,
    });
    await loadUnlockedData();
  };

  const handleDeleteSplit = async (id) => {
    await deleteEncryptedSplit(id);
    setSplits((prev) => prev.filter((item) => item.id !== id));
    setVaultStatus(getVaultStatus());
  };

  const handleClearHistory = async () => {
    await clearStoredNotifications();
    setPendingNotifications([]);
    setVaultStatus(getVaultStatus());
  };

  const openAddManualExpense = () => {
    setExpenseDraft({
      amount: '',
      category: 'Meal',
      subcategory: 'Lunch',
      merchant: '',
      note: '',
      sourceApp: 'Manual',
      sourceNotificationId: null,
      spentAt: Date.now(),
      isSplit: false,
    });
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <Text
            style={[
              styles.headerTitle,
              fontsLoaded ? styles.headerTitleNunito : styles.headerTitleFallback,
            ]}
            accessibilityLabel="pickit"
          >
            pick<Text style={styles.headerTitleAccent}>i</Text>t
          </Text>
          {nativeAvailable && vaultStatus.unlocked ? (
            <View style={styles.topRightActions}>
              {pendingNotifications.length > 0 ? (
                <Pressable
                  onPress={() => setSettingsVisible(true)}
                  style={({ pressed }) => [
                    styles.unreviewedCountPill,
                    pressed && styles.btnPressed,
                  ]}
                  accessibilityLabel={`${pendingNotifications.length} unreviewed expenses`}
                >
                  <Text style={styles.unreviewedCountText}>
                    {pendingNotifications.length}
                  </Text>
                </Pressable>
              ) : null}

              <Pressable
                onPress={() => setAppsModalVisible(true)}
                style={({ pressed }) => [
                  styles.topAppsBtn,
                  pressed && styles.btnPressed,
                ]}
                accessibilityLabel="Monitored Apps"
              >
                <AppsGridIcon color={PASTEL_THEME.ink} size={22} />
              </Pressable>
            </View>
          ) : null}
        </View>

        {nativeAvailable && !listenerEnabled ? (
          <Pressable
            onPress={openNotificationListenerSettings}
            style={styles.permissionBanner}
          >
            <Text style={styles.permissionBannerText}>
              Notification Access is off. Tap here to grant permission in Android Settings.
            </Text>
          </Pressable>
        ) : nativeAvailable && listenerEnabled && !overlayEnabled ? (
          <Pressable
            onPress={openOverlaySettings}
            style={styles.overlayBanner}
          >
            <Text style={styles.overlayBannerText}>
              Floating Popup is off. Tap here to allow &quot;Display over other apps&quot;.
            </Text>
          </Pressable>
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
                onDeleteExpense={handleDeleteExpense}
              />
            ) : (
              <SplitsTab
                splits={splits}
                onCreateSplit={handleCreateSplit}
                onToggleParticipantPaid={handleToggleParticipantPaid}
                onDeleteSplit={handleDeleteSplit}
                onOpenPaymentApp={openExternalApp}
              />
            )}
          </Animated.View>

          <View style={styles.bottomDock}>
            <Pressable
              onPress={openAddManualExpense}
              style={({ pressed }) => [
                styles.bottomAddBtn,
                pressed && styles.btnPressed,
              ]}
              accessibilityLabel="Add Expense"
            >
              <PlusIcon color={PASTEL_THEME.ink} size={20} />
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
                { key: 'splits', label: `Splits (${splits.length})` },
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
              <SettingsIcon color={PASTEL_THEME.bg} size={20} />
            </Pressable>
          </View>
        </View>
      )}

      <ExpensePromptModal
        visible={expenseDraft != null && vaultStatus.unlocked}
        draft={expenseDraft}
        existingSplits={splits.filter((s) => !s.settled)}
        onClose={() => setExpenseDraft(null)}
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

      <AppSettingsModal
        visible={settingsVisible}
        apps={installedApps}
        allowedPackages={allowedPackages}
        appsByPackage={appsByPackage}
        pendingNotifications={pendingNotifications}
        listeningRules={listeningRules}
        listenerEnabled={listenerEnabled}
        overlayEnabled={overlayEnabled}
        onClose={() => setSettingsVisible(false)}
        onOpenListenerSettings={openNotificationListenerSettings}
        onOpenOverlaySettings={openOverlaySettings}
        onTrackExpenseFromNotification={(notif) =>
          setExpenseDraft(buildDraftFromNotification(notif))
        }
        onIgnorePendingNotification={handleIgnorePendingNotification}
        onClearAllPending={handleClearAllPending}
        onSaveRulesForApp={handleSaveRulesForApp}
        onChangePassphrase={changeVaultPassphrase}
        onClearHistory={handleClearHistory}
        onLockApp={handleLockApp}
        onResetAppData={handleResetAppData}
      />
    </View>
  );
}

const topPadding =
  Platform.OS === 'android' ? (RNStatusBar.currentHeight || 24) + 12 : 56;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: PASTEL_THEME.bg,
    paddingTop: topPadding,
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
    color: '#132238',
  },
  headerTitleNunito: {
    fontFamily: 'Nunito_800ExtraBold',
  },
  headerTitleFallback: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.7,
    color: PASTEL_THEME.textPrimary,
  },
  headerTitleAccent: {
    color: '#36B597',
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
    backgroundColor: PASTEL_THEME.butter,
    borderWidth: 1,
    borderColor: PASTEL_THEME.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreviewedCountText: {
    color: PASTEL_THEME.ink,
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  topAppsBtn: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: PASTEL_THEME.surface,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPressed: {
    transform: [{ scale: 0.94 }],
    opacity: 0.85,
  },
  permissionBanner: {
    marginTop: 10,
    backgroundColor: PASTEL_THEME.dangerBg,
    borderWidth: 1,
    borderColor: PASTEL_THEME.dangerBorder,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  permissionBannerText: {
    fontSize: 13,
    fontWeight: '600',
    color: PASTEL_THEME.danger,
  },
  overlayBanner: {
    marginTop: 10,
    backgroundColor: PASTEL_THEME.butterSoft,
    borderWidth: 1,
    borderColor: PASTEL_THEME.butter,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  overlayBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: PASTEL_THEME.butterInk,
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
    backgroundColor: PASTEL_THEME.ink,
    borderRadius: 22,
    padding: 6,
    gap: 8,
    marginTop: 6,
    marginBottom: 14,
  },
  bottomAddBtn: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: PASTEL_THEME.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomTabBar: {
    flex: 1,
    flexDirection: 'row',
    position: 'relative',
    backgroundColor: PASTEL_THEME.inkSoft,
    borderRadius: 16,
    padding: 4,
    height: 44,
  },
  tabIndicator: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    backgroundColor: PASTEL_THEME.butter,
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
    color: 'rgba(246, 244, 236, 0.72)',
  },
  tabTextActive: {
    color: PASTEL_THEME.ink,
    fontWeight: '800',
  },
  bottomSettingsBtn: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: PASTEL_THEME.inkSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unavailableCard: {
    backgroundColor: PASTEL_THEME.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
    marginTop: 20,
  },
  unavailableTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: PASTEL_THEME.textPrimary,
    marginBottom: 8,
  },
  unavailableBody: {
    fontSize: 14,
    lineHeight: 20,
    color: PASTEL_THEME.textSecondary,
  },
});
