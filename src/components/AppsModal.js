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
import {
  FULL_SCREEN_BOTTOM_PADDING,
  FULL_SCREEN_TOP_PADDING,
  useAppTheme,
  useThemedStyles,
} from '../constants/theme';
import { triggerLayoutEase } from '../utils/animations';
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
  const { theme } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSelectedOnly, setShowSelectedOnly] = useState(false);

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
          trackColor={{ false: theme.borderStrong, true: theme.mintDeep }}
          thumbColor="#FFFFFF"
        />
      </Pressable>
    );
  };

  return (
    <SmoothBottomSheetModal
      visible={visible}
      onClose={onClose}
      fullScreen
      sheetStyle={styles.sheet}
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
          placeholder="Search apps (Gmail, Messages)..."
          placeholderTextColor={theme.textMuted}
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
            <CloseIcon color={theme.textSecondary} size={13} />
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
          <ActivityIndicator size="large" color={theme.mintDeep} />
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
    title: {
      fontSize: 22,
      fontWeight: '800',
      letterSpacing: -0.4,
      color: theme.textPrimary,
    },
    subtitle: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.textSecondary,
      marginTop: 2,
    },
    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.border,
      marginBottom: 12,
    },
    searchInput: {
      flex: 1,
      paddingHorizontal: 14,
      paddingVertical: 10,
      fontSize: 14,
      color: theme.textPrimary,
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
      marginBottom: 12,
    },
    chip: {
      paddingHorizontal: 13,
      paddingVertical: 6,
      borderRadius: 999,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
    },
    chipActive: {
      backgroundColor: theme.butter,
      borderColor: theme.butter,
    },
    chipText: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    chipTextActive: {
      color: theme.onPastel,
      fontWeight: '800',
    },
    listContent: {
      gap: 10,
      paddingBottom: 24,
    },
    appRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.surface,
      borderRadius: 16,
      paddingHorizontal: 16,
      paddingVertical: 13,
      borderWidth: 1,
      borderColor: theme.border,
      gap: 12,
    },
    appRowSelected: {
      borderColor: theme.mint,
      backgroundColor: theme.mintSoft,
    },
    appName: {
      flex: 1,
      fontSize: 15,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    loadingState: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      gap: 10,
    },
    loadingText: {
      fontSize: 14,
      color: theme.textSecondary,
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
      color: theme.textSecondary,
    },
  });
