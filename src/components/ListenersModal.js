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
import {
  FULL_SCREEN_BOTTOM_PADDING,
  FULL_SCREEN_TOP_PADDING,
  useAppTheme,
  useThemedStyles,
} from '../constants/theme';
import { formatFullTimestamp } from '../utils/formatters';
import { CloseButton } from './CloseButton';
import { ChevronIcon } from './Icons';
import { SmoothBottomSheetModal } from './SmoothBottomSheetModal';

export function ListenersModal({
  visible,
  pendingNotifications,
  onClose,
  onTrackExpenseFromNotification,
  onIgnorePendingNotification,
  onClearAllPending,
}) {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const [inspectedNotification, setInspectedNotification] = useState(null);
  const [prevVisible, setPrevVisible] = useState(visible);

  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      setInspectedNotification(null);
    }
  }

  const renderItem = ({ item }) => {
    const appLabel = item.appName || item.packageName || 'Notification';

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
      </Pressable>
    );
  };

  const handleClose = () => {
    onClose?.();
  };

  return (
    <SmoothBottomSheetModal
      visible={visible}
      onClose={() => {
        if (inspectedNotification) {
          setInspectedNotification(null);
        } else {
          handleClose();
        }
      }}
      fullScreen
      sheetStyle={styles.sheet}
    >
      {inspectedNotification ? (
        <View style={styles.popupBody}>
          <View style={styles.header}>
            <Pressable
              onPress={() => setInspectedNotification(null)}
              style={styles.backHeaderBtn}
              accessibilityRole="button"
              accessibilityLabel="Back to Listeners"
            >
              <ChevronIcon
                direction="left"
                size={18}
                color={theme.textPrimary}
              />
              <View style={styles.popupTitleWrap}>
                <Text style={styles.title} numberOfLines={1}>
                  {inspectedNotification.appName ||
                    inspectedNotification.packageName ||
                    'Notification'}
                </Text>
                <Text style={styles.notifTime}>
                  {formatFullTimestamp(inspectedNotification.postTime)}
                </Text>
              </View>
            </Pressable>
            <CloseButton onPress={handleClose} />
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
      ) : (
        <>
          <View style={styles.header}>
            <Text style={styles.title}>Listeners</Text>
            <CloseButton onPress={handleClose} />
          </View>

          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeading}>
              Pending ({pendingNotifications.length})
            </Text>
            {pendingNotifications.length > 0 ? (
              <Pressable onPress={onClearAllPending} style={styles.ignoreAllBtn}>
                <Text style={styles.ignoreAllText}>Ignore All</Text>
              </Pressable>
            ) : null}
          </View>

          <FlatList
            data={pendingNotifications}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            contentContainerStyle={
              pendingNotifications.length === 0
                ? styles.emptyContainer
                : styles.listGap
            }
            ListEmptyComponent={
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No Pending Notifications</Text>
                <Text style={styles.emptyBody}>
                  Detected payment notifications waiting to be added will appear here.
                </Text>
              </View>
            }
          />
        </>
      )}
    </SmoothBottomSheetModal>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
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
    backHeaderBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingRight: 10,
    },
    title: {
      fontSize: 22,
      fontWeight: '800',
      letterSpacing: -0.4,
      color: theme.textPrimary,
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
      color: theme.textPrimary,
    },
    ignoreAllBtn: {
      backgroundColor: theme.dangerBg,
      borderWidth: 1,
      borderColor: theme.dangerBorder,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
    },
    ignoreAllText: {
      fontSize: 11,
      fontWeight: '700',
      color: theme.danger,
    },
    listGap: {
      gap: 10,
      paddingBottom: 24,
    },
    notifCard: {
      backgroundColor: theme.surface,
      borderRadius: 16,
      padding: 14,
      borderWidth: 1,
      borderColor: theme.border,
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
      color: theme.textPrimary,
    },
    notifTime: {
      fontSize: 11,
      color: theme.textMuted,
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
      color: theme.mintDeep,
      backgroundColor: theme.mintSoft,
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: 999,
    },
    notifTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.textPrimary,
      marginBottom: 2,
    },
    notifBody: {
      fontSize: 12,
      lineHeight: 17,
      color: theme.textSecondary,
    },
    notifActions: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 10,
    },
    ignoreItemBtn: {
      backgroundColor: theme.surfaceAlt,
      borderRadius: 10,
      paddingVertical: 9,
      paddingHorizontal: 16,
      alignItems: 'center',
    },
    ignoreItemText: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.textSecondary,
    },
    addItemBtn: {
      flex: 1,
      backgroundColor: theme.ink,
      borderRadius: 10,
      paddingVertical: 9,
      alignItems: 'center',
    },
    addItemText: {
      fontSize: 12,
      fontWeight: '800',
      color: theme.onInk,
    },
    emptyContainer: {
      flexGrow: 1,
      justifyContent: 'center',
    },
    emptyCard: {
      backgroundColor: theme.surface,
      borderRadius: 18,
      padding: 20,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
    },
    emptyTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: theme.textPrimary,
      marginBottom: 6,
    },
    emptyBody: {
      fontSize: 13,
      lineHeight: 19,
      color: theme.textSecondary,
      textAlign: 'center',
    },
    popupBody: {
      flex: 1,
      gap: 12,
    },
    popupTitleWrap: {
      flex: 1,
      paddingRight: 8,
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
      color: theme.skyInk,
      backgroundColor: theme.skySoft,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    notifDetailScroll: {
      flex: 1,
      backgroundColor: theme.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 16,
    },
    fullNotifTitle: {
      fontSize: 15,
      fontWeight: '800',
      color: theme.textPrimary,
      marginBottom: 6,
    },
    fullNotifBody: {
      fontSize: 14,
      lineHeight: 20,
      color: theme.textPrimary,
    },
    fullNotifSubText: {
      fontSize: 12,
      lineHeight: 18,
      color: theme.textSecondary,
      marginTop: 8,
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
  });
