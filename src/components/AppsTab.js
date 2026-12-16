import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { RULE_PRESETS } from '../constants/categories';
import { DARK_THEME } from '../constants/theme';
import { getAppBadgeColor, getAppInitials } from '../utils/formatters';

export function AppsTab({
  apps,
  loadingApps,
  allowedPackages,
  listeningRules,
  onTogglePackage,
  onClearAllPackages,
  onRefreshApps,
  onSaveRulesForApp,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showSelectedOnly, setShowSelectedOnly] = useState(false);
  const [ruleModalApp, setRuleModalApp] = useState(null);
  const [ruleName, setRuleName] = useState('');
  const [senderInput, setSenderInput] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [matchMode, setMatchMode] = useState('all');
  const [extractAmount, setExtractAmount] = useState(true);
  const [autoPrompt, setAutoPrompt] = useState(true);
  const [includeSilent, setIncludeSilent] = useState(true);

  const allowedSet = useMemo(() => new Set(allowedPackages), [allowedPackages]);

  const rulesCountByPackage = useMemo(() => {
    const counts = new Map();
    for (const r of listeningRules || []) {
      counts.set(r.packageName, (counts.get(r.packageName) || 0) + 1);
    }
    return counts;
  }, [listeningRules]);

  const activeModalRules = useMemo(() => {
    if (!ruleModalApp) {
      return [];
    }
    return (listeningRules || []).filter(
      (r) => r.packageName === ruleModalApp.packageName
    );
  }, [listeningRules, ruleModalApp]);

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

  const openRulesForApp = (app) => {
    setRuleModalApp(app);
    setRuleName('');
    setSenderInput('');
    setMessageInput('');
    setMatchMode('all');
    setExtractAmount(true);
    setAutoPrompt(true);
    setIncludeSilent(true);
  };

  const handleApplyPreset = (preset) => {
    setRuleName(preset.name);
    setSenderInput((preset.senderKeywords || []).join(', '));
    setMessageInput((preset.messageKeywords || []).join(', '));
    setMatchMode(preset.matchMode);
    setExtractAmount(preset.extractAmount);
    setAutoPrompt(preset.autoPrompt);
    setIncludeSilent(preset.includeSilent !== false);
  };

  const handleAddRule = () => {
    if (!ruleModalApp) {
      return;
    }
    const senderKeywords = senderInput
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);

    const messageKeywords = messageInput
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);

    const defaultName =
      senderKeywords[0] || messageKeywords[0] || 'All Notifications';

    const newRule = {
      id: `rule-${Date.now()}`,
      packageName: ruleModalApp.packageName,
      name: ruleName.trim() || defaultName,
      enabled: true,
      senderKeywords,
      messageKeywords,
      matchMode,
      extractAmount,
      autoPrompt,
      includeSilent,
    };

    const nextAppRules = [...activeModalRules, newRule];
    onSaveRulesForApp(ruleModalApp.packageName, nextAppRules, true);
    setRuleName('');
    setSenderInput('');
    setMessageInput('');
  };

  const handleToggleRuleEnabled = (ruleId) => {
    if (!ruleModalApp) {
      return;
    }
    const nextAppRules = activeModalRules.map((r) =>
      r.id === ruleId ? { ...r, enabled: !r.enabled } : r
    );
    onSaveRulesForApp(ruleModalApp.packageName, nextAppRules, false);
  };

  const handleDeleteRule = (ruleId) => {
    if (!ruleModalApp) {
      return;
    }
    const nextAppRules = activeModalRules.filter((r) => r.id !== ruleId);
    onSaveRulesForApp(ruleModalApp.packageName, nextAppRules, false);
  };

  const renderAppItem = ({ item }) => {
    const enabled = allowedSet.has(item.packageName);
    const badgeColor = getAppBadgeColor(item.packageName);
    const ruleCount = rulesCountByPackage.get(item.packageName) || 0;

    return (
      <View style={[styles.appRow, enabled && styles.appRowSelected]}>
        <View style={[styles.avatar, { backgroundColor: badgeColor }]}>
          <Text style={styles.avatarText}>{getAppInitials(item.appName)}</Text>
        </View>

        <View style={styles.appMeta}>
          <Text style={styles.appName} numberOfLines={1}>
            {item.appName}
          </Text>
          <Text style={styles.packageName} numberOfLines={1}>
            {item.packageName}
          </Text>
          <Pressable
            onPress={() => openRulesForApp(item)}
            style={styles.ruleLinkPill}
          >
            <Text style={styles.ruleLinkText}>
              {ruleCount > 0
                ? `${ruleCount} keyword ${ruleCount === 1 ? 'rule' : 'rules'} • Edit`
                : '+ Bind Keyword Rule'}
            </Text>
          </Pressable>
        </View>

        <Switch
          value={enabled}
          onValueChange={() => onTogglePackage(item.packageName)}
          trackColor={{ false: DARK_THEME.border, true: DARK_THEME.accent }}
          thumbColor="#FFFFFF"
        />
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.summaryBar}>
        <View style={styles.summaryLeft}>
          <Text style={styles.summaryTitle}>
            Listening to {allowedPackages.length}{' '}
            {allowedPackages.length === 1 ? 'app' : 'apps'}
          </Text>
          <Text style={styles.summarySubtitle}>
            Bind keyword rules (e.g. alerts@hdfcbank.bank.in + debited) per app
          </Text>
        </View>

        <View style={styles.summaryActions}>
          {allowedPackages.length > 0 ? (
            <Pressable onPress={onClearAllPackages} style={styles.smallPillBtn}>
              <Text style={styles.smallPillText}>Clear</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={onRefreshApps} style={styles.smallPillBtn}>
            <Text style={styles.smallPillText}>Refresh</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.searchRow}>
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search apps (e.g. Gmail, Messages, GPay)..."
          placeholderTextColor={DARK_THEME.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.searchInput}
        />
        {searchQuery ? (
          <Pressable onPress={() => setSearchQuery('')} style={styles.clearSearchBtn}>
            <Text style={styles.clearSearchText}>✕</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.filterChipsRow}>
        <Pressable
          onPress={() => setShowSelectedOnly(false)}
          style={[styles.chip, !showSelectedOnly && styles.chipActive]}
        >
          <Text style={[styles.chipText, !showSelectedOnly && styles.chipTextActive]}>
            All Apps ({apps.length})
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setShowSelectedOnly(true)}
          style={[styles.chip, showSelectedOnly && styles.chipActive]}
        >
          <Text style={[styles.chipText, showSelectedOnly && styles.chipTextActive]}>
            Selected ({allowedPackages.length})
          </Text>
        </Pressable>
      </View>

      {loadingApps && apps.length === 0 ? (
        <View style={styles.loadingState}>
          <ActivityIndicator size="large" color={DARK_THEME.accent} />
          <Text style={styles.loadingText}>Loading installed apps...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredApps}
          keyExtractor={(item) => item.packageName}
          renderItem={renderAppItem}
          contentContainerStyle={
            filteredApps.length === 0 ? styles.emptyContainer : styles.listContent
          }
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              {showSelectedOnly
                ? 'No apps selected yet. Switch to "All Apps" to choose which apps to listen to.'
                : 'No matching apps found.'}
            </Text>
          }
        />
      )}

      <Modal
        visible={ruleModalApp != null}
        transparent
        animationType="slide"
        onRequestClose={() => setRuleModalApp(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            {ruleModalApp ? (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.modalHeader}>
                  <View style={styles.modalHeaderLeft}>
                    <Text style={styles.modalTitle}>
                      {ruleModalApp.appName} Rules
                    </Text>
                    <Text style={styles.modalPkg}>{ruleModalApp.packageName}</Text>
                  </View>
                  <Pressable
                    onPress={() => setRuleModalApp(null)}
                    style={styles.modalCloseBtn}
                  >
                    <Text style={styles.modalCloseText}>Done</Text>
                  </Pressable>
                </View>

                <Text style={styles.modalHint}>
                  When rules exist for this app, only notifications matching at least one enabled rule are captured. Leave keywords empty to capture all notifications from this app.
                </Text>

                {activeModalRules.length > 0 ? (
                  <View style={styles.rulesList}>
                    {activeModalRules.map((rule) => (
                      <View key={rule.id} style={styles.ruleCard}>
                        <View style={styles.ruleCardTop}>
                          <View style={styles.ruleCardMeta}>
                            <Text style={styles.ruleCardName}>{rule.name}</Text>
                            <Text style={styles.ruleCardKeywords}>
                              {rule.senderKeywords?.length > 0
                                ? `Sender: ${rule.senderKeywords.join(', ')}`
                                : 'Any sender'}
                              {' • '}
                              {rule.messageKeywords?.length > 0
                                ? `Msg (${rule.matchMode === 'any' ? 'ANY' : 'ALL'}): ${rule.messageKeywords.join(', ')}`
                                : rule.keywords?.length > 0
                                  ? `Msg: ${rule.keywords.join(', ')}`
                                  : 'Any message'}
                              {rule.includeSilent !== false ? ' • Silent ON' : ''}
                              {rule.extractAmount ? ' • Track Rs./₹' : ''}
                            </Text>
                          </View>
                          <Switch
                            value={rule.enabled}
                            onValueChange={() => handleToggleRuleEnabled(rule.id)}
                            trackColor={{ false: DARK_THEME.border, true: DARK_THEME.accent }}
                            thumbColor="#FFFFFF"
                          />
                        </View>
                        <Pressable
                          onPress={() => handleDeleteRule(rule.id)}
                          style={styles.removeRuleBtn}
                        >
                          <Text style={styles.removeRuleText}>Remove Rule</Text>
                        </Pressable>
                      </View>
                    ))}
                  </View>
                ) : null}

                <Text style={styles.sectionHeading}>Add Keyword Rule</Text>

                <View style={styles.presetsRow}>
                  {RULE_PRESETS.map((preset) => (
                    <Pressable
                      key={preset.name}
                      onPress={() => handleApplyPreset(preset)}
                      style={styles.presetPill}
                    >
                      <Text style={styles.presetText}>{preset.name}</Text>
                    </Pressable>
                  ))}
                </View>

                <Text style={styles.label}>Rule Label</Text>
                <TextInput
                  value={ruleName}
                  onChangeText={setRuleName}
                  placeholder="e.g. HDFC Bank Debit Email"
                  placeholderTextColor={DARK_THEME.textMuted}
                  style={styles.input}
                />

                <Text style={styles.label}>
                  Sender to Track (optional, comma-separated)
                </Text>
                <TextInput
                  value={senderInput}
                  onChangeText={setSenderInput}
                  placeholder="e.g. alerts@hdfcbank.bank.in, HDFC Bank"
                  placeholderTextColor={DARK_THEME.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.input}
                />

                <Text style={styles.label}>
                  Message Keywords to Track (optional, comma-separated)
                </Text>
                <TextInput
                  value={messageInput}
                  onChangeText={setMessageInput}
                  placeholder="e.g. debited, spent"
                  placeholderTextColor={DARK_THEME.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.input}
                />

                <View style={styles.modeRow}>
                  <Pressable
                    onPress={() => setMatchMode('all')}
                    style={[
                      styles.modeBtn,
                      matchMode === 'all' && styles.modeBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.modeBtnText,
                        matchMode === 'all' && styles.modeBtnTextActive,
                      ]}
                    >
                      Match ALL Keywords
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setMatchMode('any')}
                    style={[
                      styles.modeBtn,
                      matchMode === 'any' && styles.modeBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.modeBtnText,
                        matchMode === 'any' && styles.modeBtnTextActive,
                      ]}
                    >
                      Match ANY Keyword
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.toggleRow}>
                  <Text style={styles.toggleLabel}>
                    Extract Rs. / INR / ₹ Amount
                  </Text>
                  <Switch
                    value={extractAmount}
                    onValueChange={setExtractAmount}
                    trackColor={{ false: DARK_THEME.border, true: DARK_THEME.accent }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                <View style={styles.toggleRow}>
                  <Text style={styles.toggleLabel}>
                    Pop up Expense Tracker when Rs. found
                  </Text>
                  <Switch
                    value={autoPrompt}
                    onValueChange={setAutoPrompt}
                    trackColor={{ false: DARK_THEME.border, true: DARK_THEME.accent }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                <View style={styles.toggleRow}>
                  <Text style={styles.toggleLabel}>
                    Track Silent / Low-Priority Notifications
                  </Text>
                  <Switch
                    value={includeSilent}
                    onValueChange={setIncludeSilent}
                    trackColor={{ false: DARK_THEME.border, true: DARK_THEME.accent }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                <Pressable onPress={handleAddRule} style={styles.addRuleBtn}>
                  <Text style={styles.addRuleBtnText}>
                    Save Rule & Enable App
                  </Text>
                </Pressable>
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  summaryBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: DARK_THEME.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
    marginBottom: 10,
    gap: 8,
  },
  summaryLeft: {
    flex: 1,
  },
  summaryTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: DARK_THEME.textPrimary,
  },
  summarySubtitle: {
    fontSize: 12,
    color: DARK_THEME.textSecondary,
    marginTop: 2,
  },
  summaryActions: {
    flexDirection: 'row',
    gap: 8,
  },
  smallPillBtn: {
    backgroundColor: DARK_THEME.surfaceElevated,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  smallPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: DARK_THEME.textSecondary,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: DARK_THEME.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: DARK_THEME.textPrimary,
  },
  clearSearchBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  clearSearchText: {
    fontSize: 14,
    color: DARK_THEME.textSecondary,
  },
  filterChipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: DARK_THEME.surface,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
  },
  chipActive: {
    backgroundColor: DARK_THEME.accent,
    borderColor: DARK_THEME.accent,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: DARK_THEME.textSecondary,
  },
  chipTextActive: {
    color: DARK_THEME.bg,
    fontWeight: '800',
  },
  listContent: {
    gap: 8,
    paddingBottom: 24,
  },
  appRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: DARK_THEME.surface,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
    gap: 12,
  },
  appRowSelected: {
    borderColor: DARK_THEME.accent,
    backgroundColor: DARK_THEME.surfaceAlt,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  appMeta: {
    flex: 1,
  },
  appName: {
    fontSize: 15,
    fontWeight: '600',
    color: DARK_THEME.textPrimary,
  },
  packageName: {
    fontSize: 11,
    color: DARK_THEME.textMuted,
    marginTop: 1,
  },
  ruleLinkPill: {
    alignSelf: 'flex-start',
    marginTop: 5,
    backgroundColor: DARK_THEME.infoSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  ruleLinkText: {
    fontSize: 11,
    fontWeight: '700',
    color: DARK_THEME.infoSoftText,
  },
  loadingState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 14,
    color: DARK_THEME.textSecondary,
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
    color: DARK_THEME.textSecondary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: DARK_THEME.overlay,
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: DARK_THEME.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: DARK_THEME.border,
    padding: 20,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  modalHeaderLeft: {
    flex: 1,
    paddingRight: 10,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: DARK_THEME.textPrimary,
  },
  modalPkg: {
    fontSize: 11,
    color: DARK_THEME.textMuted,
    marginTop: 2,
  },
  modalCloseBtn: {
    backgroundColor: DARK_THEME.surfaceElevated,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  modalCloseText: {
    fontSize: 12,
    fontWeight: '600',
    color: DARK_THEME.textSecondary,
  },
  modalHint: {
    fontSize: 12,
    lineHeight: 17,
    color: DARK_THEME.textSecondary,
    marginBottom: 12,
  },
  rulesList: {
    gap: 8,
    marginBottom: 14,
  },
  ruleCard: {
    backgroundColor: DARK_THEME.surfaceAlt,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: DARK_THEME.border,
  },
  ruleCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  ruleCardMeta: {
    flex: 1,
  },
  ruleCardName: {
    fontSize: 14,
    fontWeight: '700',
    color: DARK_THEME.textPrimary,
  },
  ruleCardKeywords: {
    fontSize: 12,
    color: DARK_THEME.textSecondary,
    marginTop: 2,
  },
  removeRuleBtn: {
    alignSelf: 'flex-start',
    marginTop: 6,
  },
  removeRuleText: {
    fontSize: 12,
    fontWeight: '600',
    color: DARK_THEME.danger,
  },
  sectionHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: DARK_THEME.textPrimary,
    marginBottom: 8,
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  presetPill: {
    backgroundColor: DARK_THEME.surfaceElevated,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  presetText: {
    fontSize: 11,
    fontWeight: '700',
    color: DARK_THEME.accentBright,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: DARK_THEME.textSecondary,
    marginBottom: 5,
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
    marginBottom: 10,
  },
  modeRow: {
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
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    marginBottom: 6,
  },
  toggleLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: DARK_THEME.textPrimary,
  },
  addRuleBtn: {
    backgroundColor: DARK_THEME.accent,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 10,
  },
  addRuleBtnText: {
    color: DARK_THEME.bg,
    fontSize: 14,
    fontWeight: '800',
  },
});
