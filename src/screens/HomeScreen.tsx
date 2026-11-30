import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Screen } from '../components/Screen';
import { BalanceHeader, TransactionList } from '../components/finance';
import { EmptyState, Segmented } from '../components/ui';
import { safeIcon } from '../components/Icon';
import { useUser, useTheme } from '../context/AppContext';
import { useDbQuery } from '../hooks/useDbQuery';
import { getCategoriesWithTotals, getSavingsGoals, getTotals, getTransactions } from '../db/finance';
import { formatMoney, greeting } from '../utils/format';
import { currentRange, periodLabel, type Period } from '../utils/period';
import { useStyles } from '../theme/useStyles';
import type { Palette } from '../theme/colors';
import { t } from '../i18n';

const HOME_PERIODS = ['Daily', 'Weekly', 'Monthly'] as const;

export function HomeScreen() {
  const s = useStyles(makeStyles);
  const c = useTheme();
  const user = useUser();
  const [period, setPeriod] = useState<Period>('Monthly');

  const { data: txs, loading } = useDbQuery(
    (db, uid) => getTransactions(db, uid, { range: currentRange(period), limit: 15 }),
    [period],
    []
  );

  const { data: summary } = useDbQuery(
    async (db, uid) => {
      const week = currentRange('Weekly');
      const [goals, weekTotals, cats] = await Promise.all([
        getSavingsGoals(db, uid),
        getTotals(db, uid, week),
        getCategoriesWithTotals(db, uid, 'expense', week),
      ]);
      const target = goals.reduce((sum, g) => sum + g.targetAmount, 0);
      const saved = goals.reduce((sum, g) => sum + Math.min(g.saved, g.targetAmount), 0);
      return {
        goalsProgress: target > 0 ? saved / target : 0,
        hasGoals: goals.length > 0,
        weekIncome: weekTotals.income,
        topCategory: cats[0] && cats[0].total > 0 ? cats[0] : null,
      };
    },
    [],
    { goalsProgress: 0, hasGoals: false, weekIncome: 0, topCategory: null as null | { name: string; icon: string; total: number } }
  );

  const header = (
    <View style={s.headerWrap}>
      <View style={s.greetingRow}>
        <View style={s.flex}>
          <Text style={s.greetingTitle} numberOfLines={1}>
            {t('Hi, {name}', { name: user.name.split(' ')[0] })}
          </Text>
          <Text style={s.greetingSub}>{greeting()}</Text>
        </View>
        <Pressable
          onPress={() => router.push('/currency')}
          style={s.headerBtn}
          accessibilityLabel={t('Exchange rates')}
        >
          <Ionicons name="swap-vertical-outline" size={18} color="#093030" />
        </Pressable>
        <Pressable
          onPress={() => router.push('/notifications')}
          style={s.headerBtn}
          accessibilityLabel={t('Notifications')}
        >
          <Ionicons name="notifications-outline" size={18} color="#093030" />
        </Pressable>
      </View>
      <BalanceHeader />
    </View>
  );

  return (
    <Screen back={false} bell={false} header={header} tab="home">
      <View style={s.summaryCard}>
        <Pressable style={s.savings} onPress={() => router.push('/savings')} accessibilityLabel={t('Savings goals')}>
          <View style={s.ring}>
            <Ionicons name="car-sport-outline" size={26} color="#093030" />
          </View>
          <Text style={s.savingsText}>
            {summary.hasGoals ? t('{pct}% saved', { pct: Math.round(summary.goalsProgress * 100) }) : t('Savings')}
          </Text>
          <Text style={s.savingsText}>{t('On Goals')}</Text>
        </Pressable>
        <View style={s.cardDivider} />
        <View style={s.metrics}>
          <Pressable
            style={s.metric}
            onPress={() => router.push({ pathname: '/transactions', params: { type: 'income' } })}
          >
            <Ionicons name="wallet-outline" size={24} color="#093030" />
            <View style={s.flex}>
              <Text style={s.metricTitle}>{t('Income This Week')}</Text>
              <Text style={s.metricValue} numberOfLines={1}>
                {formatMoney(summary.weekIncome, user.currency)}
              </Text>
            </View>
          </Pressable>
          <View style={s.hDivider} />
          <Pressable style={s.metric} onPress={() => router.push('/analysis')}>
            <Ionicons
              name={summary.topCategory ? safeIcon(summary.topCategory.icon) : 'restaurant-outline'}
              size={24}
              color="#093030"
            />
            <View style={s.flex}>
              <Text style={s.metricTitle} numberOfLines={1}>
                {summary.topCategory
                  ? t('{category} This Week', { category: t(summary.topCategory.name) })
                  : t('Top Expense This Week')}
              </Text>
              <Text style={[s.metricValue, s.metricExpense]} numberOfLines={1}>
                {formatMoney(-(summary.topCategory?.total ?? 0), user.currency)}
              </Text>
            </View>
          </Pressable>
        </View>
      </View>

      <View style={s.actions}>
        <Pressable
          style={[s.action, { backgroundColor: c.primary }]}
          onPress={() => router.push({ pathname: '/add-transaction', params: { type: 'income' } })}
        >
          <Ionicons name="add-circle-outline" size={20} color="#093030" />
          <Text style={s.actionText}>{t('Add Income')}</Text>
        </Pressable>
        <Pressable
          style={[s.action, { backgroundColor: c.blue }]}
          onPress={() => router.push({ pathname: '/add-transaction', params: { type: 'expense' } })}
        >
          <Ionicons name="remove-circle-outline" size={20} color="#FFFFFF" />
          <Text style={[s.actionText, { color: '#FFFFFF' }]}>{t('Add Expense')}</Text>
        </Pressable>
      </View>

      <Segmented options={HOME_PERIODS} value={period as (typeof HOME_PERIODS)[number]} onChange={setPeriod} />

      {!loading && txs.length === 0 ? (
        <EmptyState
          icon="receipt-outline"
          title={t('No transactions {period}', { period: periodLabel(period) })}
          text="Add your first income or expense, and the balance will update automatically."
        />
      ) : (
        <TransactionList items={txs} grouped={false} />
      )}
      {txs.length > 0 && (
        <Pressable onPress={() => router.push('/transactions')}>
          <Text style={s.seeAll}>{t('See all transactions')}</Text>
        </Pressable>
      )}
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    flex: { flex: 1 },
    headerWrap: { gap: 18, paddingTop: 8 },
    greetingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    greetingTitle: { fontSize: 20, fontWeight: '700', color: c.textOnHeader },
    greetingSub: { fontSize: 13, color: c.textOnHeader, marginTop: 2 },
    headerBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: '#DFF7E2',
      alignItems: 'center',
      justifyContent: 'center',
    },
    summaryCard: {
      backgroundColor: c.primary,
      borderRadius: 28,
      padding: 16,
      flexDirection: 'row',
      alignItems: 'center',
    },
    savings: { width: 92, alignItems: 'center' },
    ring: {
      width: 64,
      height: 64,
      borderRadius: 32,
      borderWidth: 3,
      borderColor: '#0068FF',
      backgroundColor: '#DFF7E2',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 6,
    },
    savingsText: { fontSize: 12, fontWeight: '600', color: '#093030', textAlign: 'center' },
    cardDivider: { width: 1.5, height: 92, backgroundColor: '#F1FFF3', marginHorizontal: 12 },
    metrics: { flex: 1, gap: 10 },
    metric: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    metricTitle: { fontSize: 12, fontWeight: '600', color: '#093030' },
    metricValue: { fontSize: 15, fontWeight: '800', color: '#093030', marginTop: 2 },
    metricExpense: { color: '#0068FF' },
    hDivider: { height: 1.5, backgroundColor: '#F1FFF3' },
    actions: { flexDirection: 'row', gap: 12 },
    action: {
      flex: 1,
      height: 46,
      borderRadius: 23,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    actionText: { fontSize: 15, fontWeight: '700', color: '#093030' },
    seeAll: { textAlign: 'center', fontSize: 14, fontWeight: '700', color: c.blue },
  });
