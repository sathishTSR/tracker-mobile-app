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
  EXPENSE_CATEGORIES,
  PAYMENT_APPS,
  formatINR,
} from '../constants/categories';
import { PASTEL_THEME } from '../constants/theme';
import { createUniqueId, formatTime } from '../utils/formatters';
import { scrollInputIntoView } from '../utils/keyboard';
import { CloseButton } from './CloseButton';
import { CheckIcon } from './Icons';
import { SmoothBottomSheetModal } from './SmoothBottomSheetModal';
import { ThemedConfirmModal } from './ThemedConfirmModal';

export function SplitsTab({
  splits,
  onCreateSplit,
  onUpdateSplit,
  onToggleParticipantPaid,
  onDeleteSplit,
  onOpenPaymentApp,
}) {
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
          <Text style={[styles.summaryValue, { color: PASTEL_THEME.butterInk }]}>
            {formatINR(summary.pendingOwed)}
          </Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryCol}>
          <Text style={styles.summaryLabel}>SETTLED</Text>
          <Text style={[styles.summaryValue, { color: PASTEL_THEME.mintDeep }]}>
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
                      {p.paid ? <CheckIcon color="#FFFFFF" size={12} /> : null}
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
            placeholderTextColor={PASTEL_THEME.textMuted}
            style={styles.input}
          />

          <Text style={styles.label}>Total Amount (₹)</Text>
          <TextInput
            value={totalAmountText}
            onChangeText={setTotalAmountText}
            onFocus={(e) => scrollInputIntoView(modalScrollRef, e)}
            placeholder="0.00"
            placeholderTextColor={PASTEL_THEME.textMuted}
            keyboardType="decimal-pad"
            style={styles.input}
          />

          <Text style={styles.label}>Paid By</Text>
          <TextInput
            value={paidBy}
            onChangeText={setPaidBy}
            onFocus={(e) => scrollInputIntoView(modalScrollRef, e)}
            placeholder="You"
            placeholderTextColor={PASTEL_THEME.textMuted}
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
              placeholderTextColor={PASTEL_THEME.textMuted}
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
            {EXPENSE_CATEGORIES.map((cat) => {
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  summaryCard: {
    flexDirection: 'row',
    backgroundColor: PASTEL_THEME.butterSoft,
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: PASTEL_THEME.butter,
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
    backgroundColor: PASTEL_THEME.borderStrong,
  },
  summaryLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    color: PASTEL_THEME.textSecondary,
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: '800',
    color: PASTEL_THEME.textPrimary,
  },
  actionsRow: {
    marginBottom: 12,
  },
  createBtn: {
    backgroundColor: PASTEL_THEME.ink,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  createBtnText: {
    color: PASTEL_THEME.surface,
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
    color: PASTEL_THEME.textSecondary,
  },
  appShortcutPill: {
    backgroundColor: PASTEL_THEME.surface,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  appShortcutText: {
    fontSize: 12,
    fontWeight: '700',
    color: PASTEL_THEME.textPrimary,
  },
  emptyCard: {
    backgroundColor: PASTEL_THEME.surface,
    borderRadius: 20,
    padding: 22,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
    alignItems: 'center',
  },
  emptyHeading: {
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
  splitCard: {
    backgroundColor: PASTEL_THEME.surface,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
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
    color: PASTEL_THEME.textPrimary,
  },
  splitMeta: {
    fontSize: 12,
    color: PASTEL_THEME.textSecondary,
    marginTop: 2,
  },
  splitHeaderRight: {
    alignItems: 'flex-end',
  },
  splitTotal: {
    fontSize: 17,
    fontWeight: '800',
    color: PASTEL_THEME.textPrimary,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    marginTop: 4,
  },
  statusSettled: {
    backgroundColor: PASTEL_THEME.mintSoft,
  },
  statusPending: {
    backgroundColor: PASTEL_THEME.butterSoft,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  statusSettledText: {
    color: PASTEL_THEME.mintDeep,
  },
  statusPendingText: {
    color: PASTEL_THEME.butterInk,
  },
  participantsList: {
    borderTopWidth: 1,
    borderTopColor: PASTEL_THEME.border,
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
    borderColor: PASTEL_THEME.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCirclePaid: {
    backgroundColor: PASTEL_THEME.mintDeep,
    borderColor: PASTEL_THEME.mintDeep,
  },
  participantName: {
    fontSize: 14,
    fontWeight: '600',
    color: PASTEL_THEME.textPrimary,
  },
  participantRight: {
    alignItems: 'flex-end',
  },
  participantShare: {
    fontSize: 14,
    fontWeight: '700',
    color: PASTEL_THEME.textPrimary,
  },
  paidState: {
    fontSize: 10,
    fontWeight: '600',
  },
  paidDone: {
    color: PASTEL_THEME.mintDeep,
  },
  paidPending: {
    color: PASTEL_THEME.textMuted,
  },
  splitFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: PASTEL_THEME.border,
  },
  participantsFooter: {
    fontSize: 11,
    fontWeight: '600',
    color: PASTEL_THEME.textMuted,
  },
  splitFooterActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  editLink: {
    fontSize: 12,
    fontWeight: '700',
    color: PASTEL_THEME.mintDeep,
  },
  deleteLink: {
    fontSize: 12,
    fontWeight: '700',
    color: PASTEL_THEME.danger,
  },
  modalSheet: {
    backgroundColor: PASTEL_THEME.bg,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    borderColor: PASTEL_THEME.border,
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
    color: PASTEL_THEME.textPrimary,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: PASTEL_THEME.textSecondary,
    marginBottom: 6,
  },
  input: {
    backgroundColor: PASTEL_THEME.surface,
    borderWidth: 1,
    borderColor: PASTEL_THEME.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: PASTEL_THEME.textPrimary,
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
    borderColor: PASTEL_THEME.borderStrong,
    backgroundColor: PASTEL_THEME.surface,
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: PASTEL_THEME.textSecondary,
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
    backgroundColor: PASTEL_THEME.surface,
    borderWidth: 1,
    borderColor: PASTEL_THEME.borderStrong,
    borderRadius: 999,
    paddingLeft: 12,
    paddingRight: 10,
    paddingVertical: 6,
    gap: 6,
  },
  friendChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: PASTEL_THEME.textSecondary,
  },
  friendRemoveBtn: {
    paddingHorizontal: 2,
  },
  friendRemoveText: {
    fontSize: 11,
    fontWeight: '800',
    color: PASTEL_THEME.textMuted,
  },
  friendAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  friendInput: {
    flex: 1,
    backgroundColor: PASTEL_THEME.surface,
    borderWidth: 1,
    borderColor: PASTEL_THEME.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: PASTEL_THEME.textPrimary,
  },
  friendAddBtn: {
    backgroundColor: PASTEL_THEME.butter,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  friendAddText: {
    fontSize: 12,
    fontWeight: '800',
    color: PASTEL_THEME.butterInk,
  },
  errorText: {
    color: PASTEL_THEME.danger,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 10,
  },
  submitBtn: {
    backgroundColor: PASTEL_THEME.ink,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 10,
  },
  submitBtnText: {
    color: PASTEL_THEME.surface,
    fontSize: 14,
    fontWeight: '800',
  },
});
