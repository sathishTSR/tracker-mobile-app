import { useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { formatINR } from '../constants/categories';
import { PASTEL_THEME } from '../constants/theme';
import { triggerLayoutEase } from '../utils/animations';
import { formatFullTimestamp } from '../utils/formatters';
import { CloseButton } from './CloseButton';
import { SmoothBottomSheetModal } from './SmoothBottomSheetModal';

export function ListenersModal({
  visible,
  activeTab,
  onTabChange,
  pendingNotifications,
  addedNotifications,
  onClose,
  onTrackExpenseFromNotification,
  onIgnorePendingNotification,
  onClearAllPending,
}) {
  const [localTab, setLocalTab] = useState('pending');
  const [inspectedNotification, setInspectedNotification] = useState(null);

  const currentTab = activeTab || localTab;
  const setCurrentTab = (next) => {
    setLocalTab(next);
    onTabChange?.(next);
  };

  const activeList =
    currentTab === 'added' ? addedNotifications : pendingNotifications;

  const renderItem = ({ item }) => {
    const appLabel = item.appName || item.packageName || 'Notification';
    const isPending = currentTab === 'pending';

    return (
      <Pressable
        onPress={() => setInspectedNotification(item)}
        style={styles.notifCard}
      >
        <View style={styles.notifTop}>
          <View style={styles.notifMeta}>
            <Text style={styles.notifApp}>{appLabel}</Text>
            <Text style={styles.notifTime}>
              {formatFullTimestamp(item.postTime)}
            </Text>
          </View>
          <View style={styles.notifBadges}>
            {item.detectedAmount != null ? (
              <Text style={styles.notifAmount}>
                {formatINR(item.detectedAmount)}
              </Text>
            ) : null}
            {!isPending ? (
              <View style={styles.addedBadge}>
                <Text style={styles.addedBadgeText}>ADDED</Text>
              </View>
            ) : null}
          </View>
        </View>

        {item.title ? (
          <Text style={styles.notifTitle} numberOfLines={1}>
            {item.title}
          </Text>
        ) : null}
        <Text style={styles.notifBody} numberOfLines={2}>
          {item.text || item.subText || '(No notification body)'}
        </Text>

        {isPending ? (
          <View style={styles.notifActions}>
            <Pressable
              onPress={() => onIgnorePendingNotification(item.id)}
              style={styles.ignoreItemBtn}
            >
              <Text style={styles.ignoreItemText}>Ignore</Text>
            </Pressable>
            <Pressable
              onPress={() => onTrackExpenseFromNotification(item)}
              style={styles.addItemBtn}
            >
              <Text style={styles.addItemText}>Add Expense</Text>
            </Pressable>
          </View>
        ) : null}
      </Pressable>
    );
  };

  return (
    <>
      <SmoothBottomSheetModal
        visible={visible}
        onClose={onClose}
        sheetStyle={styles.sheet}
      >
        <View style={styles.header}>
          <Text style={styles.title}>Listeners</Text>
          <CloseButton onPress={onClose} />
        </View>

        <View style={styles.tabsRow}>
          {[
            { key: 'pending', label: 'Pending' },
            { key: 'added', label: 'Added' },
          ].map((t) => {
            const active = currentTab === t.key;
            return (
              <Pressable
                key={t.key}
                onPress={() => {
                  triggerLayoutEase();
                  setCurrentTab(t.key);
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

        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionHeading}>
            {currentTab === 'pending' ? 'Pending' : 'Added'}
          </Text>
          {currentTab === 'pending' && pendingNotifications.length > 0 ? (
            <Pressable onPress={onClearAllPending} style={styles.ignoreAllBtn}>
              <Text style={styles.ignoreAllText}>Ignore All</Text>
            </Pressable>
          ) : null}
        </View>

        <FlatList
          data={activeList}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={
            activeList.length === 0 ? styles.emptyContainer : styles.listGap
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>
                {currentTab === 'pending'
                  ? 'No Pending Notifications'
                  : 'No Added Notifications'}
              </Text>
              <Text style={styles.emptyBody}>
                {currentTab === 'pending'
                  ? 'Detected notifications waiting to be added will appear here.'
                  : 'Notifications that you save as expenses will appear here.'}
              </Text>
            </View>
          }
        />
      </SmoothBottomSheetModal>

      <SmoothBottomSheetModal
        visible={inspectedNotification != null}
        onClose={() => setInspectedNotification(null)}
        sheetStyle={styles.popupSheet}
      >
        {inspectedNotification ? (
          <View style={styles.popupBody}>
            <View style={styles.header}>
              <View style={styles.popupTitleWrap}>
                <Text style={styles.popupTitle}>
                  {inspectedNotification.appName ||
                    inspectedNotification.packageName ||
                    'Notification'}
                </Text>
                <Text style={styles.notifTime}>
                  {formatFullTimestamp(inspectedNotification.postTime)}
                </Text>
              </View>
              <CloseButton onPress={() => setInspectedNotification(null)} />
            </View>

            <View style={styles.notifMetaBadges}>
              {inspectedNotification.detectedAmount != null ? (
                <Text style={styles.notifAmount}>
                  {formatINR(inspectedNotification.detectedAmount)}
                </Text>
              ) : null}
              {inspectedNotification.matchedRuleName ? (
                <Text style={styles.ruleBadgePill}>
                  {inspectedNotification.matchedRuleName}
                </Text>
              ) : null}
              {inspectedNotification.expenseStatus === 'tracked' ? (
                <View style={styles.addedBadge}>
                  <Text style={styles.addedBadgeText}>ADDED</Text>
                </View>
              ) : null}
            </View>

            <ScrollView
              style={styles.notifDetailScroll}
              showsVerticalScrollIndicator={false}
            >
              {inspectedNotification.title ? (
                <Text style={styles.fullNotifTitle}>
                  {inspectedNotification.title}
                </Text>
              ) : null}
              <Text style={styles.fullNotifBody}>
                {inspectedNotification.text || '(No notification body)'}
              </Text>
              {inspectedNotification.subText &&
              inspectedNotification.subText !== inspectedNotification.text ? (
                <Text style={styles.fullNotifSubText}>
                  {inspectedNotification.subText}
                </Text>
              ) : null}
            </ScrollView>

            {inspectedNotification.expenseStatus === 'pending' ? (
              <View style={styles.popupFooterActions}>
                <Pressable
                  onPress={() => {
                    const id = inspectedNotification.id;
                    setInspectedNotification(null);
                    onIgnorePendingNotification(id);
                  }}
                  style={styles.cancelPopupBtn}
                >
                  <Text style={styles.cancelPopupText}>Ignore</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    const target = inspectedNotification;
                    setInspectedNotification(null);
                    onTrackExpenseFromNotification(target);
                  }}
                  style={styles.savePopupBtn}
                >
                  <Text style={styles.savePopupText}>Add Expense</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        ) : null}
      </SmoothBottomSheetModal>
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
    fontSize: 12,
    fontWeight: '600',
    color: PASTEL_THEME.textSecondary,
  },
  tabTextActive: {
    color: PASTEL_THEME.butterInk,
    fontWeight: '800',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: PASTEL_THEME.textPrimary,
  },
  ignoreAllBtn: {
    backgroundColor: PASTEL_THEME.dangerBg,
    borderWidth: 1,
    borderColor: PASTEL_THEME.dangerBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  ignoreAllText: {
    fontSize: 11,
    fontWeight: '700',
    color: PASTEL_THEME.danger,
  },
  listGap: {
    gap: 10,
    paddingBottom: 24,
  },
  notifCard: {
    backgroundColor: PASTEL_THEME.surface,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
  },
  notifTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    gap: 8,
  },
  notifMeta: {
    flex: 1,
  },
  notifApp: {
    fontSize: 13,
    fontWeight: '700',
    color: PASTEL_THEME.textPrimary,
  },
  notifTime: {
    fontSize: 11,
    color: PASTEL_THEME.textMuted,
    marginTop: 1,
  },
  notifBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  notifAmount: {
    fontSize: 15,
    fontWeight: '800',
    color: PASTEL_THEME.mintDeep,
    backgroundColor: PASTEL_THEME.mintSoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  addedBadge: {
    backgroundColor: PASTEL_THEME.mintSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  addedBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: PASTEL_THEME.mintDeep,
  },
  notifTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: PASTEL_THEME.textPrimary,
    marginBottom: 2,
  },
  notifBody: {
    fontSize: 12,
    lineHeight: 17,
    color: PASTEL_THEME.textSecondary,
  },
  notifActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  ignoreItemBtn: {
    backgroundColor: PASTEL_THEME.surfaceAlt,
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  ignoreItemText: {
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
  popupSheet: {
    backgroundColor: PASTEL_THEME.bg,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    borderColor: PASTEL_THEME.border,
    padding: 18,
    maxHeight: '82%',
  },
  popupBody: {
    gap: 10,
  },
  popupTitleWrap: {
    flex: 1,
    paddingRight: 10,
  },
  popupTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: PASTEL_THEME.textPrimary,
  },
  notifMetaBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  ruleBadgePill: {
    fontSize: 11,
    fontWeight: '700',
    color: PASTEL_THEME.skyInk,
    backgroundColor: PASTEL_THEME.surfaceAlt,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  notifDetailScroll: {
    maxHeight: 280,
    backgroundColor: PASTEL_THEME.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
    padding: 14,
  },
  fullNotifTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: PASTEL_THEME.textPrimary,
    marginBottom: 6,
  },
  fullNotifBody: {
    fontSize: 14,
    lineHeight: 20,
    color: PASTEL_THEME.textPrimary,
  },
  fullNotifSubText: {
    fontSize: 12,
    lineHeight: 18,
    color: PASTEL_THEME.textSecondary,
    marginTop: 8,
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
});
