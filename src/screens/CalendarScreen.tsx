import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { TransactionList } from '../components/finance';
import { EmptyState, SectionHeader, Segmented } from '../components/ui';
import { useUser, useTheme } from '../context/AppContext';
import { useDbQuery } from '../hooks/useDbQuery';
import { getCategoriesWithTotals, getDailyTotals, getTransactions } from '../db/finance';
import { MONTH_NAMES, WEEKDAY_SHORT, formatMoney, fromDateKey, toDateKey } from '../utils/format';
import { monthRange } from '../utils/period';
import { useStyles } from '../theme/useStyles';
import type { Palette } from '../theme/colors';

type View_ = 'Spends' | 'Categories';

/** Календарь месяца: точки в дни с операциями, список операций выбранного дня */
export function CalendarScreen() {
  const s = useStyles(makeStyles);
  const c = useTheme();
  const user = useUser();
  const today = new Date();
  const [month, setMonth] = useState({ y: today.getFullYear(), m: today.getMonth() });
  const [selected, setSelected] = useState(toDateKey(today));
  const [mode, setMode] = useState<View_>('Spends');

  const range = useMemo(() => monthRange(month.y, month.m), [month]);
  const dayRange = useMemo(() => {
    const d = fromDateKey(selected);
    d.setDate(d.getDate() + 1);
    return { start: selected, end: toDateKey(d) };
  }, [selected]);

  const { data: daily } = useDbQuery((db, uid) => getDailyTotals(db, uid, range), [range], []);
  const { data: dayTx } = useDbQuery((db, uid) => getTransactions(db, uid, { range: dayRange }), [dayRange], []);
  const { data: cats } = useDbQuery(
    (db, uid) => getCategoriesWithTotals(db, uid, 'expense', range),
    [range],
    []
  );

  const byDay = useMemo(() => new Map(daily.map((d) => [d.day, d])), [daily]);
  const monthExpense = cats.reduce((sum, x) => sum + x.total, 0);

  // Сетка календаря: пустые ячейки до первого дня (неделя с понедельника)
  const cells = useMemo(() => {
    const first = new Date(month.y, month.m, 1);
    const offset = (first.getDay() + 6) % 7;
    const days = new Date(month.y, month.m + 1, 0).getDate();
    return [
      ...Array.from({ length: offset }, () => null),
      ...Array.from({ length: days }, (_, i) => toDateKey(new Date(month.y, month.m, i + 1))),
    ];
  }, [month]);

  const shift = (delta: number) => {
    const d = new Date(month.y, month.m + delta, 1);
    setMonth({ y: d.getFullYear(), m: d.getMonth() });
    setSelected(toDateKey(d));
  };

  return (
    <Screen title="Calendar">
      <View style={s.calendar}>
        <View style={s.monthRow}>
          <Pressable onPress={() => shift(-1)} hitSlop={10} accessibilityLabel="Previous month">
            <Ionicons name="chevron-back" size={22} color={c.text} />
          </Pressable>
          <Text style={s.monthTitle}>
            {MONTH_NAMES[month.m]} {month.y}
          </Text>
          <Pressable onPress={() => shift(1)} hitSlop={10} accessibilityLabel="Next month">
            <Ionicons name="chevron-forward" size={22} color={c.text} />
          </Pressable>
        </View>
        <View style={s.grid}>
          {WEEKDAY_SHORT.map((w) => (
            <Text key={w} style={[s.cell, s.weekday]}>
              {w}
            </Text>
          ))}
          {cells.map((key, i) => {
            if (!key) return <View key={`e${i}`} style={s.cell} />;
            const info = byDay.get(key);
            const active = key === selected;
            return (
              <Pressable
                key={key}
                style={[s.cell, s.day, active && s.dayActive]}
                onPress={() => setSelected(key)}
                accessibilityLabel={key}
              >
                <Text style={[s.dayText, active && s.dayTextActive]}>{Number(key.slice(8))}</Text>
                <View style={s.dots}>
                  {!!info?.income && <View style={[s.dot, { backgroundColor: c.primary }]} />}
                  {!!info?.expense && <View style={[s.dot, { backgroundColor: c.blue }]} />}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Segmented options={['Spends', 'Categories'] as const} value={mode} onChange={setMode} />

      {mode === 'Spends' ? (
        <>
          <SectionHeader title={selected === toDateKey(today) ? 'Today' : selected.split('-').reverse().join('/')} />
          {dayTx.length === 0 ? (
            <EmptyState icon="calendar-outline" title="No transactions this day" />
          ) : (
            <TransactionList items={dayTx} grouped={false} />
          )}
        </>
      ) : (
        <>
          <SectionHeader title={`Expenses in ${MONTH_NAMES[month.m]}`} />
          {monthExpense === 0 ? (
            <EmptyState icon="pie-chart-outline" title="No expenses this month" />
          ) : (
            <View style={s.shares}>
              {cats
                .filter((x) => x.total > 0)
                .map((x) => {
                  const pct = x.total / monthExpense;
                  return (
                    <View key={x.id} style={s.shareRow}>
                      <View style={[s.legend, { backgroundColor: x.color }]} />
                      <Text style={s.shareName}>{x.name}</Text>
                      <Text style={s.shareValue}>{formatMoney(x.total, user.currency)}</Text>
                      <Text style={s.sharePct}>{Math.round(pct * 100)}%</Text>
                    </View>
                  );
                })}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    calendar: { backgroundColor: c.pill, borderRadius: 24, padding: 14, gap: 8 },
    monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
    monthTitle: { fontSize: 16, fontWeight: '700', color: c.text },
    grid: { flexDirection: 'row', flexWrap: 'wrap' },
    cell: { width: `${100 / 7}%`, alignItems: 'center', justifyContent: 'center', height: 42 },
    weekday: { fontSize: 11, fontWeight: '700', color: c.blue, textAlign: 'center', textAlignVertical: 'center', height: 24 },
    day: { borderRadius: 14 },
    dayActive: { backgroundColor: c.primary },
    dayText: { fontSize: 14, color: c.text, fontWeight: '600' },
    dayTextActive: { color: '#093030' },
    dots: { flexDirection: 'row', gap: 3, height: 5, marginTop: 2 },
    dot: { width: 5, height: 5, borderRadius: 3 },
    shares: { gap: 12 },
    shareRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    legend: { width: 14, height: 14, borderRadius: 4 },
    shareName: { flex: 1, fontSize: 14, color: c.text, fontWeight: '600' },
    shareValue: { fontSize: 13, color: c.blue, fontWeight: '700' },
    sharePct: { width: 42, textAlign: 'right', fontSize: 13, fontWeight: '700', color: c.text },
  });
