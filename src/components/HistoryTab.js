import { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { formatINR } from '../constants/categories';
import { DARK_THEME } from '../constants/theme';
import {
  formatFullTimestamp,
  formatTime,
  getAppBadgeColor,
  getAppInitials,
  groupNotificationsByDay,
} from '../utils/formatters';

export function HistoryTab({
  notifications,
  allowedPackages,
  appsByPackage,
  listenerEnabled,
  onOpenSettings,
  onSwitchToAppsTab,
  onTrackExpenseFromNotification,
  onDeleteNotification,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPackage, setSelectedPackage] = useState(null);
  const [inspectedItem, setInspectedItem] = useState(null);

  const filterChips = useMemo(() => {
    const pkgSet = new Set(allowedPackages);
    for (const item of notifications) {
      if (item.packageName) {
        pkgSet.add(item.packageName);
      }
    }
    return Array.from(pkgSet)
      .map((pkg) => {
        const fromNotif = notifications.find((n) => n.packageName === pkg)?.appName;
        const fromApp = appsByPackage.get(pkg)?.appName;
        return {
          packageName: pkg,
          label: fromApp || fromNotif || pkg,
        };
      })
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [allowedPackages, notifications, appsByPackage]);

  const filteredNotifications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notifications.filter((item) => {
      if (selectedPackage && item.packageName !== selectedPackage) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        (item.appName || '').toLowerCase().includes(q) ||
        (item.title || '').toLowerCase().includes(q) ||
        (item.text || '').toLowerCase().includes(q) ||
        (item.matchedRuleName || '').toLowerCase().includes(q) ||
        (item.packageName || '').toLowerCase().includes(q)
      );
    });
  }, [notifications, selectedPackage, searchQuery]);

  const sections = useMemo(
    () => groupNotificationsByDay(filteredNotifications),
    [filteredNotifications]
  );

  const renderItem = ({ item }) => {
    const appLabel = item.appName || item.packageName || 'Unknown App';
    const bodyText = item.text || item.subText || '(No notification body)';
    const badgeColor = getAppBadgeColor(item.packageName);
    const hasAmount =
      item.detectedAmount != null && Number(item.detectedAmount) > 0;

    return (
      <Pressable
        onPress={() => setInspectedItem(item)}
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleRow}>
            <View style={[styles.badge, { backgroundColor: badgeColor }]}>
              <Text style={styles.badgeText}>{getAppInitials(appLabel)}</Text>
            </View>
            <View style={styles.appTitleMeta}>
              <Text style={styles.appName} numberOfLines={1}>
                {appLabel}
              </Text>
              <View style={styles.tagsRow}>
                {item.matchedRuleName ? (
                  <Text style={styles.ruleTag}>{item.matchedRuleName}</Text>
                ) : (
                  <Text style={styles.cryptoTag}>AES-GCM DECRYPTED</Text>
                )}
                {item.isSilent ? (
                  <Text style={styles.silentTag}>SILENT</Text>
                ) : null}
                {item.expenseStatus === 'tracked' ? (
                  <Text style={styles.trackedTag}>TRACKED</Text>
                ) : item.expenseStatus === 'pending' ? (
                  <Text style={styles.pendingTag}>PENDING</Text>
                ) : null}
              </View>
            </View>
          </View>
          <View style={styles.rightMeta}>
            <Text style={styles.timestamp}>{formatTime(item.postTime)}</Text>
            {hasAmount ? (
              <Text style={styles.amountPill}>
                {formatINR(item.detectedAmount)}
              </Text>
            ) : null}
          </View>
        </View>

        {item.title ? (
          <Text style={styles.notifTitle} numberOfLines={2}>
            {item.title}
          </Text>
        ) : null}
        <Text style={styles.notifText} numberOfLines={4}>
          {bodyText}
        </Text>

        {item.expenseStatus !== 'tracked' ? (
          <Pressable
            onPress={() => onTrackExpenseFromNotification(item)}
            style={styles.trackActionBtn}
          >
            <Text style={styles.trackActionText}>
              {hasAmount
                ? `Track ${formatINR(item.detectedAmount)} Expense →`
                : 'Track as Expense →'}
            </Text>
          </Pressable>
        ) : null}
      </Pressable>
    );
  };

  const renderEmptyState = () => {
    if (!listenerEnabled) {
      return (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyHeading}>Notification Access Required</Text>
          <Text style={styles.emptyBody}>
            Enable Android Notification Access so the background listener can watch selected apps and trigger your expense tracker.
          </Text>
          <Pressable onPress={onOpenSettings} style={styles.ctaBtn}>
            <Text style={styles.ctaBtnText}>Enable Notification Access</Text>
          </Pressable>
        </View>
      );
    }

    if (allowedPackages.length === 0) {
      return (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyHeading}>Choose Apps & Keyword Rules</Text>
          <Text style={styles.emptyBody}>
            Select apps like Gmail or Messages and bind keywords (e.g. alerts@hdfcbank.bank.in + debited) to watch history and track Rs. expenses.
          </Text>
          <Pressable onPress={onSwitchToAppsTab} style={styles.ctaBtn}>
            <Text style={styles.ctaBtnText}>Select Apps & Rules</Text>
          </Pressable>
        </View>
      );
    }

    return (
      <View style={styles.emptyCard}>
        <Text style={styles.emptyHeading}>Watching Notification History</Text>
        <Text style={styles.emptyBody}>
          Listening to {allowedPackages.length}{' '}
          {allowedPackages.length === 1 ? 'app' : 'apps'}. Matching notifications are encrypted on arrival and decrypted here.
        </Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.searchRow}>
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search notifications, rules, or senders..."
          placeholderTextColor={DARK_THEME.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.searchInput}
        />
        {searchQuery ? (
          <Pressable onPress={() => setSearchQuery('')} style={styles.clearSearchBtn}>
            <Text style={styles.clearSearchText}>✕</Text>
          </Pressable>
        ) : null}
      </View>

      {filterChips.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipsScroll}
          contentContainerStyle={styles.chipsContent}
        >
          <Pressable
            onPress={() => setSelectedPackage(null)}
            style={[styles.chip, !selectedPackage && styles.chipActive]}
          >
            <Text style={[styles.chipText, !selectedPackage && styles.chipTextActive]}>
              All ({notifications.length})
            </Text>
          </Pressable>

          {filterChips.map((chip) => {
            const active = selectedPackage === chip.packageName;
            return (
              <Pressable
                key={chip.packageName}
                onPress={() =>
                  setSelectedPackage(active ? null : chip.packageName)
                }
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {chip.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionHeaderText}>{section.title}</Text>
            <Text style={styles.sectionCount}>{section.data.length}</Text>
          </View>
        )}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={
          sections.length === 0 ? styles.emptyContainer : styles.listContent
        }
        ListEmptyComponent={renderEmptyState}
      />

      <Modal
        visible={inspectedItem != null}
        transparent
        animationType="slide"
        onRequestClose={() => setInspectedItem(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            {inspectedItem ? (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.modalHeader}>
                  <View style={styles.modalHeaderLeft}>
                    <Text style={styles.modalAppName}>
                      {inspectedItem.appName || inspectedItem.packageName}
                    </Text>
                    <Text style={styles.modalPkg}>{inspectedItem.packageName}</Text>
                  </View>
                  <Pressable
                    onPress={() => setInspectedItem(null)}
                    style={styles.modalCloseBtn}
                  >
                    <Text style={styles.modalCloseText}>Close</Text>
                  </Pressable>
                </View>

                <Text style={styles.modalTimestamp}>
                  {formatFullTimestamp(inspectedItem.postTime)}
                </Text>

                {inspectedItem.title ? (
                  <Text style={styles.modalTitle}>{inspectedItem.title}</Text>
                ) : null}

                <Text style={styles.modalBody}>
                  {inspectedItem.text || inspectedItem.subText || '(No notification body)'}
                </Text>

                {inspectedItem.encryptedMeta ? (
                  <View style={styles.cryptoBox}>
                    <Text style={styles.cryptoBoxHeading}>
                      STORED ENCRYPTION METADATA
                    </Text>
                    <Text style={styles.cryptoLine}>
                      Cipher: {inspectedItem.encryptedMeta.cipher}
                    </Text>
                    <Text style={styles.cryptoLine}>
                      IV: {inspectedItem.encryptedMeta.ivPreview}...
                    </Text>
                    <Text style={styles.cryptoLine}>
                      Wrapped Key: {inspectedItem.encryptedMeta.dekPreview}...
                    </Text>
                    <Text style={styles.cryptoLine}>
                      Ciphertext ({inspectedItem.encryptedMeta.ciphertextLength} chars):{' '}
                      {inspectedItem.encryptedMeta.ciphertextPreview}...
                    </Text>
                  </View>
                ) : null}

                <View style={styles.modalButtonsRow}>
                  <Pressable
                    onPress={() => {
                      const item = inspectedItem;
                      setInspectedItem(null);
                      onTrackExpenseFromNotification(item);
                    }}
                    style={styles.modalTrackBtn}
                  >
                    <Text style={styles.modalTrackText}>Track Expense</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      const idToDelete = inspectedItem.id;
                      setInspectedItem(null);
                      onDeleteNotification(idToDelete);
                    }}
                    style={styles.deleteBtn}
                  >
                    <Text style={styles.deleteBtnText}>Delete</Text>
                  </Pressable>
                </View>
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: DARK_THEME.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: DARK_THEME.textPrimary,
  },
  clearSearchBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  clearSearchText: {
    fontSize: 14,
    color: DARK_THEME.textSecondary,
  },
  chipsScroll: {
    flexGrow: 0,
    marginBottom: 10,
  },
  chipsContent: {
    gap: 8,
    paddingRight: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: DARK_THEME.surface,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
  },
  chipActive: {
    backgroundColor: DARK_THEME.accent,
    borderColor: DARK_THEME.accent,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: DARK_THEME.textSecondary,
  },
  chipTextActive: {
    color: DARK_THEME.bg,
    fontWeight: '800',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    paddingBottom: 6,
  },
  sectionHeaderText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: DARK_THEME.textSecondary,
  },
  sectionCount: {
    fontSize: 12,
    fontWeight: '600',
    color: DARK_THEME.textMuted,
  },
  listContent: {
    paddingBottom: 24,
    gap: 8,
  },
  card: {
    backgroundColor: DARK_THEME.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
    marginBottom: 8,
  },
  cardPressed: {
    opacity: 0.85,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  badge: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  appTitleMeta: {
    flex: 1,
  },
  appName: {
    fontSize: 13,
    fontWeight: '700',
    color: DARK_THEME.textPrimary,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  cryptoTag: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: DARK_THEME.accentBright,
  },
  ruleTag: {
    fontSize: 9,
    fontWeight: '700',
    color: DARK_THEME.infoSoftText,
  },
  silentTag: {
    fontSize: 9,
    fontWeight: '700',
    color: DARK_THEME.textMuted,
  },
  trackedTag: {
    fontSize: 9,
    fontWeight: '800',
    color: DARK_THEME.accentSoftText,
  },
  pendingTag: {
    fontSize: 9,
    fontWeight: '800',
    color: DARK_THEME.danger,
  },
  rightMeta: {
    alignItems: 'flex-end',
    gap: 4,
  },
  timestamp: {
    fontSize: 12,
    color: DARK_THEME.textMuted,
    fontVariant: ['tabular-nums'],
  },
  amountPill: {
    fontSize: 12,
    fontWeight: '800',
    color: DARK_THEME.accentBright,
    backgroundColor: DARK_THEME.accentSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  notifTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: DARK_THEME.textPrimary,
    marginBottom: 3,
  },
  notifText: {
    fontSize: 14,
    lineHeight: 20,
    color: DARK_THEME.textSecondary,
  },
  trackActionBtn: {
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: DARK_THEME.accent,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  trackActionText: {
    fontSize: 11,
    fontWeight: '800',
    color: DARK_THEME.bg,
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  emptyCard: {
    backgroundColor: DARK_THEME.surface,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
    alignItems: 'center',
  },
  emptyHeading: {
    fontSize: 17,
    fontWeight: '700',
    color: DARK_THEME.textPrimary,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyBody: {
    fontSize: 14,
    lineHeight: 20,
    color: DARK_THEME.textSecondary,
    textAlign: 'center',
    marginBottom: 14,
  },
  ctaBtn: {
    backgroundColor: DARK_THEME.accent,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
  },
  ctaBtnText: {
    color: DARK_THEME.bg,
    fontSize: 14,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: DARK_THEME.overlay,
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: DARK_THEME.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    borderColor: DARK_THEME.border,
    padding: 20,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  modalHeaderLeft: {
    flex: 1,
    paddingRight: 12,
  },
  modalAppName: {
    fontSize: 17,
    fontWeight: '700',
    color: DARK_THEME.textPrimary,
  },
  modalPkg: {
    fontSize: 12,
    color: DARK_THEME.textMuted,
    marginTop: 2,
  },
  modalCloseBtn: {
    backgroundColor: DARK_THEME.surfaceElevated,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  modalCloseText: {
    fontSize: 13,
    fontWeight: '600',
    color: DARK_THEME.textSecondary,
  },
  modalTimestamp: {
    fontSize: 12,
    color: DARK_THEME.textSecondary,
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: DARK_THEME.textPrimary,
    marginBottom: 6,
  },
  modalBody: {
    fontSize: 15,
    lineHeight: 22,
    color: DARK_THEME.textSecondary,
    marginBottom: 16,
  },
  cryptoBox: {
    backgroundColor: DARK_THEME.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
    padding: 14,
    marginBottom: 16,
  },
  cryptoBoxHeading: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: DARK_THEME.accentBright,
    marginBottom: 8,
  },
  cryptoLine: {
    fontSize: 11,
    lineHeight: 17,
    color: DARK_THEME.textSecondary,
    fontFamily: 'monospace',
  },
  modalButtonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  modalTrackBtn: {
    flex: 1,
    backgroundColor: DARK_THEME.accent,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalTrackText: {
    color: DARK_THEME.bg,
    fontSize: 14,
    fontWeight: '800',
  },
  deleteBtn: {
    backgroundColor: DARK_THEME.dangerBg,
    borderWidth: 1,
    borderColor: DARK_THEME.dangerBorder,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  deleteBtnText: {
    color: DARK_THEME.danger,
    fontSize: 14,
    fontWeight: '700',
  },
});
