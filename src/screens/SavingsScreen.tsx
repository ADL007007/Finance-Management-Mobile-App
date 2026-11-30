import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { Screen } from '../components/Screen';
import { useBalance } from '../components/finance';
import { Button, ConfirmModal, EmptyState, ErrorText, Field, ProgressBar, SectionHeader, Sheet } from '../components/ui';
import { CategoryIcon } from '../components/Icon';
import { NewCategoryModal } from '../components/NewCategoryModal';
import { useApp, useUser } from '../context/AppContext';
import { useDbQuery } from '../hooks/useDbQuery';
import {
  addDeposit,
  createSavingsGoal,
  deleteDeposit,
  deleteSavingsGoal,
  getDeposits,
  getSavingsGoals,
} from '../db/finance';
import { currencySymbol, formatMoney, formatTxDate, parseAmount, toLocalIso } from '../utils/format';
import { useStyles } from '../theme/useStyles';
import type { Palette } from '../theme/colors';
import { t } from '../i18n';

export function SavingsScreen() {
  const s = useStyles(makeStyles);
  const { db, notifyDataChanged } = useApp();
  const user = useUser();
  const params = useLocalSearchParams<{ goalId?: string }>();
  const [selectedId, setSelectedId] = useState<number | null>(params.goalId ? Number(params.goalId) : null);
  const [newGoal, setNewGoal] = useState(false);
  const [target, setTarget] = useState('');
  const [depositOpen, setDepositOpen] = useState(false);
  const [depositAmount, setDepositAmount] = useState('');
  const [depositNote, setDepositNote] = useState('');
  const [depositError, setDepositError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { data: balance } = useBalance();
  const { data: goals } = useDbQuery((d, uid) => getSavingsGoals(d, uid), [], []);
  const goal = goals.find((g) => g.id === selectedId) ?? null;
  const { data: deposits } = useDbQuery(
    (d, uid) => (selectedId ? getDeposits(d, uid, selectedId) : Promise.resolve([])),
    [selectedId],
    []
  );

  useEffect(() => {
    if (selectedId && goals.length > 0 && !goal) setSelectedId(null);
  }, [goals, goal, selectedId]);

  const createGoal = async (data: { name: string; icon: string; color: string }) => {
    const value = parseAmount(target);
    if (!(value > 0)) return t('Enter a target amount');
    const id = await createSavingsGoal(db, user.id, { ...data, targetAmount: value });
    setNewGoal(false);
    setTarget('');
    notifyDataChanged();
    setSelectedId(id);
    return null;
  };

  const deposit = async () => {
    if (!goal) return;
    const value = parseAmount(depositAmount);
    if (!(value > 0)) return setDepositError(t('Enter an amount greater than 0'));
    if (value > balance.balance) return setDepositError(t('Not enough money on the balance'));
    await addDeposit(db, user.id, { goalId: goal.id, amount: value, date: toLocalIso(new Date()), note: depositNote });
    setDepositOpen(false);
    setDepositAmount('');
    setDepositNote('');
    setDepositError(null);
    notifyDataChanged();
  };

  const removeGoal = async () => {
    if (!goal) return;
    await deleteSavingsGoal(db, user.id, goal.id);
    setConfirmDelete(false);
    setSelectedId(null);
    notifyDataChanged();
  };

  const removeDeposit = async (id: number) => {
    await deleteDeposit(db, user.id, id);
    notifyDataChanged();
  };

  if (!goal) {
    const totalSaved = goals.reduce((a, g) => a + g.saved, 0);
    return (
      <Screen
        title="Savings"
        header={
          <View style={s.headerCard}>
            <Text style={s.headerLabel}>{t('Total saved')}</Text>
            <Text style={s.headerValue}>{formatMoney(totalSaved, user.currency)}</Text>
            <Text style={s.headerSub}>{t('Available balance: {sum}', { sum: formatMoney(balance.balance, user.currency) })}</Text>
          </View>
        }
        footer={<Button title="New Saving Goal" onPress={() => setNewGoal(true)} />}
      >
        {goals.length === 0 ? (
          <EmptyState
            icon="flag-outline"
            title="No savings goals yet"
            text="Create a goal, for example a new phone or a trip, and put money aside."
          />
        ) : (
          goals.map((g) => {
            const p = g.saved / g.targetAmount;
            return (
              <Pressable key={g.id} style={s.goalRow} onPress={() => setSelectedId(g.id)}>
                <CategoryIcon name={g.icon} color={g.color} size={52} rounded={18} />
                <View style={s.flex}>
                  <View style={s.goalTop}>
                    <Text style={s.goalName} numberOfLines={1}>
                      {g.name}
                    </Text>
                    {p >= 1 && <Ionicons name="checkmark-circle" size={18} color="#00D09E" />}
                  </View>
                  <Text style={s.goalSub}>
                    {t('{saved} of {target}', { saved: formatMoney(g.saved, user.currency), target: formatMoney(g.targetAmount, user.currency) })}
                  </Text>
                  <View style={s.track}>
                    <View style={[s.fill, { width: `${Math.min(1, p) * 100}%`, backgroundColor: g.color }]} />
                  </View>
                </View>
              </Pressable>
            );
          })
        )}

        <NewCategoryModal
          visible={newGoal}
          title="New Saving Goal"
          fixedType="expense"
          initialIcon="flag-outline"
          onClose={() => setNewGoal(false)}
          onSave={createGoal}
          extra={
            <Field
              label={t('Target, {currency}', { currency: currencySymbol(user.currency) })}
              value={target}
              onChangeText={setTarget}
              keyboardType="decimal-pad"
              placeholder="500 000"
            />
          }
        />
      </Screen>
    );
  }

  const progress = goal.saved / goal.targetAmount;
  const left = Math.max(0, goal.targetAmount - goal.saved);

  return (
    <Screen
      title={goal.name}
      onBack={() => setSelectedId(null)}
      right={
        <Pressable onPress={() => setConfirmDelete(true)} hitSlop={10} accessibilityLabel={t('Delete goal')}>
          <Ionicons name="trash-outline" size={22} color={s.trash.color} />
        </Pressable>
      }
      header={
        <View style={s.goalHeader}>
          <View style={s.goalStats}>
            <View>
              <Text style={s.headerLabel}>{t('Goal')}</Text>
              <Text style={s.headerValue}>{formatMoney(goal.targetAmount, user.currency)}</Text>
            </View>
            <View>
              <Text style={s.headerLabel}>{t('Amount Saved')}</Text>
              <Text style={[s.headerValue, s.blue]}>{formatMoney(goal.saved, user.currency)}</Text>
            </View>
          </View>
          <ProgressBar
            value={progress}
            leftLabel={`${Math.round(progress * 100)}%`}
            rightLabel={left > 0 ? t('{sum} left', { sum: formatMoney(left, user.currency) }) : t('Done!')}
          />
        </View>
      }
      footer={<Button title="Add Savings" onPress={() => setDepositOpen(true)} />}
    >
      <SectionHeader title="Deposits" />
      {deposits.length === 0 ? (
        <EmptyState icon="cash-outline" title="No deposits yet" />
      ) : (
        deposits.map((d) => (
          <View key={d.id} style={s.depRow}>
            <CategoryIcon name={goal.icon} color={goal.color} size={40} rounded={14} />
            <View style={s.flex}>
              <Text style={s.goalName}>{d.note || t('Deposit')}</Text>
              <Text style={s.depDate}>{formatTxDate(d.date)}</Text>
            </View>
            <Text style={s.depAmount}>{formatMoney(d.amount, user.currency)}</Text>
            <Pressable onPress={() => removeDeposit(d.id)} hitSlop={8} accessibilityLabel={t('Delete deposit')}>
              <Ionicons name="close-circle-outline" size={20} color={s.depDate.color} />
            </Pressable>
          </View>
        ))
      )}

      <Sheet visible={depositOpen} onClose={() => setDepositOpen(false)} title="Add Savings" subtitle={t('Available: {sum}', { sum: formatMoney(balance.balance, user.currency) })}>
        <Field
          label={t('Amount, {currency}', { currency: currencySymbol(user.currency) })}
          value={depositAmount}
          onChangeText={setDepositAmount}
          keyboardType="decimal-pad"
          placeholder="0"
          autoFocus
        />
        <Field label="Note" value={depositNote} onChangeText={setDepositNote} placeholder="Optional" maxLength={40} />
        <ErrorText>{depositError}</ErrorText>
        <Button title="Save" onPress={deposit} />
        <Button title="Cancel" variant="secondary" onPress={() => setDepositOpen(false)} />
      </Sheet>

      <ConfirmModal
        visible={confirmDelete}
        title="Delete Goal"
        message="The goal and all its deposits will be deleted. The money returns to your balance."
        confirmText="Yes, Delete"
        danger
        onConfirm={removeGoal}
        onClose={() => setConfirmDelete(false)}
      />
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    flex: { flex: 1 },
    headerCard: { alignItems: 'center', gap: 2 },
    headerLabel: { fontSize: 13, color: c.textOnHeader, fontWeight: '500' },
    headerValue: { fontSize: 22, fontWeight: '800', color: c.textOnHeader },
    headerSub: { fontSize: 12, color: c.textOnHeader, marginTop: 4 },
    blue: { color: c.blue },
    goalHeader: { gap: 14 },
    goalStats: { flexDirection: 'row', justifyContent: 'space-between' },
    goalRow: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: c.pill, borderRadius: 22, padding: 14 },
    goalTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    goalName: { fontSize: 15, fontWeight: '700', color: c.text, flexShrink: 1 },
    goalSub: { fontSize: 12, color: c.muted, marginVertical: 4 },
    track: { height: 8, borderRadius: 4, backgroundColor: c.sheet, overflow: 'hidden' },
    fill: { height: '100%', borderRadius: 4 },
    depRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    depDate: { fontSize: 11, color: c.blue, marginTop: 2 },
    depAmount: { fontSize: 14, fontWeight: '700', color: c.text },
    trash: { color: c.textOnHeader },
  });
