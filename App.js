import { useCallback, useEffect, useMemo, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
  AppState,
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
  deleteStoredNotification,
  getAllowedPackages,
  getDecryptedExpenses,
  getDecryptedNotifications,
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
import { AppsTab } from './src/components/AppsTab';
import { ExpensePromptModal } from './src/components/ExpensePromptModal';
import { ExpensesTab } from './src/components/ExpensesTab';
import { HistoryTab } from './src/components/HistoryTab';
import { SettingsModal } from './src/components/SettingsModal';
import { SplitsTab } from './src/components/SplitsTab';
import { VaultScreen } from './src/components/VaultScreen';
import { DARK_THEME } from './src/constants/theme';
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
  const [notifications, setNotifications] = useState([]);
  const [pendingNotifications, setPendingNotifications] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [splits, setSplits] = useState([]);
  const [activeTab, setActiveTab] = useState('expenses');
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [expenseDraft, setExpenseDraft] = useState(null);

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

  const loadUnlockedVaultData = useCallback(async () => {
    if (!nativeAvailable) {
      return;
    }
    const [notifItems, pendingItems, expenseItems, splitItems] =
      await Promise.all([
        getDecryptedNotifications({ limit: 300, offset: 0 }),
        getPendingExpenseNotifications(),
        getDecryptedExpenses({ limit: 500, offset: 0 }),
        getDecryptedSplits({ limit: 200, offset: 0 }),
      ]);

    setNotifications(Array.isArray(notifItems) ? notifItems : []);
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
      await loadUnlockedVaultData();
    } else {
      setNotifications([]);
      setPendingNotifications([]);
      setExpenses([]);
      setSplits([]);
    }
  }, [nativeAvailable, loadUnlockedVaultData]);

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

      setNotifications((prev) => mergeNotifications(prev, [event]));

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

  const handleSetupVault = async (passphrase) => {
    await setupVaultPassphrase(passphrase);
    await requestPostNotificationsIfNeeded();
    setVaultStatus(getVaultStatus());
    await loadUnlockedVaultData();
    await loadApps();
    if (allowedPackages.length === 0) {
      setActiveTab('apps');
    }
  };

  const handleUnlockVault = async (passphrase) => {
    const ok = await unlockVault(passphrase);
    if (!ok) {
      return false;
    }
    await requestPostNotificationsIfNeeded();
    setVaultStatus(getVaultStatus());
    await loadUnlockedVaultData();
    if (installedApps.length === 0) {
      await loadApps();
    }
    return true;
  };

  const handleLockVault = () => {
    lockVault();
    setExpenseDraft(null);
    setNotifications([]);
    setPendingNotifications([]);
    setExpenses([]);
    setSplits([]);
    setVaultStatus(getVaultStatus());
  };

  const handleResetVault = async () => {
    await resetVault();
    setExpenseDraft(null);
    setNotifications([]);
    setPendingNotifications([]);
    setExpenses([]);
    setSplits([]);
    setVaultStatus(getVaultStatus());
  };

  const handleTogglePackage = (packageName) => {
    const exists = allowedPackages.includes(packageName);
    const next = exists
      ? allowedPackages.filter((pkg) => pkg !== packageName)
      : [...allowedPackages, packageName];
    setAllowedPackages(next);
    saveAllowedPackages(next);
  };

  const handleClearAllPackages = () => {
    setAllowedPackages([]);
    saveAllowedPackages([]);
  };

  const handleSaveRulesForApp = (packageName, nextAppRules, autoEnableApp) => {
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
    await loadUnlockedVaultData();
  };

  const handleIgnorePendingNotification = async (notificationId) => {
    await updateNotificationExpenseStatus(notificationId, 'ignored');
    setExpenseDraft(null);
    await loadUnlockedVaultData();
  };

  const handleDeleteExpense = async (id) => {
    await deleteEncryptedExpense(id);
    setExpenses((prev) => prev.filter((item) => item.id !== id));
    setVaultStatus(getVaultStatus());
  };

  const handleCreateSplit = async (splitPayload) => {
    await saveEncryptedSplit(splitPayload);
    setVaultStatus(getVaultStatus());
    await loadUnlockedVaultData();
  };

  const handleToggleParticipantPaid = async (split, participantId) => {
    const nextParticipants = (split.participants || []).map((p) =>
      p.id === participantId ? { ...p, paid: !p.paid } : p
    );
    const allPaid = nextParticipants.every((p) => p.paid);
    await saveEncryptedSplit({
      ...split,
      participants: nextParticipants,
      settled: allPaid,
    });
    await loadUnlockedVaultData();
  };

  const handleDeleteSplit = async (id) => {
    await deleteEncryptedSplit(id);
    setSplits((prev) => prev.filter((item) => item.id !== id));
    setVaultStatus(getVaultStatus());
  };

  const handleDeleteNotification = async (id) => {
    await deleteStoredNotification(id);
    setNotifications((prev) => prev.filter((item) => item.id !== id));
    setPendingNotifications((prev) => prev.filter((item) => item.id !== id));
    setVaultStatus(getVaultStatus());
  };

  const handleClearHistory = async () => {
    await clearStoredNotifications();
    setNotifications([]);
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

  const openNextPendingExpense = () => {
    if (pendingNotifications.length > 0) {
      setExpenseDraft(buildDraftFromNotification(pendingNotifications[0]));
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <View style={styles.titleBlock}>
            <Text style={styles.heading}>Expense Vault</Text>
            <Pressable
              onPress={openNotificationListenerSettings}
              disabled={!nativeAvailable}
              style={styles.statusRow}
            >
              <View
                style={[
                  styles.statusDot,
                  listenerEnabled && allowedPackages.length > 0
                    ? styles.dotActive
                    : listenerEnabled
                      ? styles.dotIdle
                      : styles.dotOff,
                ]}
              />
              <Text style={styles.statusLabel}>
                {legacyNativeBuild
                  ? 'Native Rebuild Required (Run expo run:android)'
                  : !nativeAvailable
                    ? 'Requires Android Development Build'
                    : !listenerEnabled
                      ? 'Listener Disabled • Tap to Enable'
                      : allowedPackages.length === 0
                        ? 'Listener Enabled • Select Apps & Rules'
                        : `Listening • ${allowedPackages.length} ${allowedPackages.length === 1 ? 'App' : 'Apps'} • ${listeningRules.length} ${listeningRules.length === 1 ? 'Rule' : 'Rules'}`}
              </Text>
            </Pressable>
          </View>

          {nativeAvailable && vaultStatus.unlocked ? (
            <View style={styles.headerActions}>
              <Pressable
                onPress={() => setSettingsVisible(true)}
                style={styles.iconPill}
              >
                <Text style={styles.iconPillText}>Vault</Text>
              </Pressable>
              <Pressable onPress={handleLockVault} style={styles.lockPill}>
                <Text style={styles.lockPillText}>Lock</Text>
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
              Background Auto-Popup is off. Tap here to allow &quot;Display over other apps&quot; so Rs. alerts pop up over any screen.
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
              ? 'Your installed APK is missing the updated native expense tracker, keyword rules, and encrypted DB methods. Rebuild and reinstall by running: npx expo run:android'
              : 'NotificationListenerService and on-device AES-256-GCM / RSA-2048 vault encryption require an Android development build (`npx expo run:android`).'}
          </Text>
        </View>
      ) : !vaultStatus.unlocked ? (
        <VaultScreen
          configured={vaultStatus.configured}
          storedCount={vaultStatus.storedCount}
          onSetup={handleSetupVault}
          onUnlock={handleUnlockVault}
          onResetVault={handleResetVault}
        />
      ) : (
        <View style={styles.mainContent}>
          <View style={styles.tabBar}>
            {[
              { key: 'expenses', label: 'Expenses' },
              { key: 'splits', label: `Splits (${splits.length})` },
              { key: 'history', label: `History (${notifications.length})` },
              { key: 'apps', label: `Apps (${allowedPackages.length})` },
            ].map((tab) => {
              const active = activeTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setActiveTab(tab.key)}
                  style={[styles.tabBtn, active && styles.tabBtnActive]}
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

          {activeTab === 'expenses' ? (
            <ExpensesTab
              expenses={expenses}
              pendingCount={pendingNotifications.length}
              onOpenAddExpense={openAddManualExpense}
              onReviewPending={openNextPendingExpense}
              onDeleteExpense={handleDeleteExpense}
            />
          ) : activeTab === 'splits' ? (
            <SplitsTab
              splits={splits}
              onCreateSplit={handleCreateSplit}
              onToggleParticipantPaid={handleToggleParticipantPaid}
              onDeleteSplit={handleDeleteSplit}
              onOpenPaymentApp={openExternalApp}
            />
          ) : activeTab === 'history' ? (
            <HistoryTab
              notifications={notifications}
              allowedPackages={allowedPackages}
              appsByPackage={appsByPackage}
              listenerEnabled={listenerEnabled}
              onOpenSettings={openNotificationListenerSettings}
              onSwitchToAppsTab={() => setActiveTab('apps')}
              onTrackExpenseFromNotification={(notif) =>
                setExpenseDraft(buildDraftFromNotification(notif))
              }
              onDeleteNotification={handleDeleteNotification}
            />
          ) : (
            <AppsTab
              apps={installedApps}
              loadingApps={loadingApps}
              allowedPackages={allowedPackages}
              listeningRules={listeningRules}
              onTogglePackage={handleTogglePackage}
              onClearAllPackages={handleClearAllPackages}
              onRefreshApps={loadApps}
              onSaveRulesForApp={handleSaveRulesForApp}
            />
          )}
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

      <SettingsModal
        visible={settingsVisible}
        onClose={() => setSettingsVisible(false)}
        onChangePassphrase={changeVaultPassphrase}
        onClearHistory={handleClearHistory}
        onResetVault={handleResetVault}
      />
    </View>
  );
}

const topPadding =
  Platform.OS === 'android' ? (RNStatusBar.currentHeight || 24) + 12 : 56;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DARK_THEME.bg,
    paddingTop: topPadding,
    paddingHorizontal: 16,
  },
  header: {
    marginBottom: 12,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  titleBlock: {
    flex: 1,
  },
  heading: {
    fontSize: 23,
    fontWeight: '800',
    letterSpacing: -0.4,
    color: DARK_THEME.textPrimary,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 4,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotActive: {
    backgroundColor: DARK_THEME.accent,
  },
  dotIdle: {
    backgroundColor: DARK_THEME.warning,
  },
  dotOff: {
    backgroundColor: DARK_THEME.danger,
  },
  statusLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: DARK_THEME.textSecondary,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconPill: {
    backgroundColor: DARK_THEME.surface,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  iconPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: DARK_THEME.textPrimary,
  },
  lockPill: {
    backgroundColor: DARK_THEME.accent,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  lockPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: DARK_THEME.bg,
  },
  permissionBanner: {
    marginTop: 10,
    backgroundColor: DARK_THEME.dangerBg,
    borderWidth: 1,
    borderColor: DARK_THEME.dangerBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  permissionBannerText: {
    fontSize: 13,
    fontWeight: '600',
    color: DARK_THEME.danger,
  },
  overlayBanner: {
    marginTop: 10,
    backgroundColor: DARK_THEME.warningBg,
    borderWidth: 1,
    borderColor: DARK_THEME.warning,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  overlayBannerText: {
    fontSize: 12,
    fontWeight: '600',
    color: DARK_THEME.warning,
  },
  mainContent: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: DARK_THEME.surface,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
    borderRadius: 14,
    padding: 4,
    marginBottom: 12,
    gap: 3,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 10,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: DARK_THEME.surfaceElevated,
  },
  tabText: {
    fontSize: 11,
    fontWeight: '600',
    color: DARK_THEME.textSecondary,
  },
  tabTextActive: {
    color: DARK_THEME.accentBright,
    fontWeight: '700',
  },
  unavailableCard: {
    backgroundColor: DARK_THEME.surface,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
    marginTop: 20,
  },
  unavailableTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: DARK_THEME.textPrimary,
    marginBottom: 8,
  },
  unavailableBody: {
    fontSize: 14,
    lineHeight: 20,
    color: DARK_THEME.textSecondary,
  },
});
