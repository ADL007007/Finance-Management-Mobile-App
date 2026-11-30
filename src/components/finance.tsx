import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { CategoryIcon } from './Icon';
import { ProgressBar } from './ui';
import { useApp, useUser } from '../context/AppContext';
import { useDbQuery } from '../hooks/useDbQuery';
import { getTotalSaved, getTotals } from '../db/finance';
import type { Transaction } from '../db/types';
import { formatMoney, formatMonthTitle, formatTxDate, fromLocalIso } from '../utils/format';
import { currentRange } from '../utils/period';
import { useStyles } from '../theme/useStyles';
import type { Palette } from '../theme/colors';

/* ------------------- Баланс и бюджет в шапке ------------------- */

export interface BalanceData {
  balance: number;
  monthIncome: number;
  monthExpense: number;
  saved: number;
}

export function useBalance() {
  return useDbQuery<BalanceData>(
    async (db, uid) => {
      const [all, month, saved] = await Promise.all([
        getTotals(db, uid),
        getTotals(db, uid, currentRange('Monthly')),
        getTotalSaved(db, uid),
      ]);
      return {
        // Доступный баланс = все доходы − все расходы − отложенное в цели
        balance: all.income - all.expense - saved,
        monthIncome: month.income,
        monthExpense: month.expense,
        saved,
      };
    },
    [],
    { balance: 0, monthIncome: 0, monthExpense: 0, saved: 0 }
  );
}

/** Блок "Total Balance / Expense this month / прогресс бюджета" */
export function BalanceHeader() {
  const s = useStyles(makeStyles);
  const user = useUser();
  const { data } = useBalance();
  const budget = user.monthlyBudget;
  const ratio = budget > 0 ? data.monthExpense / budget : 0;

  let caption = 'Set a monthly budget in Settings to track spending.';
  if (budget > 0) {
    const pct = Math.round(ratio * 100);
    caption =
      ratio > 1
        ? `Budget exceeded by ${formatMoney(data.monthExpense - budget, user.currency)}.`
        : ratio >= 0.8
          ? `${pct}% of your budget spent. Be careful.`
          : `${pct}% of your budget spent, looks good.`;
  }

  return (
    <View style={s.balanceWrap}>
      <View style={s.statsRow}>
        <Pressable style={s.statCol} onPress={() => router.push('/transactions')}>
          <View style={s.statLabelRow}>
            <Ionicons name="wallet-outline" size={14} color={s.statLabel.color} />
            <Text style={s.statLabel}>Total Balance</Text>
          </View>
          <Text style={s.balanceValue} numberOfLines={1} adjustsFontSizeToFit>
            {formatMoney(data.balance, user.currency)}
          </Text>
        </Pressable>
        <View style={s.vDivider} />
        <Pressable
          style={s.statCol}
          onPress={() => router.push({ pathname: '/transactions', params: { type: 'expense' } })}
        >
          <View style={s.statLabelRow}>
            <Ionicons name="card-outline" size={14} color={s.statLabel.color} />
            <Text style={s.statLabel}>Expense this month</Text>
          </View>
          <Text style={s.expenseValue} numberOfLines={1} adjustsFontSizeToFit>
            {formatMoney(-data.monthExpense, user.currency)}
          </Text>
        </Pressable>
      </View>
      {budget > 0 && (
        <ProgressBar
          value={ratio}
          leftLabel={`${Math.round(ratio * 100)}%`}
          rightLabel={formatMoney(budget, user.currency)}
        />
      )}
      <Pressable style={s.captionRow} onPress={() => budget === 0 && router.push('/settings')}>
        <Ionicons
          name={ratio > 1 ? 'alert-circle-outline' : 'checkbox-outline'}
          size={15}
          color={s.caption.color}
        />
        <Text style={s.caption}>{caption}</Text>
      </Pressable>
    </View>
  );
}

/* ------------------- Строка операции ------------------- */

export function TransactionRow({ tx, onPress }: { tx: Transaction; onPress?: () => void }) {
  const s = useStyles(makeStyles);
  const user = useUser();
  const isExpense = tx.type === 'expense';
  return (
    <Pressable
      style={({ pressed }) => [s.txRow, pressed && { opacity: 0.6 }]}
      onPress={onPress ?? (() => router.push({ pathname: '/add-transaction', params: { id: String(tx.id) } }))}
      accessibilityLabel={`${tx.title}, ${tx.categoryName}, ${formatMoney(isExpense ? -tx.amount : tx.amount, user.currency)}`}
    >
      <CategoryIcon name={tx.categoryIcon} color={tx.categoryColor} />
      <View style={s.txMain}>
        <Text style={s.txTitle} numberOfLines={1}>
          {tx.title}
        </Text>
        <Text style={s.txDate}>{formatTxDate(tx.date)}</Text>
      </View>
      <View style={s.txCategoryCol}>
        <View style={s.txSep} />
        <Text style={s.txCategory} numberOfLines={1}>
          {tx.categoryName}
        </Text>
        <View style={s.txSep} />
      </View>
      <Text style={[s.txAmount, isExpense && s.txAmountExpense]} numberOfLines={1}>
        {formatMoney(isExpense ? -tx.amount : tx.amount, user.currency)}
      </Text>
    </Pressable>
  );
}

/** Список операций, сгруппированный по месяцам */
export function TransactionList({
  items,
  grouped = true,
  onCalendar,
}: {
  items: Transaction[];
  grouped?: boolean;
  onCalendar?: () => void;
}) {
  const s = useStyles(makeStyles);
  const groups = useMemo(() => {
    if (!grouped) return [{ key: 'all', title: '', items }];
    const map = new Map<string, Transaction[]>();
    for (const tx of items) {
      const key = tx.date.slice(0, 7);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(tx);
    }
    return Array.from(map, ([key, list]) => ({
      key,
      title: formatMonthTitle(fromLocalIso(list[0].date)),
      items: list,
    }));
  }, [items, grouped]);

  return (
    <View style={s.groups}>
      {groups.map((g) => (
        <View key={g.key} style={s.group}>
          {grouped && (
            <View style={s.monthRow}>
              <Text style={s.monthTitle}>{g.title}</Text>
              {onCalendar && (
                <Pressable onPress={onCalendar} style={s.calendarBtn} accessibilityLabel="Open calendar">
                  <Ionicons name="calendar-outline" size={16} color="#093030" />
                </Pressable>
              )}
            </View>
          )}
          {g.items.map((tx) => (
            <TransactionRow key={tx.id} tx={tx} />
          ))}
        </View>
      ))}
    </View>
  );
}

/* ------------------- Столбчатая диаграмма ------------------- */

export interface ChartPoint {
  label: string;
  income: number;
  expense: number;
}

export function BarChart({ data, height = 150 }: { data: ChartPoint[]; height?: number }) {
  const s = useStyles(makeStyles);
  const user = useUser();
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]));
  const ticks = [1, 0.66, 0.33].map((k) => max * k);

  return (
    <View style={s.chart}>
      <View style={s.chartBody}>
        <View style={[s.axis, { height }]}>
          {ticks.map((t, i) => (
            <Text key={i} style={s.axisText}>
              {formatMoney(t, user.currency, { compact: true })}
            </Text>
          ))}
        </View>
        <View style={s.barsArea}>
          {data.map((d, i) => (
            <View key={i} style={s.barCol}>
              <View style={[s.barPair, { height }]}>
                <View style={[s.bar, s.barIncome, { height: Math.max(2, (d.income / max) * height) }]} />
                <View style={[s.bar, s.barExpense, { height: Math.max(2, (d.expense / max) * height) }]} />
              </View>
              <Text style={s.barLabel} numberOfLines={1}>
                {d.label}
              </Text>
            </View>
          ))}
        </View>
      </View>
      <View style={s.legend}>
        <View style={[s.legendDot, s.barIncome]} />
        <Text style={s.legendText}>Income</Text>
        <View style={[s.legendDot, s.barExpense]} />
        <Text style={s.legendText}>Expense</Text>
      </View>
    </View>
  );
}

/* ------------------- Карточки дохода/расхода ------------------- */

export function IncomeExpenseCards({
  income,
  expense,
  active,
  onPress,
  onSheet,
}: {
  income: number;
  expense: number;
  /** Карточки на светлом листе, а не в зелёной шапке */
  onSheet?: boolean;
  active?: 'income' | 'expense' | null;
  onPress?: (type: 'income' | 'expense') => void;
}) {
  const s = useStyles(makeStyles);
  const user = useUser();
  const { colors } = useApp();
  const card = (type: 'income' | 'expense', value: number) => {
    const on = active === type;
    return (
      <Pressable
        style={[s.ieCard, onSheet && s.ieCardOnSheet, on && s.ieCardActive]}
        onPress={() => onPress?.(type)}
        disabled={!onPress}
        accessibilityState={{ selected: on }}
      >
        <View style={[s.ieIcon, on && { backgroundColor: 'rgba(255,255,255,0.25)' }]}>
          <Ionicons
            name={type === 'income' ? 'arrow-up-outline' : 'arrow-down-outline'}
            size={18}
            color={on ? '#FFFFFF' : colors.blue}
          />
        </View>
        <Text style={[s.ieTitle, on && s.ieTextActive]}>{type === 'income' ? 'Income' : 'Expense'}</Text>
        <Text
          style={[s.ieValue, type === 'expense' && !on && { color: colors.blue }, on && s.ieTextActive]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {formatMoney(type === 'expense' ? -value : value, user.currency)}
        </Text>
      </Pressable>
    );
  };
  return (
    <View style={s.ieRow}>
      {card('income', income)}
      {card('expense', expense)}
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    balanceWrap: { gap: 12 },
    statsRow: { flexDirection: 'row', alignItems: 'center' },
    statCol: { flex: 1 },
    statLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
    statLabel: { fontSize: 12, fontWeight: '500', color: c.textOnHeader },
    balanceValue: { fontSize: 24, fontWeight: '800', color: c.header === c.primary ? '#F1FFF3' : c.text },
    expenseValue: { fontSize: 24, fontWeight: '800', color: c.blue },
    vDivider: { width: 1, height: 40, backgroundColor: 'rgba(9,48,48,0.25)', marginHorizontal: 14 },
    captionRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    caption: { fontSize: 12, fontWeight: '500', color: c.textOnHeader, flex: 1 },

    groups: { gap: 20 },
    group: { gap: 14 },
    monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    monthTitle: { fontSize: 16, fontWeight: '700', color: c.text },
    calendarBtn: {
      width: 32,
      height: 32,
      borderRadius: 12,
      backgroundColor: c.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    txRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    txMain: { flex: 1.3, minWidth: 0 },
    txTitle: { fontSize: 15, fontWeight: '700', color: c.text },
    txDate: { fontSize: 11, color: c.blue, marginTop: 2, fontWeight: '600' },
    txCategoryCol: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 0 },
    txSep: { width: 1, height: 26, backgroundColor: c.divider },
    txCategory: { flex: 1, fontSize: 12, color: c.text, textAlign: 'center' },
    txAmount: { flex: 1.1, fontSize: 14, fontWeight: '700', color: c.text, textAlign: 'right' },
    txAmountExpense: { color: c.blue },

    chart: { backgroundColor: c.pill, borderRadius: 28, padding: 16, gap: 10 },
    chartBody: { flexDirection: 'row', gap: 8 },
    axis: { justifyContent: 'space-between', width: 42 },
    axisText: { fontSize: 10, color: c.muted },
    barsArea: { flex: 1, flexDirection: 'row', justifyContent: 'space-around' },
    barCol: { alignItems: 'center', gap: 6, flex: 1 },
    barPair: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
    bar: { width: 7, borderRadius: 4 },
    barIncome: { backgroundColor: c.primary },
    barExpense: { backgroundColor: c.blue },
    barLabel: { fontSize: 10, color: c.text },
    legend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
    legendDot: { width: 10, height: 10, borderRadius: 5, marginLeft: 8 },
    legendText: { fontSize: 12, color: c.text },

    ieRow: { flexDirection: 'row', gap: 14 },
    ieCard: {
      flex: 1,
      backgroundColor: c.sheet,
      borderRadius: 18,
      paddingVertical: 14,
      paddingHorizontal: 12,
      alignItems: 'center',
      gap: 4,
    },
    ieCardOnSheet: { backgroundColor: c.pill },
    ieCardActive: { backgroundColor: c.blue },
    ieIcon: {
      width: 30,
      height: 30,
      borderRadius: 10,
      borderWidth: 1.5,
      borderColor: 'transparent',
      alignItems: 'center',
      justifyContent: 'center',
    },
    ieTitle: { fontSize: 14, fontWeight: '600', color: c.text },
    ieValue: { fontSize: 17, fontWeight: '800', color: c.text },
    ieTextActive: { color: '#FFFFFF' },
  });
