import { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { EXPENSE_CATEGORIES, formatINR } from '../constants/categories';
import { DARK_THEME } from '../constants/theme';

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
      setError(e?.message || 'Failed to save encrypted expense.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView showsVerticalScrollIndicator={false}>
      <View style={styles.headerRow}>
        <View style={styles.headerTitleWrap}>
          <View style={styles.dotRow}>
            <View style={styles.redDot} />
            <Text style={styles.eyebrow}>
              {draft.sourceNotificationId
                ? 'DETECTED FROM NOTIFICATION'
                : 'TRACK NEW EXPENSE'}
            </Text>
          </View>
          <Text style={styles.heading}>Save Encrypted Expense</Text>
        </View>
        <Pressable onPress={onClose} style={styles.closePill}>
          <Text style={styles.closeText}>Later</Text>
        </Pressable>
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
        placeholder="0.00"
        placeholderTextColor={DARK_THEME.textMuted}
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
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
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
        placeholder="e.g. HDFC UPI, Swiggy, Local Store"
        placeholderTextColor={DARK_THEME.textMuted}
        style={styles.input}
      />

      <Text style={styles.label}>Note (Optional)</Text>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="e.g. Morning coffee & veggies"
        placeholderTextColor={DARK_THEME.textMuted}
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
          trackColor={{ false: DARK_THEME.border, true: DARK_THEME.accent }}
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
                placeholder="e.g. Arun, Priya"
                placeholderTextColor={DARK_THEME.textMuted}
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
            {saving ? 'Encrypting...' : 'Encrypt & Save Expense'}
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
  if (!visible || !draft) {
    return null;
  }

  const formKey = draft.sourceNotificationId || String(draft.spentAt || 'new');

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <ExpensePromptForm
            key={formKey}
            draft={draft}
            existingSplits={existingSplits}
            onClose={onClose}
            onIgnoreNotification={onIgnoreNotification}
            onSaveExpense={onSaveExpense}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: DARK_THEME.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: DARK_THEME.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: DARK_THEME.border,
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
  dotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  redDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: DARK_THEME.accent,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    color: DARK_THEME.accentBright,
  },
  heading: {
    fontSize: 20,
    fontWeight: '800',
    color: DARK_THEME.textPrimary,
  },
  closePill: {
    backgroundColor: DARK_THEME.surfaceElevated,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  closeText: {
    fontSize: 12,
    fontWeight: '600',
    color: DARK_THEME.textSecondary,
  },
  notifPreviewBox: {
    backgroundColor: DARK_THEME.surfaceAlt,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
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
    color: DARK_THEME.infoSoftText,
  },
  ruleBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: DARK_THEME.accentSoftText,
    backgroundColor: DARK_THEME.accentSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  notifTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: DARK_THEME.textPrimary,
    marginBottom: 2,
  },
  notifBody: {
    fontSize: 12,
    lineHeight: 17,
    color: DARK_THEME.textSecondary,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: DARK_THEME.textSecondary,
    marginBottom: 6,
  },
  amountInput: {
    backgroundColor: DARK_THEME.surfaceAlt,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 22,
    fontWeight: '800',
    color: DARK_THEME.textPrimary,
    marginBottom: 14,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
    backgroundColor: DARK_THEME.surfaceAlt,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: DARK_THEME.textSecondary,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  subChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: DARK_THEME.surfaceAlt,
  },
  subChipActive: {
    backgroundColor: DARK_THEME.accent,
  },
  subChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: DARK_THEME.textSecondary,
  },
  subChipTextActive: {
    color: DARK_THEME.bg,
    fontWeight: '700',
  },
  input: {
    backgroundColor: DARK_THEME.surfaceAlt,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: DARK_THEME.textPrimary,
    marginBottom: 12,
  },
  splitToggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: DARK_THEME.surfaceAlt,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
    marginBottom: 12,
  },
  splitToggleText: {
    flex: 1,
    paddingRight: 10,
  },
  splitToggleTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: DARK_THEME.textPrimary,
  },
  splitToggleSub: {
    fontSize: 12,
    color: DARK_THEME.textSecondary,
    marginTop: 2,
  },
  splitBox: {
    backgroundColor: DARK_THEME.surfaceAlt,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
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
    borderRadius: 8,
    backgroundColor: DARK_THEME.surfaceElevated,
    alignItems: 'center',
  },
  modeBtnActive: {
    backgroundColor: DARK_THEME.accent,
  },
  modeBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: DARK_THEME.textSecondary,
  },
  modeBtnTextActive: {
    color: DARK_THEME.bg,
    fontWeight: '700',
  },
  existingSplitList: {
    gap: 6,
  },
  existingSplitItem: {
    backgroundColor: DARK_THEME.surface,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
  },
  existingSplitItemActive: {
    borderColor: DARK_THEME.accent,
    backgroundColor: DARK_THEME.surfaceElevated,
  },
  existingSplitTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: DARK_THEME.textPrimary,
  },
  existingSplitMeta: {
    fontSize: 11,
    color: DARK_THEME.textSecondary,
    marginTop: 2,
  },
  splitHint: {
    fontSize: 12,
    color: DARK_THEME.textSecondary,
    marginBottom: 8,
  },
  errorText: {
    color: DARK_THEME.danger,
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
    backgroundColor: DARK_THEME.surfaceElevated,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ignoreBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: DARK_THEME.textSecondary,
  },
  saveBtn: {
    flex: 1,
    backgroundColor: DARK_THEME.accent,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: DARK_THEME.bg,
  },
  btnDisabled: {
    opacity: 0.6,
  },
});
