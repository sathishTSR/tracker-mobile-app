import { useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  formatINR,
  normalizeCategoryList,
} from '../constants/categories';
import { useAppTheme, useThemedStyles } from '../constants/theme';
import {
  scrollInputIntoView,
} from '../utils/keyboard';
import { CloseButton } from './CloseButton';
import { SmoothBottomSheetModal } from './SmoothBottomSheetModal';
import { ThemedConfirmModal } from './ThemedConfirmModal';

function resolveInitialCategories(draft) {
  if (Array.isArray(draft?.categories) && draft.categories.length > 0) {
    return draft.categories.map((c) => String(c).trim()).filter(Boolean);
  }
  if (typeof draft?.category === 'string' && draft.category.trim()) {
    const parsed = draft.category
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    if (parsed.length > 0) {
      return parsed;
    }
  }
  return ['Meal'];
}

function ExpensePromptForm({
  draft,
  availableCategoryList,
  existingSplits,
  allSplits,
  saving,
  onClose,
  onIgnoreNotification,
  onSubmitExpense,
}) {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const isEditing = Boolean(draft.expenseId);
  const initialCategories = resolveInitialCategories(draft);
  const firstCategoryObj =
    availableCategoryList.find((c) => c.name === initialCategories[0]) ||
    availableCategoryList[0];
  const linkedSplit = useMemo(() => {
    if (!draft.splitId) {
      return null;
    }
    const pool = allSplits || existingSplits || [];
    return pool.find((s) => s.id === draft.splitId) || null;
  }, [draft.splitId, allSplits, existingSplits]);

  const [amountText, setAmountText] = useState(
    draft.amount != null && Number(draft.amount) > 0 ? String(draft.amount) : ''
  );
  const [categories, setCategories] = useState(initialCategories);
  const [subcategory, setSubcategory] = useState(
    draft.subcategory ?? firstCategoryObj.subcategories[0]
  );
  const [note, setNote] = useState(draft.note || '');
  const [includeInSplit, setIncludeInSplit] = useState(Boolean(draft.isSplit));
  const [splitMode, setSplitMode] = useState(
    draft.isSplit && draft.splitId ? 'linked' : 'new'
  );
  const [selectedExistingSplitId, setSelectedExistingSplitId] = useState(
    draft.splitId || existingSplits?.[0]?.id || null
  );
  const [friendsList, setFriendsList] = useState([]);
  const [friendDraft, setFriendDraft] = useState('');
  const [error, setError] = useState('');

  const scrollRef = useRef(null);

  const effectiveSplitMode =
    splitMode === 'linked' && !linkedSplit ? 'new' : splitMode;
  const effectiveExistingSplitId =
    existingSplits?.some((s) => s.id === selectedExistingSplitId)
      ? selectedExistingSplitId
      : existingSplits?.[0]?.id || null;

  const availableSubcategories = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const catName of categories) {
      const catObj = availableCategoryList.find((c) => c.name === catName);
      if (!catObj) continue;
      for (const sub of catObj.subcategories) {
        if (!seen.has(sub)) {
          seen.add(sub);
          list.push(sub);
        }
      }
    }
    return list;
  }, [categories, availableCategoryList]);

  const handleToggleCategory = (catObj) => {
    if (error) setError('');
    setCategories((prev) => {
      const exists = prev.includes(catObj.name);
      const next = exists
        ? prev.filter((name) => name !== catObj.name)
        : [...prev, catObj.name];

      const nextSubs = [];
      for (const name of next) {
        const obj = availableCategoryList.find((c) => c.name === name);
        if (obj) {
          for (const s of obj.subcategories) {
            if (!nextSubs.includes(s)) nextSubs.push(s);
          }
        }
      }
      if (nextSubs.length === 0) {
        setSubcategory('');
      } else if (!nextSubs.includes(subcategory)) {
        setSubcategory(nextSubs[0]);
      }
      return next;
    });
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

  const handleSave = async () => {
    setError('');
    const parsedAmount = parseFloat(amountText.replace(/,/g, ''));
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setError('Enter a valid amount greater than 0.');
      return;
    }
    if (categories.length === 0) {
      setError('Select at least one category.');
      return;
    }

    let splitConfig = null;
    if (includeInSplit) {
      if (effectiveSplitMode === 'linked' && linkedSplit) {
        splitConfig = {
          mode: 'linked',
          splitId: linkedSplit.id,
        };
      } else if (effectiveSplitMode === 'existing') {
        if (!effectiveExistingSplitId) {
          setError('Select an existing split to attach this expense.');
          return;
        }
        splitConfig = {
          mode: 'existing',
          splitId: effectiveExistingSplitId,
        };
      } else {
        const pendingFriends = friendDraft
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const seen = new Set(['you']);
        const names = [];
        for (const rawName of [...friendsList, ...pendingFriends]) {
          const clean = rawName.trim();
          const lower = clean.toLowerCase();
          if (clean.length > 0 && !seen.has(lower)) {
            seen.add(lower);
            names.push(clean);
          }
        }
        if (names.length === 0) {
          setError('Add at least one friend name for the split (e.g. Arun).');
          return;
        }
        splitConfig = {
          mode: 'new',
          names,
        };
      }
    }

    const payload = {
      id: draft?.expenseId || undefined,
      amount: parsedAmount,
      category: categories.join(', '),
      categories,
      subcategory,
      merchant: draft?.merchant || '',
      note: note.trim(),
      sourceApp: draft?.sourceApp || 'Manual',
      sourceNotificationId: draft?.sourceNotificationId || null,
      spentAt: draft?.spentAt || Date.now(),
      isSplit: includeInSplit,
      splitConfig,
    };

    try {
      let confirmMessage = null;
      if (isEditing) {
        const origAmount = Number(draft.amount) || 0;
        const origCategories = resolveInitialCategories(draft);
        const origSub = draft.subcategory || '';
        const priceChanged = Math.abs(parsedAmount - origAmount) > 0.001;
        const categoriesChanged =
          origCategories.join(', ').toLowerCase() !==
            categories.join(', ').toLowerCase() ||
          origSub !== (subcategory || '');

        const lines = [];
        if (priceChanged) {
          lines.push(`Price: ${formatINR(origAmount)} → ${formatINR(parsedAmount)}`);
        }
        if (categoriesChanged) {
          const oldCat = `${origCategories.join(', ')}${origSub ? ` (${origSub})` : ''}`;
          const newCat = `${categories.join(', ')}${subcategory ? ` (${subcategory})` : ''}`;
          lines.push(`Category: ${oldCat} → ${newCat}`);
        }
        if (lines.length === 0) {
          lines.push(
            `Save changes to ${formatINR(parsedAmount)} (${categories.join(', ')})?`
          );
        }
        if (includeInSplit && linkedSplit) {
          lines.push('Linked split totals will also be updated.');
        }
        confirmMessage = lines.join('\n');
      }

      await onSubmitExpense(payload, confirmMessage);
    } catch (e) {
      setError(e?.message || 'Failed to save expense.');
    }
  };

  return (
    <ScrollView
      ref={scrollRef}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: 16 }}
    >
      <View style={styles.headerRow}>
        <Text style={styles.heading}>
          {isEditing ? 'Edit Expense' : 'Save Expense'}
        </Text>
        <CloseButton onPress={onClose} />
      </View>

      {draft.notificationSnippet ? (
        <View style={styles.notifPreviewBox}>
          <View style={styles.notifPreviewHeader}>
            <Text style={styles.notifAppLabel}>{draft.sourceApp}</Text>
            {draft.matchedRuleName ? (
              <Text style={styles.ruleBadge}>{draft.matchedRuleName}</Text>
            ) : null}
          </View>
          {draft.notificationTitle ? (
            <Text style={styles.notifTitle}>{draft.notificationTitle}</Text>
          ) : null}
          <Text style={styles.notifBody} numberOfLines={3}>
            {draft.notificationSnippet}
          </Text>
        </View>
      ) : null}

      <Text style={styles.label}>Amount (₹)</Text>
      <TextInput
        value={amountText}
        onChangeText={(val) => {
          setAmountText(val);
          if (error) setError('');
        }}
        onFocus={(e) => scrollInputIntoView(scrollRef, e)}
        placeholder="0.00"
        placeholderTextColor={theme.textMuted}
        keyboardType="decimal-pad"
        style={styles.amountInput}
      />

      <Text style={styles.label}>Category (tap to select / remove)</Text>
      <View style={styles.chipsWrap}>
        {availableCategoryList.map((cat) => {
          const active = categories.includes(cat.name);
          return (
            <Pressable
              key={cat.name}
              onPress={() => handleToggleCategory(cat)}
              style={[
                styles.chip,
                active && { backgroundColor: cat.color, borderColor: cat.color },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  active && { color: cat.inkColor, fontWeight: '800' },
                ]}
              >
                {cat.name}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {availableSubcategories.length > 0 ? (
        <>
          <Text style={styles.label}>Subcategory</Text>
          <View style={styles.chipsWrap}>
            {availableSubcategories.map((sub) => {
              const active = sub === subcategory;
              return (
                <Pressable
                  key={sub}
                  onPress={() => setSubcategory(sub)}
                  style={[styles.subChip, active && styles.subChipActive]}
                >
                  <Text
                    style={[
                      styles.subChipText,
                      active && styles.subChipTextActive,
                    ]}
                  >
                    {sub}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}

      <Text style={styles.label}>Note (Optional)</Text>
      <TextInput
        value={note}
        onChangeText={setNote}
        onFocus={(e) => scrollInputIntoView(scrollRef, e, 24)}
        placeholder=""
        placeholderTextColor={theme.textMuted}
        multiline
        numberOfLines={4}
        textAlignVertical="top"
        style={styles.noteInput}
      />

      <View style={styles.splitToggleRow}>
        <View style={styles.splitToggleText}>
          <Text style={styles.splitToggleTitle}>Include in Split Expense</Text>
          <Text style={styles.splitToggleSub}>
            Share this payment with friends like GPay Split
          </Text>
        </View>
        <Switch
          value={includeInSplit}
          onValueChange={setIncludeInSplit}
          trackColor={{ false: theme.borderStrong, true: theme.mintDeep }}
          thumbColor="#FFFFFF"
        />
      </View>

      {includeInSplit ? (
        <View style={styles.splitBox}>
          {linkedSplit || (existingSplits && existingSplits.length > 0) ? (
            <View style={styles.splitModeRow}>
              {linkedSplit ? (
                <Pressable
                  onPress={() => setSplitMode('linked')}
                  style={[
                    styles.modeBtn,
                    effectiveSplitMode === 'linked' && styles.modeBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.modeBtnText,
                      effectiveSplitMode === 'linked' && styles.modeBtnTextActive,
                    ]}
                    numberOfLines={1}
                  >
                    Keep Linked
                  </Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => setSplitMode('new')}
                style={[
                  styles.modeBtn,
                  effectiveSplitMode === 'new' && styles.modeBtnActive,
                ]}
              >
                <Text
                  style={[
                    styles.modeBtnText,
                    effectiveSplitMode === 'new' && styles.modeBtnTextActive,
                  ]}
                >
                  Create New
                </Text>
              </Pressable>
              {existingSplits && existingSplits.length > 0 ? (
                <Pressable
                  onPress={() => setSplitMode('existing')}
                  style={[
                    styles.modeBtn,
                    effectiveSplitMode === 'existing' && styles.modeBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.modeBtnText,
                      effectiveSplitMode === 'existing' && styles.modeBtnTextActive,
                    ]}
                  >
                    Existing ({existingSplits.length})
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {effectiveSplitMode === 'linked' && linkedSplit ? (
            <View style={[styles.existingSplitItem, styles.existingSplitItemActive]}>
              <Text style={styles.existingSplitTitle}>{linkedSplit.title}</Text>
              <Text style={styles.existingSplitMeta}>
                Linked split • {formatINR(linkedSplit.totalAmount)} • {linkedSplit.participants?.length || 0} people
              </Text>
            </View>
          ) : effectiveSplitMode === 'existing' && existingSplits?.length > 0 ? (
            <View style={styles.existingSplitList}>
              {existingSplits.map((sp) => {
                const active = sp.id === effectiveExistingSplitId;
                return (
                  <Pressable
                    key={sp.id}
                    onPress={() => setSelectedExistingSplitId(sp.id)}
                    style={[
                      styles.existingSplitItem,
                      active && styles.existingSplitItemActive,
                    ]}
                  >
                    <Text style={styles.existingSplitTitle}>{sp.title}</Text>
                    <Text style={styles.existingSplitMeta}>
                      {formatINR(sp.totalAmount)} • {sp.participants?.length || 0} people
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <View>
              <Text style={styles.splitHint}>
                Add friends to split equally with You:
              </Text>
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
                  onFocus={(e) => scrollInputIntoView(scrollRef, e)}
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
            </View>
          )}
        </View>
      ) : null}

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <View style={styles.actionsRow}>
        {!isEditing && draft.sourceNotificationId ? (
          <Pressable
            onPress={() => onIgnoreNotification(draft.sourceNotificationId)}
            style={styles.ignoreBtn}
          >
            <Text style={styles.ignoreBtnText}>Ignore</Text>
          </Pressable>
        ) : null}

        <Pressable
          onPress={handleSave}
          disabled={saving}
          style={[styles.saveBtn, saving && styles.btnDisabled]}
        >
          <Text style={styles.saveBtnText}>
            {saving
              ? 'Saving...'
              : isEditing
                ? 'Update Expense'
                : 'Save Expense'}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

export function ExpensePromptModal({
  visible,
  draft,
  categories,
  existingSplits,
  allSplits,
  onClose,
  onIgnoreNotification,
  onSaveExpense,
}) {
  const styles = useThemedStyles(createStyles);
  const availableCategoryList = useMemo(
    () => normalizeCategoryList(categories),
    [categories]
  );
  const [cachedDraft, setCachedDraft] = useState(draft);
  const [saving, setSaving] = useState(false);
  const [pendingUpdateConfirm, setPendingUpdateConfirm] = useState(null);

  const isOpen = Boolean(visible && draft);
  const [prevOpen, setPrevOpen] = useState(isOpen);
  const [openSeq, setOpenSeq] = useState(0);

  if (draft && draft !== cachedDraft) {
    setCachedDraft(draft);
  }
  if (isOpen !== prevOpen) {
    setPrevOpen(isOpen);
    if (isOpen) {
      setOpenSeq((n) => n + 1);
      setPendingUpdateConfirm(null);
      setSaving(false);
    }
  }

  const displayDraft = draft || cachedDraft;
  if (!displayDraft) {
    return null;
  }

  const formKey =
    displayDraft.expenseId ||
    displayDraft.sourceNotificationId ||
    String(displayDraft.spentAt || 'new');

  const executeSave = async (payload) => {
    setSaving(true);
    try {
      await onSaveExpense(payload);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitExpense = async (payload, confirmMessage) => {
    if (confirmMessage) {
      setPendingUpdateConfirm({ payload, message: confirmMessage });
      return;
    }
    await executeSave(payload);
  };

  return (
    <>
      <SmoothBottomSheetModal
        visible={isOpen}
        onClose={() => {
          setPendingUpdateConfirm(null);
          onClose?.();
        }}
        sheetStyle={styles.sheet}
      >
        <ExpensePromptForm
          key={`${formKey}-${openSeq}`}
          draft={displayDraft}
          availableCategoryList={availableCategoryList}
          existingSplits={existingSplits}
          allSplits={allSplits}
          saving={saving}
          onClose={onClose}
          onIgnoreNotification={onIgnoreNotification}
          onSubmitExpense={handleSubmitExpense}
        />
      </SmoothBottomSheetModal>

      <ThemedConfirmModal
        visible={pendingUpdateConfirm != null}
        title="Confirm Update?"
        message={pendingUpdateConfirm?.message || ''}
        confirmLabel="Update"
        onCancel={() => setPendingUpdateConfirm(null)}
        onConfirm={async () => {
          const target = pendingUpdateConfirm;
          setPendingUpdateConfirm(null);
          if (target?.payload) {
            await executeSave(target.payload);
          }
        }}
      />
    </>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    sheet: {
      backgroundColor: theme.bg,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      borderTopWidth: 1,
      borderColor: theme.border,
      padding: 20,
      maxHeight: '90%',
    },
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    heading: {
      fontSize: 20,
      fontWeight: '800',
      letterSpacing: -0.4,
      color: theme.textPrimary,
    },
    notifPreviewBox: {
      backgroundColor: theme.surface,
      borderRadius: 14,
      padding: 12,
      borderWidth: 1,
      borderColor: theme.border,
      marginBottom: 14,
    },
    notifPreviewHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 4,
    },
    notifAppLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.skyInk,
    },
    ruleBadge: {
      fontSize: 10,
      fontWeight: '700',
      color: theme.mintDeep,
      backgroundColor: theme.mintSoft,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 999,
    },
    notifTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.textPrimary,
      marginBottom: 2,
    },
    notifBody: {
      fontSize: 12,
      lineHeight: 17,
      color: theme.textSecondary,
    },
    label: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.textSecondary,
      marginBottom: 6,
    },
    amountInput: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 24,
      fontWeight: '800',
      letterSpacing: -0.5,
      color: theme.textPrimary,
      marginBottom: 14,
    },
    chipsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginBottom: 14,
    },
    chip: {
      paddingHorizontal: 13,
      paddingVertical: 7,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      backgroundColor: theme.surface,
    },
    chipText: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    subChip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 10,
      backgroundColor: theme.surfaceAlt,
    },
    subChipActive: {
      backgroundColor: theme.butter,
    },
    subChipText: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    subChipTextActive: {
      color: theme.onPastel,
      fontWeight: '800',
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
    noteInput: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 12,
      minHeight: 104,
      fontSize: 15,
      lineHeight: 21,
      color: theme.textPrimary,
      marginBottom: 14,
    },
    splitToggleRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: theme.surface,
      borderRadius: 14,
      padding: 12,
      borderWidth: 1,
      borderColor: theme.border,
      marginBottom: 12,
    },
    splitToggleText: {
      flex: 1,
      paddingRight: 10,
    },
    splitToggleTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    splitToggleSub: {
      fontSize: 12,
      color: theme.textSecondary,
      marginTop: 2,
    },
    splitBox: {
      backgroundColor: theme.surface,
      borderRadius: 14,
      padding: 12,
      borderWidth: 1,
      borderColor: theme.border,
      marginBottom: 12,
    },
    splitModeRow: {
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
    existingSplitList: {
      gap: 6,
    },
    existingSplitItem: {
      backgroundColor: theme.bg,
      borderRadius: 10,
      padding: 10,
      borderWidth: 1,
      borderColor: theme.border,
    },
    existingSplitItemActive: {
      borderColor: theme.mintDeep,
      backgroundColor: theme.mintSoft,
    },
    existingSplitTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    existingSplitMeta: {
      fontSize: 11,
      color: theme.textSecondary,
      marginTop: 2,
    },
    splitHint: {
      fontSize: 12,
      color: theme.textSecondary,
      marginBottom: 8,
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
    },
    friendInput: {
      flex: 1,
      backgroundColor: theme.bg,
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
    actionsRow: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 4,
      marginBottom: 10,
    },
    ignoreBtn: {
      backgroundColor: theme.surfaceAlt,
      borderRadius: 14,
      paddingVertical: 13,
      paddingHorizontal: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    ignoreBtnText: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.textSecondary,
    },
    saveBtn: {
      flex: 1,
      backgroundColor: theme.ink,
      borderRadius: 14,
      paddingVertical: 13,
      alignItems: 'center',
      justifyContent: 'center',
    },
    saveBtnText: {
      fontSize: 14,
      fontWeight: '800',
      color: theme.onInk,
    },
    btnDisabled: {
      opacity: 0.6,
    },
  });
