import { useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  CATEGORY_COLOR_SWATCHES,
  normalizeCategoryList,
} from '../constants/categories';
import { useAppTheme, useThemedStyles } from '../constants/theme';
import { scrollInputIntoView, useKeyboardHeight } from '../utils/keyboard';
import { CheckIcon, PencilIcon, PlusIcon, TrashIcon } from './Icons';
import { ThemedConfirmModal } from './ThemedConfirmModal';

export function CategoryManagerSection({
  categories,
  onSaveCategories,
  onResetCategories,
}) {
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const list = normalizeCategoryList(categories);
  const keyboardHeight = useKeyboardHeight();
  const formScrollRef = useRef(null);

  const [editingIndex, setEditingIndex] = useState(null); // null = list view, -1 = new, >=0 = edit
  const [nameDraft, setNameDraft] = useState('');
  const [selectedSwatch, setSelectedSwatch] = useState(
    CATEGORY_COLOR_SWATCHES[0]
  );
  const [subList, setSubList] = useState([]);
  const [subDraft, setSubDraft] = useState('');
  const [formError, setFormError] = useState('');
  const [confirmState, setConfirmState] = useState(null);

  const openCreateForm = () => {
    setFormError('');
    setEditingIndex(-1);
    setNameDraft('');
    setSelectedSwatch(CATEGORY_COLOR_SWATCHES[list.length % CATEGORY_COLOR_SWATCHES.length]);
    setSubList([]);
    setSubDraft('');
  };

  const openEditForm = (cat, index) => {
    setFormError('');
    setEditingIndex(index);
    setNameDraft(cat.name);
    setSelectedSwatch({
      color: cat.color || '#D6D3C6',
      inkColor: cat.inkColor || '#18191C',
    });
    setSubList(Array.isArray(cat.subcategories) ? [...cat.subcategories] : []);
    setSubDraft('');
  };

  const handleAddSubcategory = () => {
    const parts = subDraft
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) {
      return;
    }
    setSubList((prev) => {
      const next = [...prev];
      for (const item of parts) {
        if (!next.some((existing) => existing.toLowerCase() === item.toLowerCase())) {
          next.push(item);
        }
      }
      return next;
    });
    setSubDraft('');
  };

  const handleRemoveSubcategory = (target) => {
    const lower = target.toLowerCase();
    setSubList((prev) => prev.filter((item) => item.toLowerCase() !== lower));
  };

  const handleSaveForm = () => {
    const trimmedName = nameDraft.trim();
    if (!trimmedName) {
      setFormError('Enter a category name.');
      return;
    }

    const duplicate = list.some(
      (cat, idx) =>
        idx !== editingIndex &&
        cat.name.toLowerCase() === trimmedName.toLowerCase()
    );
    if (duplicate) {
      setFormError('A category with this name already exists.');
      return;
    }

    const pendingSubs = subDraft
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const mergedSubs = [...subList];
    for (const s of pendingSubs) {
      if (!mergedSubs.some((existing) => existing.toLowerCase() === s.toLowerCase())) {
        mergedSubs.push(s);
      }
    }

    const updatedCat = {
      name: trimmedName,
      color: selectedSwatch.color,
      inkColor: selectedSwatch.inkColor,
      subcategories: mergedSubs.length > 0 ? mergedSubs : ['General'],
    };

    const next = [...list];
    if (editingIndex === -1) {
      next.push(updatedCat);
    } else if (editingIndex >= 0 && editingIndex < next.length) {
      next[editingIndex] = updatedCat;
    }

    onSaveCategories?.(next);
    setEditingIndex(null);
  };

  const handleDeleteCategory = (index) => {
    if (list.length <= 1) {
      return;
    }
    const target = list[index];
    setConfirmState({
      type: 'delete',
      index,
      title: `Delete "${target.name}"?`,
      message:
        'Past expenses using this category keep their labels, and backups remain compatible.',
      confirmLabel: 'Delete',
      destructive: true,
    });
  };

  if (editingIndex !== null) {
    return (
      <ScrollView
        ref={formScrollRef}
        style={styles.flexBody}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: keyboardHeight + 24 }}
      >
        <View style={styles.formHeaderRow}>
          <Text style={styles.sectionHeading}>
            {editingIndex === -1 ? 'Create Category' : 'Edit Category'}
          </Text>
          <Pressable
            onPress={() => setEditingIndex(null)}
            hitSlop={6}
            style={({ pressed }) => [pressed && styles.pressed]}
          >
            <Text style={styles.cancelLink}>Cancel</Text>
          </Pressable>
        </View>

        <Text style={styles.label}>Category Name</Text>
        <TextInput
          value={nameDraft}
          onChangeText={(val) => {
            setNameDraft(val);
            if (formError) setFormError('');
          }}
          onFocus={(e) => scrollInputIntoView(formScrollRef, e)}
          placeholder="e.g. Subscriptions, Travel"
          placeholderTextColor={theme.textMuted}
          style={styles.input}
        />

        <Text style={styles.label}>Tag Color</Text>
        <View style={styles.swatchRow}>
          {CATEGORY_COLOR_SWATCHES.map((swatch) => {
            const active =
              swatch.color.toLowerCase() === selectedSwatch.color.toLowerCase();
            return (
              <Pressable
                key={swatch.color}
                onPress={() => setSelectedSwatch(swatch)}
                style={[
                  styles.swatchCircle,
                  { backgroundColor: swatch.color },
                  active && styles.swatchCircleActive,
                ]}
                accessibilityLabel={swatch.label}
              >
                {active ? <CheckIcon color={swatch.inkColor} size={14} /> : null}
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Subcategories</Text>
        {subList.length > 0 ? (
          <View style={styles.chipsWrap}>
            {subList.map((sub) => (
              <View key={sub} style={styles.subChip}>
                <Text style={styles.subChipText}>{sub}</Text>
                <Pressable
                  onPress={() => handleRemoveSubcategory(sub)}
                  hitSlop={6}
                  style={styles.subRemoveBtn}
                  accessibilityLabel={`Remove ${sub}`}
                >
                  <Text style={styles.subRemoveText}>✕</Text>
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.subAddRow}>
          <TextInput
            value={subDraft}
            onChangeText={setSubDraft}
            onFocus={(e) => scrollInputIntoView(formScrollRef, e)}
            placeholder="e.g. Metro, Cab"
            placeholderTextColor={theme.textMuted}
            style={styles.subInput}
            onSubmitEditing={handleAddSubcategory}
          />
          <Pressable
            onPress={handleAddSubcategory}
            style={({ pressed }) => [
              styles.subAddBtn,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.subAddText}>+ Add</Text>
          </Pressable>
        </View>

        {formError ? <Text style={styles.errorText}>{formError}</Text> : null}

        <Pressable
          onPress={handleSaveForm}
          style={({ pressed }) => [
            styles.primaryBtn,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.primaryBtnText}>
            {editingIndex === -1 ? 'Add Category' : 'Save Changes'}
          </Text>
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <>
      <View style={styles.flexBody}>
        <View style={styles.topActionRow}>
          <Pressable
            onPress={openCreateForm}
            style={({ pressed }) => [
              styles.addNewBtn,
              pressed && styles.pressed,
            ]}
          >
            <PlusIcon color={theme.onInk} size={13} />
            <Text style={styles.addNewBtnText}>Add Category</Text>
          </Pressable>

          <Pressable
            onPress={() =>
              setConfirmState({
                type: 'reset',
                title: 'Reset Default Categories?',
                message:
                  'Restore the built-in category list? Existing expenses remain untouched.',
                confirmLabel: 'Reset',
                destructive: false,
              })
            }
            style={({ pressed }) => [
              styles.resetBtn,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.resetBtnText}>Restore Defaults</Text>
          </Pressable>
        </View>

        <ScrollView
          style={styles.flexBody}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
        >
          {list.map((cat, idx) => (
            <View key={cat.name} style={styles.catCard}>
              <View style={styles.catCardTop}>
                <View style={styles.catTitleWrap}>
                  <View
                    style={[styles.catBadge, { backgroundColor: cat.color }]}
                  >
                    <Text style={[styles.catBadgeText, { color: cat.inkColor }]}>
                      {cat.name}
                    </Text>
                  </View>
                </View>

                <View style={styles.catActions}>
                  <Pressable
                    onPress={() => openEditForm(cat, idx)}
                    style={({ pressed }) => [
                      styles.iconBtn,
                      pressed && styles.pressed,
                    ]}
                    accessibilityLabel={`Edit ${cat.name}`}
                  >
                    <PencilIcon color={theme.ink} size={14} />
                  </Pressable>
                  {list.length > 1 ? (
                    <Pressable
                      onPress={() => handleDeleteCategory(idx)}
                      style={({ pressed }) => [
                        styles.iconBtn,
                        styles.deleteIconBtn,
                        pressed && styles.pressed,
                      ]}
                      accessibilityLabel={`Delete ${cat.name}`}
                    >
                      <TrashIcon color={theme.danger} size={14} />
                    </Pressable>
                  ) : null}
                </View>
              </View>

              {cat.subcategories.length > 0 ? (
                <Text style={styles.subsSummary} numberOfLines={2}>
                  {cat.subcategories.join(' • ')}
                </Text>
              ) : null}
            </View>
          ))}
        </ScrollView>
      </View>

      <ThemedConfirmModal
        visible={confirmState != null}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel || 'Confirm'}
        destructive={Boolean(confirmState?.destructive)}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => {
          const action = confirmState;
          setConfirmState(null);
          if (action?.type === 'delete') {
            const next = list.filter((_, i) => i !== action.index);
            onSaveCategories?.(next);
          } else if (action?.type === 'reset') {
            onResetCategories?.();
          }
        }}
      />
    </>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    flexBody: {
      flex: 1,
    },
    topActionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      marginBottom: 14,
    },
    addNewBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: theme.ink,
      borderRadius: 999,
      paddingHorizontal: 14,
      paddingVertical: 9,
    },
    addNewBtnText: {
      fontSize: 13,
      fontWeight: '800',
      color: theme.onInk,
    },
    resetBtn: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    resetBtnText: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.textSecondary,
    },
    listContent: {
      gap: 10,
      paddingBottom: 24,
    },
    catCard: {
      backgroundColor: theme.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 14,
    },
    catCardTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 10,
    },
    catTitleWrap: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
    },
    catBadge: {
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: 999,
    },
    catBadgeText: {
      fontSize: 13,
      fontWeight: '800',
    },
    catActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    iconBtn: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: theme.bg,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    deleteIconBtn: {
      backgroundColor: theme.dangerBg,
      borderColor: theme.dangerBorder,
    },
    subsSummary: {
      fontSize: 12,
      color: theme.textSecondary,
      marginTop: 8,
      lineHeight: 17,
    },
    formHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },
    sectionHeading: {
      fontSize: 16,
      fontWeight: '800',
      color: theme.textPrimary,
    },
    cancelLink: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.textSecondary,
    },
    label: {
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.7,
      color: theme.textMuted,
      textTransform: 'uppercase',
      marginTop: 12,
      marginBottom: 6,
    },
    input: {
      backgroundColor: theme.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.border,
      paddingHorizontal: 14,
      paddingVertical: 11,
      fontSize: 15,
      fontWeight: '600',
      color: theme.textPrimary,
    },
    swatchRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
    },
    swatchCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: theme.border,
    },
    swatchCircleActive: {
      borderWidth: 2,
      borderColor: theme.ink,
    },
    chipsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginBottom: 8,
    },
    subChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: theme.butterSoft,
      borderWidth: 1,
      borderColor: theme.butter,
      borderRadius: 999,
      paddingLeft: 12,
      paddingRight: 8,
      paddingVertical: 6,
    },
    subChipText: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.butterInk,
    },
    subRemoveBtn: {
      paddingHorizontal: 2,
    },
    subRemoveText: {
      fontSize: 11,
      fontWeight: '800',
      color: theme.butterInk,
    },
    subAddRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 14,
    },
    subInput: {
      flex: 1,
      backgroundColor: theme.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.border,
      paddingHorizontal: 14,
      paddingVertical: 10,
      fontSize: 14,
      color: theme.textPrimary,
    },
    subAddBtn: {
      backgroundColor: theme.surfaceAlt,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    subAddText: {
      fontSize: 13,
      fontWeight: '800',
      color: theme.ink,
    },
    errorText: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.danger,
      marginBottom: 10,
    },
    primaryBtn: {
      backgroundColor: theme.ink,
      borderRadius: 14,
      paddingVertical: 13,
      alignItems: 'center',
      marginTop: 4,
    },
    primaryBtnText: {
      fontSize: 14,
      fontWeight: '800',
      color: theme.onInk,
    },
    pressed: {
      opacity: 0.78,
    },
  });
