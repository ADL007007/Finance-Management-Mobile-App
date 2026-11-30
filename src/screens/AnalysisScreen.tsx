import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Screen } from '../components/Screen';
import { BalanceHeader, BarChart, IncomeExpenseCards, type ChartPoint } from '../components/finance';
import { EmptyState, SectionHeader, Segmented } from '../components/ui';
import { CategoryIcon } from '../components/Icon';
import { useUser } from '../context/AppContext';
import { useDbQuery } from '../hooks/useDbQuery';
import { getCategoriesWithTotals, getSavingsGoals, getTotals, getTotalsByRanges } from '../db/finance';
import type { CategoryWithTotal, SavingsGoal } from '../db/types';
import { formatMoney } from '../utils/format';
import { PERIODS, chartBuckets, currentRange, periodLabel, type Period } from '../utils/period';
import { useStyles } from '../theme/useStyles';
import type { Palette } from '../theme/colors';
import { t } from '../i18n';

interface AnalysisData {
  chart: ChartPoint[];
  income: number;
  expense: number;
  categories: CategoryWithTotal[];
  goals: SavingsGoal[];
}

export function AnalysisScreen() {
  const s = useStyles(makeStyles);
  const user = useUser();
  const [period, setPeriod] = useState<Period>('Monthly');

  const { data } = useDbQuery<AnalysisData>(
    async (db, uid) => {
      const buckets = chartBuckets(period);
      const range = currentRange(period);
      const [totals, current, categories, goals] = await Promise.all([
        getTotalsByRanges(db, uid, buckets),
        getTotals(db, uid, range),
        getCategoriesWithTotals(db, uid, 'expense', range),
        getSavingsGoals(db, uid),
      ]);
      return {
        chart: buckets.map((b, i) => ({ label: b.label, ...totals[i] })),
        income: current.income,
        expense: current.expense,
        categories: categories.filter((c) => c.total > 0),
        goals,
      };
    },
    [period],
    { chart: [], income: 0, expense: 0, categories: [], goals: [] }
  );

  const net = data.income - data.expense;

  return (
    <Screen title="Analysis" back={false} header={<BalanceHeader />} tab="analysis">
      <Segmented options={PERIODS} value={period} onChange={setPeriod} />

      <SectionHeader
        title="Income & Expenses"
        right={
          <View style={s.headerBtns}>
            <Pressable onPress={() => router.push('/search')} style={s.smallBtn} accessibilityLabel={t('Search')}>
              <Ionicons name="search" size={16} color="#093030" />
            </Pressable>
            <Pressable onPress={() => router.push('/calendar')} style={s.smallBtn} accessibilityLabel={t('Calendar')}>
              <Ionicons name="calendar-outline" size={16} color="#093030" />
            </Pressable>
          </View>
        }
      />
      <BarChart data={data.chart} />

      <IncomeExpenseCards income={data.income} expense={data.expense} onSheet />
      <Text style={[s.net, net < 0 && s.netNegative]}>
        {t('Income − expenses {period}: {sum}', { period: periodLabel(period), sum: formatMoney(net, user.currency, { sign: true }) })}
      </Text>

      <SectionHeader title={t('Expenses by category, {period}', { period: periodLabel(period) })} />
      {data.categories.length === 0 ? (
        <EmptyState icon="pie-chart-outline" title="No expenses in this period" />
      ) : (
        <View style={s.list}>
          {data.categories.map((c) => {
            const share = data.expense > 0 ? c.total / data.expense : 0;
            return (
              <Pressable
                key={c.id}
                style={s.catRow}
                onPress={() => router.push({ pathname: '/category-detail', params: { id: String(c.id) } })}
              >
                <CategoryIcon name={c.icon} color={c.color} size={38} rounded={13} />
                <View style={s.flex}>
                  <View style={s.catTop}>
                    <Text style={s.catName} numberOfLines={1}>
                      {t(c.name)}
                    </Text>
                    <Text style={s.catValue}>{formatMoney(c.total, user.currency)}</Text>
                  </View>
                  <View style={s.shareTrack}>
                    <View style={[s.shareFill, { width: `${share * 100}%`, backgroundColor: c.color }]} />
                  </View>
                </View>
                <Text style={s.percent}>{Math.round(share * 100)}%</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      <SectionHeader
        title="My Targets"
        right={
          <Pressable onPress={() => router.push('/savings')}>
            <Text style={s.link}>{t('Manage')}</Text>
          </Pressable>
        }
      />
      {data.goals.length === 0 ? (
        <EmptyState icon="flag-outline" title="No savings goals" text="Create a goal on the Savings screen." />
      ) : (
        <View style={s.targets}>
          {data.goals.map((g) => {
            const p = Math.min(1, g.saved / g.targetAmount);
            return (
              <Pressable
                key={g.id}
                style={s.target}
                onPress={() => router.push({ pathname: '/savings', params: { goalId: String(g.id) } })}
              >
                <View style={[s.targetRing, { borderColor: g.color }]}>
                  <Text style={s.targetPct}>{Math.round(p * 100)}%</Text>
                </View>
                <Text style={s.targetName} numberOfLines={1}>
                  {g.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    flex: { flex: 1 },
    headerBtns: { flexDirection: 'row', gap: 8 },
    smallBtn: {
      width: 32,
      height: 32,
      borderRadius: 12,
      backgroundColor: c.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    net: { textAlign: 'center', fontSize: 14, fontWeight: '700', color: c.text },
    netNegative: { color: c.danger },
    list: { gap: 14 },
    catRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    catTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6, gap: 8 },
    catName: { flex: 1, fontSize: 14, fontWeight: '600', color: c.text },
    catValue: { fontSize: 13, fontWeight: '700', color: c.blue },
    shareTrack: { height: 8, borderRadius: 4, backgroundColor: c.pill, overflow: 'hidden' },
    shareFill: { height: '100%', borderRadius: 4 },
    percent: { width: 40, textAlign: 'right', fontSize: 13, fontWeight: '700', color: c.text },
    link: { fontSize: 14, fontWeight: '700', color: c.blue },
    targets: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    target: {
      width: '30%',
      backgroundColor: c.pill,
      borderRadius: 20,
      paddingVertical: 14,
      alignItems: 'center',
      gap: 8,
    },
    targetRing: {
      width: 58,
      height: 58,
      borderRadius: 29,
      borderWidth: 4,
      alignItems: 'center',
      justifyContent: 'center',
    },
    targetPct: { fontSize: 13, fontWeight: '800', color: c.text },
    targetName: { fontSize: 12, fontWeight: '600', color: c.text, maxWidth: '90%' },
  });
