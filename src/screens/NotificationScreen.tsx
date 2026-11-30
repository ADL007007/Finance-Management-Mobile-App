import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { EmptyState, SectionHeader } from '../components/ui';
import { useUser } from '../context/AppContext';
import { useDbQuery } from '../hooks/useDbQuery';
import { getSavingsGoals, getTotals, getTransactions } from '../db/finance';
import { formatMoney, formatTxDate, fromLocalIso, toDateKey, toLocalIso } from '../utils/format';
import { currentRange } from '../utils/period';
import { useStyles } from '../theme/useStyles';
import type { Palette } from '../theme/colors';

interface Note {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  text: string;
  date: string; // local iso
  warn?: boolean;
}

/**
 * Уведомления строятся из реальных данных: бюджет, достигнутые цели,
 * крупные операции и напоминание записать траты.
 */
export function NotificationScreen() {
  const s = useStyles(makeStyles);
  const user = useUser();

  const { data: notes, loading } = useDbQuery<Note[]>(
    async (db, uid) => {
      const list: Note[] = [];
      const now = toLocalIso(new Date());
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      const [month, goals, recent, today] = await Promise.all([
        getTotals(db, uid, currentRange('Monthly')),
        getSavingsGoals(db, uid),
        getTransactions(db, uid, { range: { start: toDateKey(weekAgo), end: '9999-12-31' }, limit: 30 }),
        getTotals(db, uid, currentRange('Daily')),
      ]);

      if (user.monthlyBudget > 0) {
        const ratio = month.expense / user.monthlyBudget;
        if (ratio > 1)
          list.push({
            id: 'budget-over',
            icon: 'alert-circle-outline',
            title: 'Budget exceeded',
            text: `You spent ${formatMoney(month.expense, user.currency)} of ${formatMoney(user.monthlyBudget, user.currency)} this month.`,
            date: now,
            warn: true,
          });
        else if (ratio >= 0.8)
          list.push({
            id: 'budget-80',
            icon: 'warning-outline',
            title: 'Budget almost spent',
            text: `${Math.round(ratio * 100)}% of the monthly budget is used.`,
            date: now,
            warn: true,
          });
      }

      if (today.income === 0 && today.expense === 0 && new Date().getHours() >= 18)
        list.push({
          id: 'reminder',
          icon: 'notifications-outline',
          title: 'Reminder!',
          text: 'You have not added any transactions today. Did you spend anything?',
          date: now,
        });

      for (const g of goals)
        if (g.saved >= g.targetAmount)
          list.push({
            id: `goal-${g.id}`,
            icon: 'trophy-outline',
            title: 'Goal reached!',
            text: `You saved ${formatMoney(g.targetAmount, user.currency)} for "${g.name}".`,
            date: now,
          });

      // Крупные операции: больше 30% месячного дохода или бюджета
      const threshold = Math.max(month.income, user.monthlyBudget) * 0.3;
      for (const tx of recent)
        if (threshold > 0 && tx.amount >= threshold)
          list.push({
            id: `tx-${tx.id}`,
            icon: tx.type === 'income' ? 'arrow-down-circle-outline' : 'arrow-up-circle-outline',
            title: tx.type === 'income' ? 'Large income' : 'Large expense',
            text: `${tx.title} · ${tx.categoryName} · ${formatMoney(tx.type === 'income' ? tx.amount : -tx.amount, user.currency)}`,
            date: tx.date,
          });

      return list.sort((a, b) => b.date.localeCompare(a.date));
    },
    [user.monthlyBudget, user.currency],
    []
  );

  // Группы: Today / Yesterday / Earlier
  const todayKey = toDateKey(new Date());
  const y = new Date();
  y.setDate(y.getDate() - 1);
  const yesterdayKey = toDateKey(y);
  const groups = [
    { title: 'Today', items: notes.filter((n) => n.date.startsWith(todayKey)) },
    { title: 'Yesterday', items: notes.filter((n) => n.date.startsWith(yesterdayKey)) },
    { title: 'Earlier', items: notes.filter((n) => n.date < yesterdayKey) },
  ].filter((g) => g.items.length > 0);

  return (
    <Screen title="Notification" bell={false}>
      {!user.pushEnabled && (
        <Text style={s.muted}>Notifications are turned off in Settings, but you can still see them here.</Text>
      )}
      {!loading && notes.length === 0 && (
        <EmptyState icon="notifications-off-outline" title="No notifications" text="Everything is fine with your finances." />
      )}
      {groups.map((g) => (
        <View key={g.title} style={s.group}>
          <SectionHeader title={g.title} />
          {g.items.map((n) => (
            <View key={n.id} style={s.row}>
              <View style={[s.icon, n.warn && s.iconWarn]}>
                <Ionicons name={n.icon} size={22} color="#FFFFFF" />
              </View>
              <View style={s.flex}>
                <Text style={s.title}>{n.title}</Text>
                <Text style={s.text}>{n.text}</Text>
                <Text style={s.date}>{formatTxDate(toLocalIso(fromLocalIso(n.date)))}</Text>
              </View>
            </View>
          ))}
        </View>
      ))}
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    flex: { flex: 1 },
    muted: { fontSize: 12, color: c.muted, textAlign: 'center' },
    group: { gap: 14 },
    row: {
      flexDirection: 'row',
      gap: 12,
      paddingBottom: 14,
      borderBottomWidth: 1,
      borderBottomColor: c.divider,
    },
    icon: {
      width: 44,
      height: 44,
      borderRadius: 16,
      backgroundColor: c.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconWarn: { backgroundColor: c.danger },
    title: { fontSize: 15, fontWeight: '700', color: c.text },
    text: { fontSize: 13, color: c.text, marginTop: 2 },
    date: { fontSize: 11, color: c.blue, marginTop: 4, textAlign: 'right' },
  });
