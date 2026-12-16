import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PASTEL_THEME } from '../constants/theme';
import { triggerLayoutEase } from '../utils/animations';
import { useKeyboardHeight } from '../utils/keyboard';
import { CloseButton } from './CloseButton';
import { CloseIcon } from './Icons';
import { SmoothBottomSheetModal } from './SmoothBottomSheetModal';

export function AppsModal({
  visible,
  apps,
  loadingApps,
  allowedPackages,
  onClose,
  onTogglePackage,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showSelectedOnly, setShowSelectedOnly] = useState(false);
  const keyboardHeight = useKeyboardHeight();

  const allowedSet = useMemo(() => new Set(allowedPackages), [allowedPackages]);

  const filteredApps = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return apps
      .filter((app) => {
        if (showSelectedOnly && !allowedSet.has(app.packageName)) {
          return false;
        }
        if (!query) {
          return true;
        }
        return (
          app.appName.toLowerCase().includes(query) ||
          app.packageName.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => {
        const aSelected = allowedSet.has(a.packageName) ? 0 : 1;
        const bSelected = allowedSet.has(b.packageName) ? 0 : 1;
        if (aSelected !== bSelected) {
          return aSelected - bSelected;
        }
        return a.appName.localeCompare(b.appName);
      });
  }, [apps, allowedSet, searchQuery, showSelectedOnly]);

  const renderAppItem = ({ item }) => {
    const enabled = allowedSet.has(item.packageName);

    return (
      <Pressable
        onPress={() => onTogglePackage(item.packageName)}
        style={[styles.appRow, enabled && styles.appRowSelected]}
      >
        <Text style={styles.appName} numberOfLines={1}>
          {item.appName}
        </Text>

        <Switch
          value={enabled}
          onValueChange={() => onTogglePackage(item.packageName)}
          trackColor={{ false: PASTEL_THEME.borderStrong, true: PASTEL_THEME.mintDeep }}
          thumbColor="#FFFFFF"
        />
      </Pressable>
    );
  };

  return (
    <SmoothBottomSheetModal
      visible={visible}
      onClose={onClose}
      sheetStyle={[
        styles.sheet,
        { paddingBottom: keyboardHeight > 0 ? keyboardHeight : 18 },
      ]}
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Monitored Apps</Text>
          <Text style={styles.subtitle}>
            {allowedPackages.length}{' '}
            {allowedPackages.length === 1 ? 'app' : 'apps'} enabled
          </Text>
        </View>
        <CloseButton onPress={onClose} />
      </View>

      <View style={styles.searchRow}>
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search apps (e.g. Gmail, Messages)..."
          placeholderTextColor={PASTEL_THEME.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.searchInput}
        />
        {searchQuery ? (
          <Pressable
            onPress={() => setSearchQuery('')}
            style={styles.clearSearchBtn}
            accessibilityLabel="Clear search"
          >
            <CloseIcon color={PASTEL_THEME.textSecondary} size={13} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.filterChipsRow}>
        <Pressable
          onPress={() => {
            triggerLayoutEase();
            setShowSelectedOnly(false);
          }}
          style={[styles.chip, !showSelectedOnly && styles.chipActive]}
        >
          <Text
            style={[
              styles.chipText,
              !showSelectedOnly && styles.chipTextActive,
            ]}
          >
            All ({apps.length})
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            triggerLayoutEase();
            setShowSelectedOnly(true);
          }}
          style={[styles.chip, showSelectedOnly && styles.chipActive]}
        >
          <Text
            style={[
              styles.chipText,
              showSelectedOnly && styles.chipTextActive,
            ]}
          >
            Enabled ({allowedPackages.length})
          </Text>
        </Pressable>
      </View>

      {loadingApps && apps.length === 0 ? (
        <View style={styles.loadingState}>
          <ActivityIndicator size="large" color={PASTEL_THEME.mintDeep} />
          <Text style={styles.loadingText}>Loading installed apps...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredApps}
          keyExtractor={(item) => item.packageName}
          renderItem={renderAppItem}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={
            filteredApps.length === 0
              ? styles.emptyContainer
              : styles.listContent
          }
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              {showSelectedOnly
                ? 'No apps enabled yet.'
                : 'No matching apps found.'}
            </Text>
          }
        />
      )}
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
    padding: 18,
    height: '86%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.4,
    color: PASTEL_THEME.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: PASTEL_THEME.textSecondary,
    marginTop: 2,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PASTEL_THEME.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: PASTEL_THEME.borderStrong,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: PASTEL_THEME.textPrimary,
  },
  clearSearchBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: PASTEL_THEME.surface,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
  },
  chipActive: {
    backgroundColor: PASTEL_THEME.butter,
    borderColor: PASTEL_THEME.butter,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: PASTEL_THEME.textSecondary,
  },
  chipTextActive: {
    color: PASTEL_THEME.butterInk,
    fontWeight: '800',
  },
  listContent: {
    gap: 8,
    paddingBottom: 24,
  },
  appRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: PASTEL_THEME.surface,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: PASTEL_THEME.border,
    gap: 12,
  },
  appRowSelected: {
    borderColor: PASTEL_THEME.mint,
    backgroundColor: PASTEL_THEME.mintSoft,
  },
  appName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: PASTEL_THEME.textPrimary,
  },
  loadingState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 14,
    color: PASTEL_THEME.textSecondary,
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  emptyText: {
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
    color: PASTEL_THEME.textSecondary,
  },
});
