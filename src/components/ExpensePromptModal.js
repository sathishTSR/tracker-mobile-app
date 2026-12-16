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
import { EXPENSE_CATEGORIES, formatINR } from '../constants/categories';
import { PASTEL_THEME } from '../constants/theme';
import { scrollInputIntoView, useKeyboardHeight } from '../utils/keyboard';
import { CloseButton } from './CloseButton';
import { SmoothBottomSheetModal } from './SmoothBottomSheetModal';

function ExpensePromptForm({
  draft,
  existingSplits,
  onClose,
  onIgnoreNotification,
  onSaveExpense,
}) {
  const initialCategoryObj =
    EXPENSE_CATEGORIES.find((c) => c.name === (draft.category || 'Meal')) ||
    EXPENSE_CATEGORIES[0];

  const [amountText, setAmountText] = useState(
    draft.amount != null && Number(draft.amount) > 0 ? String(draft.amount) : ''
  );
  const [category, setCategory] = useState(initialCategoryObj.name);
  const [subcategory, setSubcategory] = useState(
    draft.subcategory || initialCategoryObj.subcategories[0]
  );
  const [merchant, setMerchant] = useState(draft.merchant || '');
  const [note, setNote] = useState(draft.note || '');
  const [includeInSplit, setIncludeInSplit] = useState(Boolean(draft.isSplit));
  const [splitMode, setSplitMode] = useState('new');
  const [selectedExistingSplitId, setSelectedExistingSplitId] = useState(
    existingSplits?.[0]?.id || null
  );
  const [participantsText, setParticipantsText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const scrollRef = useRef(null);
  const keyboardHeight = useKeyboardHeight();

  const activeCategoryObj = useMemo(
    () =>
      EXPENSE_CATEGORIES.find((c) => c.name === category) ||
      EXPENSE_CATEGORIES[0],
    [category]
  );

  const handleSelectCategory = (catObj) => {
    setCategory(catObj.name);
    setSubcategory(catObj.subcategories[0]);
  };

  const handleSave = async () => {
    setError('');
    const parsedAmount = parseFloat(amountText.replace(/,/g, ''));
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setError('Enter a valid amount greater than 0.');
      return;
    }

    let splitConfig = null;
    if (includeInSplit) {
      if (splitMode === 'existing' && selectedExistingSplitId) {
        splitConfig = {
          mode: 'existing',
          splitId: selectedExistingSplitId,
        };
      } else {
        const names = participantsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        if (names.length === 0) {
          setError('Enter at least one friend name for the split (e.g. Arun, Priya).');
          return;
        }
        splitConfig = {
          mode: 'new',
          names,
        };
      }
    }

    setSaving(true);
    try {
      await onSaveExpense({
        id: draft?.expenseId || undefined,
        amount: parsedAmount,
        category,
        subcategory,
        merchant: merchant.trim(),
        note: note.trim(),
        sourceApp: draft?.sourceApp || 'Manual',
        sourceNotificationId: draft?.sourceNotificationId || null,
        spentAt: draft?.spentAt || Date.now(),
        isSplit: includeInSplit,
        splitConfig,
      });
    } catch (e) {
      setError(e?.message || 'Failed to save expense.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      ref={scrollRef}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: keyboardHeight + 16 }}
    >
      <View style={styles.headerRow}>
        <View style={styles.headerTitleWrap}>
          <View style={styles.eyebrowPill}>
            <View style={styles.eyebrowDot} />
            <Text style={styles.eyebrow}>
              {draft.sourceNotificationId
                ? 'DETECTED FROM NOTIFICATION'
                : 'NEW EXPENSE'}
            </Text>
          </View>
          <Text style={styles.heading}>Save Expense</Text>
        </View>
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
        placeholderTextColor={PASTEL_THEME.textMuted}
        keyboardType="decimal-pad"
        style={styles.amountInput}
      />

      <Text style={styles.label}>Category</Text>
      <View style={styles.chipsWrap}>
        {EXPENSE_CATEGORIES.map((cat) => {
          const active = cat.name === category;
          return (
            <Pressable
              key={cat.name}
              onPress={() => handleSelectCategory(cat)}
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

      <Text style={styles.label}>Subcategory</Text>
      <View style={styles.chipsWrap}>
        {activeCategoryObj.subcategories.map((sub) => {
          const active = sub === subcategory;
          return (
            <Pressable
              key={sub}
              onPress={() => setSubcategory(sub)}
              style={[styles.subChip, active && styles.subChipActive]}
            >
              <Text style={[styles.subChipText, active && styles.subChipTextActive]}>
                {sub}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.label}>Paid To / Merchant (Optional)</Text>
      <TextInput
        value={merchant}
        onChangeText={setMerchant}
        onFocus={(e) => scrollInputIntoView(scrollRef, e)}
        placeholder="e.g. HDFC UPI, Swiggy, Local Store"
        placeholderTextColor={PASTEL_THEME.textMuted}
        style={styles.input}
      />

      <Text style={styles.label}>Note (Optional)</Text>
      <TextInput
        value={note}
        onChangeText={setNote}
        onFocus={(e) => scrollInputIntoView(scrollRef, e)}
        placeholder="e.g. Morning coffee & veggies"
        placeholderTextColor={PASTEL_THEME.textMuted}
        style={styles.input}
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
          trackColor={{ false: PASTEL_THEME.borderStrong, true: PASTEL_THEME.mintDeep }}
          thumbColor="#FFFFFF"
        />
      </View>

      {includeInSplit ? (
        <View style={styles.splitBox}>
          {existingSplits && existingSplits.length > 0 ? (
            <View style={styles.splitModeRow}>
              <Pressable
                onPress={() => setSplitMode('new')}
                style={[
                  styles.modeBtn,
                  splitMode === 'new' && styles.modeBtnActive,
                ]}
              >
                <Text
                  style={[
                    styles.modeBtnText,
                    splitMode === 'new' && styles.modeBtnTextActive,
                  ]}
                >
                  Create New Split
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setSplitMode('existing')}
                style={[
                  styles.modeBtn,
                  splitMode === 'existing' && styles.modeBtnActive,
                ]}
              >
                <Text
                  style={[
                    styles.modeBtnText,
                    splitMode === 'existing' && styles.modeBtnTextActive,
                  ]}
                >
                  Existing Split ({existingSplits.length})
                </Text>
              </Pressable>
            </View>
          ) : null}

          {splitMode === 'existing' && existingSplits?.length > 0 ? (
            <View style={styles.existingSplitList}>
              {existingSplits.map((sp) => {
                const active = sp.id === selectedExistingSplitId;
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
                Enter friends to split equally with You (comma-separated):
              </Text>
              <TextInput
                value={participantsText}
                onChangeText={setParticipantsText}
                onFocus={(e) => scrollInputIntoView(scrollRef, e)}
                placeholder="e.g. Arun, Priya"
                placeholderTextColor={PASTEL_THEME.textMuted}
                style={styles.input}
              />
            </View>
          )}
        </View>
      ) : null}

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <View style={styles.actionsRow}>
        {draft.sourceNotificationId ? (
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
            {saving ? 'Saving...' : 'Save Expense'}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

export function ExpensePromptModal({
  visible,
  draft,
  existingSplits,
  onClose,
  onIgnoreNotification,
  onSaveExpense,
}) {
  const [cachedDraft, setCachedDraft] = useState(draft);
  if (draft && draft !== cachedDraft) {
    setCachedDraft(draft);
  }

  const displayDraft = draft || cachedDraft;
  if (!displayDraft) {
    return null;
  }

  const isOpen = Boolean(visible && draft);
  const formKey =
    displayDraft.sourceNotificationId ||
    String(displayDraft.spentAt || 'new');

  return (
    <SmoothBottomSheetModal
      visible={isOpen}
      onClose={onClose}
      sheetStyle={styles.sheet}
    >
      <ExpensePromptForm
        key={formKey}
        draft={displayDraft}
        existingSplits={existingSplits}
        onClose={onClose}
        onIgnoreNotification={onIgnoreNotification}
        onSaveExpense={onSaveExpense}
      />
    </SmoothBottomSheetModal>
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
    maxHeight: '90%',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  headerTitleWrap: {
    flex: 1,
    paddingRight: 10,
  },
  eyebrowPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: PASTEL_THEME.butterSoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 6,
  },
  eyebrowDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: PASTEL_THEME.butterInk,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: PASTEL_THEME.butterInk,
  },
  heading: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
    color: PASTEL_THEME.textPrimary,
  },
  notifPreviewBox: {
    backgroundColor: PASTEL_THEME.surface,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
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
    color: PASTEL_THEME.skyInk,
  },
  ruleBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: PASTEL_THEME.mintDeep,
    backgroundColor: PASTEL_THEME.mintSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  notifTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: PASTEL_THEME.textPrimary,
    marginBottom: 2,
  },
  notifBody: {
    fontSize: 12,
    lineHeight: 17,
    color: PASTEL_THEME.textSecondary,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: PASTEL_THEME.textSecondary,
    marginBottom: 6,
  },
  amountInput: {
    backgroundColor: PASTEL_THEME.surface,
    borderWidth: 1,
    borderColor: PASTEL_THEME.borderStrong,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
    color: PASTEL_THEME.textPrimary,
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
    borderColor: PASTEL_THEME.borderStrong,
    backgroundColor: PASTEL_THEME.surface,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: PASTEL_THEME.textSecondary,
  },
  subChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: PASTEL_THEME.surfaceAlt,
  },
  subChipActive: {
    backgroundColor: PASTEL_THEME.butter,
  },
  subChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: PASTEL_THEME.textSecondary,
  },
  subChipTextActive: {
    color: PASTEL_THEME.butterInk,
    fontWeight: '800',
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
  splitToggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: PASTEL_THEME.surface,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
    marginBottom: 12,
  },
  splitToggleText: {
    flex: 1,
    paddingRight: 10,
  },
  splitToggleTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: PASTEL_THEME.textPrimary,
  },
  splitToggleSub: {
    fontSize: 12,
    color: PASTEL_THEME.textSecondary,
    marginTop: 2,
  },
  splitBox: {
    backgroundColor: PASTEL_THEME.surface,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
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
    backgroundColor: PASTEL_THEME.surfaceAlt,
    alignItems: 'center',
  },
  modeBtnActive: {
    backgroundColor: PASTEL_THEME.ink,
  },
  modeBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: PASTEL_THEME.textSecondary,
  },
  modeBtnTextActive: {
    color: PASTEL_THEME.surface,
    fontWeight: '700',
  },
  existingSplitList: {
    gap: 6,
  },
  existingSplitItem: {
    backgroundColor: PASTEL_THEME.bg,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
  },
  existingSplitItemActive: {
    borderColor: PASTEL_THEME.mintDeep,
    backgroundColor: PASTEL_THEME.mintSoft,
  },
  existingSplitTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: PASTEL_THEME.textPrimary,
  },
  existingSplitMeta: {
    fontSize: 11,
    color: PASTEL_THEME.textSecondary,
    marginTop: 2,
  },
  splitHint: {
    fontSize: 12,
    color: PASTEL_THEME.textSecondary,
    marginBottom: 8,
  },
  errorText: {
    color: PASTEL_THEME.danger,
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
    backgroundColor: PASTEL_THEME.surfaceAlt,
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ignoreBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: PASTEL_THEME.textSecondary,
  },
  saveBtn: {
    flex: 1,
    backgroundColor: PASTEL_THEME.ink,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: PASTEL_THEME.surface,
  },
  btnDisabled: {
    opacity: 0.6,
  },
});
