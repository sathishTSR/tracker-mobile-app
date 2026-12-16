import { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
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
import { formatTime } from '../utils/formatters';

export function SplitsTab({
  splits,
  onCreateSplit,
  onToggleParticipantPaid,
  onDeleteSplit,
  onOpenPaymentApp,
}) {
  const [createVisible, setCreateVisible] = useState(false);
  const [title, setTitle] = useState('');
  const [totalAmountText, setTotalAmountText] = useState('');
  const [paidBy, setPaidBy] = useState('You');
  const [participantsText, setParticipantsText] = useState('');
  const [category, setCategory] = useState('Meal');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const summary = useMemo(() => {
    let totalVolume = 0;
    let pendingOwed = 0;
    let settledCount = 0;

    for (const sp of splits) {
      totalVolume += Number(sp.totalAmount) || 0;
      if (sp.settled) {
        settledCount += 1;
      } else {
        for (const p of sp.participants || []) {
          if (!p.paid && p.name !== sp.paidBy) {
            pendingOwed += Number(p.share) || 0;
          }
        }
      }
    }

    return { totalVolume, pendingOwed, settledCount };
  }, [splits]);

  const handleOpenCreate = () => {
    setTitle('');
    setTotalAmountText('');
    setPaidBy('You');
    setParticipantsText('');
    setCategory('Meal');
    setError('');
    setCreateVisible(true);
  };

  const handleCreateSubmit = async () => {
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

    const otherNames = participantsText
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && s.toLowerCase() !== 'you');

    if (otherNames.length === 0) {
      setError('Add at least one friend name (comma-separated).');
      return;
    }

    const allNames = ['You', ...otherNames];
    const perPerson = Number((totalAmount / allNames.length).toFixed(2));
    const participants = allNames.map((name, idx) => ({
      id: `p-${idx}-${Date.now()}`,
      name,
      share:
        idx === allNames.length - 1
          ? Number((totalAmount - perPerson * (allNames.length - 1)).toFixed(2))
          : perPerson,
      paid: name === paidBy.trim(),
    }));

    setSaving(true);
    try {
      await onCreateSplit({
        title: title.trim(),
        totalAmount,
        paidBy: paidBy.trim() || 'You',
        category,
        participants,
        settled: false,
        createdAt: Date.now(),
      });
      setCreateVisible(false);
    } catch (e) {
      setError(e?.message || 'Failed to save split.');
    } finally {
      setSaving(false);
    }
  };

  const handleLaunchApp = (app) => {
    const launched = onOpenPaymentApp(app.packageName);
    if (!launched) {
      Alert.alert(
        `${app.label} Not Found`,
        `${app.label} (${app.packageName}) is not installed on this device.`
      );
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
          <Text style={[styles.summaryValue, { color: '#D97706' }]}>
            {formatINR(summary.pendingOwed)}
          </Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryCol}>
          <Text style={styles.summaryLabel}>SETTLED</Text>
          <Text style={[styles.summaryValue, { color: '#059669' }]}>
            {summary.settledCount}/{splits.length}
          </Text>
        </View>
      </View>

      <View style={styles.actionsRow}>
        <Pressable onPress={handleOpenCreate} style={styles.createBtn}>
          <Text style={styles.createBtnText}>+ Create Split (GPay Style)</Text>
        </Pressable>
      </View>

      <View style={styles.quickAppsRow}>
        <Text style={styles.quickAppsLabel}>Open App:</Text>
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
            Create a split here or turn on &quot;Include in Split Expense&quot; when a Rs. notification pops up. Track who paid and settle shares like Google Pay.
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
                  style={styles.participantRow}
                >
                  <View style={styles.participantInfo}>
                    <View
                      style={[
                        styles.checkCircle,
                        p.paid && styles.checkCirclePaid,
                      ]}
                    >
                      <Text style={styles.checkText}>{p.paid ? '✓' : ''}</Text>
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
              <Text style={styles.encryptedFooter}>AES-256-GCM Encrypted</Text>
              <Pressable
                onPress={() =>
                  Alert.alert('Delete Split?', `Remove "${split.title}"?`, [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Delete',
                      style: 'destructive',
                      onPress: () => onDeleteSplit(split.id),
                    },
                  ])
                }
              >
                <Text style={styles.deleteLink}>Delete</Text>
              </Pressable>
            </View>
          </View>
        ))
      )}

      <Modal
        visible={createVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCreateVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Create Split Expense</Text>
                <Pressable
                  onPress={() => setCreateVisible(false)}
                  style={styles.modalCloseBtn}
                >
                  <Text style={styles.modalCloseText}>Cancel</Text>
                </Pressable>
              </View>

              <Text style={styles.label}>Title</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. Friday Dinner, Room Groceries"
                placeholderTextColor="#9CA3AF"
                style={styles.input}
              />

              <Text style={styles.label}>Total Amount (₹)</Text>
              <TextInput
                value={totalAmountText}
                onChangeText={setTotalAmountText}
                placeholder="0.00"
                placeholderTextColor="#9CA3AF"
                keyboardType="decimal-pad"
                style={styles.input}
              />

              <Text style={styles.label}>Paid By</Text>
              <TextInput
                value={paidBy}
                onChangeText={setPaidBy}
                placeholder="You"
                placeholderTextColor="#9CA3AF"
                style={styles.input}
              />

              <Text style={styles.label}>
                Friends to Split With (comma-separated)
              </Text>
              <TextInput
                value={participantsText}
                onChangeText={setParticipantsText}
                placeholder="e.g. Arun, Priya, Karthik"
                placeholderTextColor="#9CA3AF"
                style={styles.input}
              />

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
                          active && styles.catChipTextActive,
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
                onPress={handleCreateSubmit}
                disabled={saving}
                style={styles.submitBtn}
              >
                <Text style={styles.submitBtnText}>
                  {saving ? 'Encrypting...' : 'Save Split'}
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 28,
  },
  summaryCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 10,
    alignItems: 'center',
  },
  summaryCol: {
    flex: 1,
    alignItems: 'center',
  },
  summaryDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#E5E7EB',
  },
  summaryLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    color: '#6B7280',
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
  },
  actionsRow: {
    marginBottom: 10,
  },
  createBtn: {
    backgroundColor: '#111827',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  createBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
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
    color: '#4B5563',
  },
  appShortcutPill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  appShortcutText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#111827',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
  },
  emptyHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 6,
  },
  emptyBody: {
    fontSize: 13,
    lineHeight: 19,
    color: '#6B7280',
    textAlign: 'center',
  },
  splitCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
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
    fontWeight: '700',
    color: '#111827',
  },
  splitMeta: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  splitHeaderRight: {
    alignItems: 'flex-end',
  },
  splitTotal: {
    fontSize: 17,
    fontWeight: '800',
    color: '#111827',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    marginTop: 4,
  },
  statusSettled: {
    backgroundColor: '#D1FAE5',
  },
  statusPending: {
    backgroundColor: '#FEF3C7',
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  statusSettledText: {
    color: '#065F46',
  },
  statusPendingText: {
    color: '#92400E',
  },
  participantsList: {
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: 8,
    gap: 8,
  },
  participantRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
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
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCirclePaid: {
    backgroundColor: '#059669',
    borderColor: '#059669',
  },
  checkText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  participantName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  participantRight: {
    alignItems: 'flex-end',
  },
  participantShare: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },
  paidState: {
    fontSize: 10,
    fontWeight: '600',
  },
  paidDone: {
    color: '#059669',
  },
  paidPending: {
    color: '#6B7280',
  },
  splitFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  encryptedFooter: {
    fontSize: 10,
    fontWeight: '700',
    color: '#059669',
  },
  deleteLink: {
    fontSize: 12,
    fontWeight: '600',
    color: '#DC2626',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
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
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
  },
  modalCloseBtn: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  modalCloseText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#111827',
    marginBottom: 12,
  },
  catChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  catChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
  },
  catChipTextActive: {
    color: '#FFFFFF',
  },
  errorText: {
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 10,
  },
  submitBtn: {
    backgroundColor: '#111827',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginBottom: 10,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
