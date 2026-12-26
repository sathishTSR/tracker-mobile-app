import { useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  PAYMENT_APPS,
  formatINR,
  normalizeCategoryList,
} from '../constants/categories';
import { useAppTheme, useThemedStyles } from '../constants/theme';
import { createUniqueId, formatTime } from '../utils/formatters';
import { scrollInputIntoView } from '../utils/keyboard';
import { CloseButton } from './CloseButton';
import { CheckIcon } from './Icons';
import { SmoothBottomSheetModal } from './SmoothBottomSheetModal';
import { ThemedConfirmModal } from './ThemedConfirmModal';

export function SplitsTab({
  splits,
  categories,
  onCreateSplit,
  onUpdateSplit,
  onToggleParticipantPaid,
  onDeleteSplit,
  onOpenPaymentApp,
}) {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const availableCategories = useMemo(
    () => normalizeCategoryList(categories),
    [categories]
  );
  const [modalVisible, setModalVisible] = useState(false);
  const [editingSplit, setEditingSplit] = useState(null);
  const [title, setTitle] = useState('');
  const [totalAmountText, setTotalAmountText] = useState('');
  const [paidBy, setPaidBy] = useState('You');
  const [friendsList, setFriendsList] = useState([]);
  const [friendDraft, setFriendDraft] = useState('');
  const [category, setCategory] = useState('Meal');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmState, setConfirmState] = useState(null);

  const modalScrollRef = useRef(null);

  const summary = useMemo(() => {
    let totalVolume = 0;
    let pendingOwed = 0;
    let settledCount = 0;

    for (const sp of splits) {
      totalVolume += Number(sp.totalAmount) || 0;
      const payerLower = (sp.paidBy || 'You').trim().toLowerCase();
      if (sp.settled) {
        settledCount += 1;
      } else {
        for (const p of sp.participants || []) {
          if (!p.paid && (p.name || '').trim().toLowerCase() !== payerLower) {
            pendingOwed += Number(p.share) || 0;
          }
        }
      }
    }

    return { totalVolume, pendingOwed, settledCount };
  }, [splits]);

  const handleOpenCreate = () => {
    setEditingSplit(null);
    setTitle('');
    setTotalAmountText('');
    setPaidBy('You');
    setFriendsList([]);
    setFriendDraft('');
    setCategory('Meal');
    setError('');
    setModalVisible(true);
  };

  const handleOpenEdit = (split) => {
    setEditingSplit(split);
    setTitle(split.title || '');
    setTotalAmountText(
      split.totalAmount != null && Number(split.totalAmount) > 0
        ? String(split.totalAmount)
        : ''
    );
    setPaidBy(split.paidBy || 'You');
    const friends = (split.participants || [])
      .map((p) => (p.name || '').trim())
      .filter((name) => name.length > 0 && name.toLowerCase() !== 'you');
    setFriendsList(friends);
    setFriendDraft('');
    setCategory(split.category || 'Meal');
    setError('');
    setModalVisible(true);
  };

  const handleAddFriend = () => {
    const parts = friendDraft
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && s.toLowerCase() !== 'you');
    if (parts.length === 0) {
      return;
    }
    setFriendsList((prev) => {
      const next = [...prev];
      for (const name of parts) {
        if (!next.some((f) => f.toLowerCase() === name.toLowerCase())) {
          next.push(name);
        }
      }
      return next;
    });
    setFriendDraft('');
    if (error) setError('');
  };

  const handleRemoveFriend = (target) => {
    const targetLower = target.toLowerCase();
    setFriendsList((prev) =>
      prev.filter((f) => f.toLowerCase() !== targetLower)
    );
  };

  const handleSaveSubmit = async () => {
    setError('');
    const totalAmount = parseFloat(totalAmountText.replace(/,/g, ''));
    if (!title.trim()) {
      setError('Enter a split title (e.g. Dinner, Groceries).');
      return;
    }
    if (Number.isNaN(totalAmount) || totalAmount <= 0) {
      setError('Enter a valid total amount.');
      return;
    }

    const rawPaidBy = paidBy.trim() || 'You';
    const normalizedPaidBy =
      rawPaidBy.toLowerCase() === 'you' ? 'You' : rawPaidBy;

    const seenNames = new Set(['you']);
    const otherNames = [];
    const pendingFriends = friendDraft
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const part of [...friendsList, ...pendingFriends]) {
      const clean = part.trim();
      const lower = clean.toLowerCase();
      if (clean.length > 0 && !seenNames.has(lower)) {
        seenNames.add(lower);
        otherNames.push(clean);
      }
    }

    if (
      normalizedPaidBy.toLowerCase() !== 'you' &&
      !seenNames.has(normalizedPaidBy.toLowerCase())
    ) {
      seenNames.add(normalizedPaidBy.toLowerCase());
      otherNames.push(normalizedPaidBy);
    }

    if (otherNames.length === 0) {
      setError('Add at least one friend name.');
      return;
    }

    const existingParticipantsByName = new Map();
    if (editingSplit) {
      for (const prev of editingSplit.participants || []) {
        const key = (prev.name || '').trim().toLowerCase();
        if (key) {
          existingParticipantsByName.set(key, prev);
        }
      }
    }

    const allNames = ['You', ...otherNames];
    const perPerson = Number((totalAmount / allNames.length).toFixed(2));
    const participants = allNames.map((name, idx) => {
      const prev = existingParticipantsByName.get(name.toLowerCase());
      const isPayer = name.toLowerCase() === normalizedPaidBy.toLowerCase();
      return {
        id: prev?.id || createUniqueId('p'),
        name,
        share:
          idx === allNames.length - 1
            ? Number((totalAmount - perPerson * (allNames.length - 1)).toFixed(2))
            : perPerson,
        paid: prev ? Boolean(prev.paid || isPayer) : isPayer,
      };
    });
    const settled =
      participants.length > 0 && participants.every((p) => p.paid);

    setSaving(true);
    try {
      if (editingSplit && onUpdateSplit) {
        await onUpdateSplit({
          ...editingSplit,
          title: title.trim(),
          totalAmount,
          paidBy: normalizedPaidBy,
          category,
          participants,
          settled,
        });
      } else {
        await onCreateSplit({
          title: title.trim(),
          totalAmount,
          paidBy: normalizedPaidBy,
          category,
          participants,
          settled,
          createdAt: Date.now(),
        });
      }
      setModalVisible(false);
      setEditingSplit(null);
    } catch (e) {
      setError(e?.message || 'Failed to save split.');
    } finally {
      setSaving(false);
    }
  };

  const handleLaunchApp = (app) => {
    const launched = onOpenPaymentApp(app.packageName);
    if (!launched) {
      setConfirmState({
        type: 'info',
        title: `${app.label} Not Found`,
        message: `${app.label} (${app.packageName}) is not installed on this device.`,
        confirmLabel: 'OK',
        hideCancel: true,
        destructive: false,
      });
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.summaryCard}>
        <View style={styles.summaryCol}>
          <Text style={styles.summaryLabel}>SPLIT VOLUME</Text>
          <Text style={styles.summaryValue}>{formatINR(summary.totalVolume)}</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryCol}>
          <Text style={styles.summaryLabel}>PENDING</Text>
          <Text style={[styles.summaryValue, { color: theme.butterInk }]}>
            {formatINR(summary.pendingOwed)}
          </Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryCol}>
          <Text style={styles.summaryLabel}>SETTLED</Text>
          <Text style={[styles.summaryValue, { color: theme.mintDeep }]}>
            {summary.settledCount}/{splits.length}
          </Text>
        </View>
      </View>

      <View style={styles.actionsRow}>
        <Pressable onPress={handleOpenCreate} style={styles.createBtn}>
          <Text style={styles.createBtnText}>+ New Split</Text>
        </Pressable>
      </View>

      <View style={styles.quickAppsRow}>
        <Text style={styles.quickAppsLabel}>Pay via:</Text>
        {PAYMENT_APPS.map((app) => (
          <Pressable
            key={app.packageName}
            onPress={() => handleLaunchApp(app)}
            style={styles.appShortcutPill}
          >
            <Text style={styles.appShortcutText}>{app.label}</Text>
          </Pressable>
        ))}
      </View>

      {splits.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyHeading}>No Split Expenses Yet</Text>
          <Text style={styles.emptyBody}>
            Create a split here or turn on &quot;Include in Split Expense&quot; when saving an expense to track shared bills and settle shares.
          </Text>
        </View>
      ) : (
        splits.map((split) => (
          <View key={split.id} style={styles.splitCard}>
            <View style={styles.splitHeader}>
              <View style={styles.splitHeaderLeft}>
                <Text style={styles.splitTitle}>{split.title}</Text>
                <Text style={styles.splitMeta}>
                  Paid by {split.paidBy || 'You'} • {split.category || 'Split Paid'} •{' '}
                  {formatTime(split.createdAt)}
                </Text>
              </View>
              <View style={styles.splitHeaderRight}>
                <Text style={styles.splitTotal}>
                  {formatINR(split.totalAmount)}
                </Text>
                <View
                  style={[
                    styles.statusBadge,
                    split.settled ? styles.statusSettled : styles.statusPending,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusBadgeText,
                      split.settled
                        ? styles.statusSettledText
                        : styles.statusPendingText,
                    ]}
                  >
                    {split.settled ? 'SETTLED' : 'OPEN'}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.participantsList}>
              {(split.participants || []).map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => onToggleParticipantPaid(split, p.id)}
                  style={({ pressed }) => [
                    styles.participantRow,
                    pressed && styles.participantRowPressed,
                  ]}
                >
                  <View style={styles.participantInfo}>
                    <View
                      style={[
                        styles.checkCircle,
                        p.paid && styles.checkCirclePaid,
                      ]}
                    >
                      {p.paid ? <CheckIcon color={theme.onMintDeep} size={12} /> : null}
                    </View>
                    <Text style={styles.participantName}>{p.name}</Text>
                  </View>

                  <View style={styles.participantRight}>
                    <Text style={styles.participantShare}>
                      {formatINR(p.share)}
                    </Text>
                    <Text
                      style={[
                        styles.paidState,
                        p.paid ? styles.paidDone : styles.paidPending,
                      ]}
                    >
                      {p.paid ? 'Paid' : 'Tap to mark paid'}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>

            <View style={styles.splitFooter}>
              <Text style={styles.participantsFooter}>
                {split.participants?.length || 0} participants
              </Text>
              <View style={styles.splitFooterActions}>
                <Pressable
                  onPress={() => handleOpenEdit(split)}
                  hitSlop={8}
                >
                  <Text style={styles.editLink}>Edit</Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    setConfirmState({
                      type: 'delete',
                      splitId: split.id,
                      title: 'Delete Split?',
                      message: `Remove "${split.title}"?`,
                      confirmLabel: 'Delete',
                      destructive: true,
                    })
                  }
                  hitSlop={8}
                >
                  <Text style={styles.deleteLink}>Delete</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ))
      )}

      <SmoothBottomSheetModal
        visible={modalVisible}
        onClose={() => {
          setModalVisible(false);
          setEditingSplit(null);
        }}
        sheetStyle={styles.modalSheet}
      >
        <ScrollView
          ref={modalScrollRef}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 16 }}
        >
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {editingSplit ? 'Edit Split Expense' : 'Create Split Expense'}
            </Text>
            <CloseButton
              onPress={() => {
                setModalVisible(false);
                setEditingSplit(null);
              }}
            />
          </View>

          <Text style={styles.label}>Title</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            onFocus={(e) => scrollInputIntoView(modalScrollRef, e)}
            placeholder="Friday Dinner, Room Groceries"
            placeholderTextColor={theme.textMuted}
            style={styles.input}
          />

          <Text style={styles.label}>Total Amount (₹)</Text>
          <TextInput
            value={totalAmountText}
            onChangeText={setTotalAmountText}
            onFocus={(e) => scrollInputIntoView(modalScrollRef, e)}
            placeholder="0.00"
            placeholderTextColor={theme.textMuted}
            keyboardType="decimal-pad"
            style={styles.input}
          />

          <Text style={styles.label}>Paid By</Text>
          <TextInput
            value={paidBy}
            onChangeText={setPaidBy}
            onFocus={(e) => scrollInputIntoView(modalScrollRef, e)}
            placeholder="You"
            placeholderTextColor={theme.textMuted}
            style={styles.input}
          />

          <Text style={styles.label}>Friends to Split With</Text>
          {friendsList.length > 0 ? (
            <View style={styles.friendsWrap}>
              {friendsList.map((friend) => (
                <View key={friend} style={styles.friendChip}>
                  <Text style={styles.friendChipText}>{friend}</Text>
                  <Pressable
                    onPress={() => handleRemoveFriend(friend)}
                    style={styles.friendRemoveBtn}
                    accessibilityLabel={`Remove ${friend}`}
                  >
                    <Text style={styles.friendRemoveText}>✕</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}

          <View style={styles.friendAddRow}>
            <TextInput
              value={friendDraft}
              onChangeText={(val) => {
                setFriendDraft(val);
                if (error) setError('');
              }}
              onFocus={(e) => scrollInputIntoView(modalScrollRef, e)}
              placeholder="Arun"
              placeholderTextColor={theme.textMuted}
              style={styles.friendInput}
              onSubmitEditing={handleAddFriend}
            />
            <Pressable
              onPress={handleAddFriend}
              style={styles.friendAddBtn}
            >
              <Text style={styles.friendAddText}>+ Add</Text>
            </Pressable>
          </View>

          <Text style={styles.label}>Category</Text>
          <View style={styles.catChipsWrap}>
            {availableCategories.map((cat) => {
              const active = category === cat.name;
              return (
                <Pressable
                  key={cat.name}
                  onPress={() => setCategory(cat.name)}
                  style={[
                    styles.catChip,
                    active && {
                      backgroundColor: cat.color,
                      borderColor: cat.color,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.catChipText,
                      active && { color: cat.inkColor, fontWeight: '800' },
                    ]}
                  >
                    {cat.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <Pressable
            onPress={handleSaveSubmit}
            disabled={saving}
            style={styles.submitBtn}
          >
            <Text style={styles.submitBtnText}>
              {saving
                ? 'Saving...'
                : editingSplit
                  ? 'Update Split'
                  : 'Save Split'}
            </Text>
          </Pressable>
        </ScrollView>
      </SmoothBottomSheetModal>

      <ThemedConfirmModal
        visible={confirmState != null}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel || 'Confirm'}
        destructive={Boolean(confirmState?.destructive)}
        hideCancel={Boolean(confirmState?.hideCancel)}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => {
          const target = confirmState;
          setConfirmState(null);
          if (target?.type === 'delete' && target.splitId) {
            onDeleteSplit(target.splitId);
          }
        }}
      />
    </ScrollView>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
    },
    scrollContent: {
      paddingBottom: 24,
    },
    summaryCard: {
      flexDirection: 'row',
      backgroundColor: theme.butterSoft,
      borderRadius: 22,
      padding: 16,
      borderWidth: 1,
      borderColor: theme.butter,
      marginBottom: 12,
      alignItems: 'center',
    },
    summaryCol: {
      flex: 1,
      alignItems: 'center',
    },
    summaryDivider: {
      width: 1,
      height: 28,
      backgroundColor: theme.borderStrong,
    },
    summaryLabel: {
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.7,
      color: theme.textSecondary,
      marginBottom: 4,
    },
    summaryValue: {
      fontSize: 16,
      fontWeight: '800',
      color: theme.textPrimary,
    },
    actionsRow: {
      marginBottom: 12,
    },
    createBtn: {
      backgroundColor: theme.ink,
      borderRadius: 14,
      paddingVertical: 14,
      alignItems: 'center',
    },
    createBtnText: {
      color: theme.onInk,
      fontSize: 14,
      fontWeight: '800',
    },
    quickAppsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 8,
      marginBottom: 12,
    },
    quickAppsLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.textSecondary,
    },
    appShortcutPill: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 999,
    },
    appShortcutText: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    emptyCard: {
      backgroundColor: theme.surface,
      borderRadius: 20,
      padding: 22,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
    },
    emptyHeading: {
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
    splitCard: {
      backgroundColor: theme.surface,
      borderRadius: 18,
      padding: 14,
      borderWidth: 1,
      borderColor: theme.border,
      marginBottom: 10,
    },
    splitHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: 10,
      gap: 10,
    },
    splitHeaderLeft: {
      flex: 1,
    },
    splitTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: theme.textPrimary,
    },
    splitMeta: {
      fontSize: 12,
      color: theme.textSecondary,
      marginTop: 2,
    },
    splitHeaderRight: {
      alignItems: 'flex-end',
    },
    splitTotal: {
      fontSize: 17,
      fontWeight: '800',
      color: theme.textPrimary,
    },
    statusBadge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 999,
      marginTop: 4,
    },
    statusSettled: {
      backgroundColor: theme.mintSoft,
    },
    statusPending: {
      backgroundColor: theme.butterSoft,
    },
    statusBadgeText: {
      fontSize: 10,
      fontWeight: '800',
    },
    statusSettledText: {
      color: theme.mintDeep,
    },
    statusPendingText: {
      color: theme.butterInk,
    },
    participantsList: {
      borderTopWidth: 1,
      borderTopColor: theme.border,
      paddingTop: 8,
      gap: 8,
    },
    participantRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 5,
    },
    participantRowPressed: {
      opacity: 0.7,
    },
    participantInfo: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    checkCircle: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 1.5,
      borderColor: theme.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkCirclePaid: {
      backgroundColor: theme.mintDeep,
      borderColor: theme.mintDeep,
    },
    participantName: {
      fontSize: 14,
      fontWeight: '600',
      color: theme.textPrimary,
    },
    participantRight: {
      alignItems: 'flex-end',
    },
    participantShare: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    paidState: {
      fontSize: 10,
      fontWeight: '600',
    },
    paidDone: {
      color: theme.mintDeep,
    },
    paidPending: {
      color: theme.textMuted,
    },
    splitFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 10,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: theme.border,
    },
    participantsFooter: {
      fontSize: 11,
      fontWeight: '600',
      color: theme.textMuted,
    },
    splitFooterActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
    },
    editLink: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.mintDeep,
    },
    deleteLink: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.danger,
    },
    modalSheet: {
      backgroundColor: theme.bg,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      borderTopWidth: 1,
      borderColor: theme.border,
      padding: 20,
      maxHeight: '88%',
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 14,
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: '800',
      letterSpacing: -0.4,
      color: theme.textPrimary,
    },
    label: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.textSecondary,
      marginBottom: 6,
    },
    input: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 14,
      color: theme.textPrimary,
      marginBottom: 12,
    },
    catChipsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginBottom: 14,
    },
    catChip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      backgroundColor: theme.surface,
    },
    catChipText: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    friendsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginBottom: 8,
    },
    friendChip: {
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
    friendChipText: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.textSecondary,
    },
    friendRemoveBtn: {
      paddingHorizontal: 2,
    },
    friendRemoveText: {
      fontSize: 11,
      fontWeight: '800',
      color: theme.textMuted,
    },
    friendAddRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 12,
    },
    friendInput: {
      flex: 1,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 9,
      fontSize: 14,
      color: theme.textPrimary,
    },
    friendAddBtn: {
      backgroundColor: theme.butter,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    friendAddText: {
      fontSize: 12,
      fontWeight: '800',
      color: theme.onPastel,
    },
    errorText: {
      color: theme.danger,
      fontSize: 13,
      fontWeight: '600',
      marginBottom: 10,
    },
    submitBtn: {
      backgroundColor: theme.ink,
      borderRadius: 14,
      paddingVertical: 14,
      alignItems: 'center',
      marginBottom: 10,
    },
    submitBtnText: {
      color: theme.onInk,
      fontSize: 14,
      fontWeight: '800',
    },
  });
