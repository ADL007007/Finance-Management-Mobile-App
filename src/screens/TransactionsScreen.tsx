import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen } from '../components/Screen';
import { IncomeExpenseCards, TransactionList, useBalance } from '../components/finance';
import { EmptyState, Button } from '../components/ui';
import { useUser } from '../context/AppContext';
import { useDbQuery } from '../hooks/useDbQuery';
import { getTotals, getTransactions } from '../db/finance';
import type { TxType } from '../db/types';
import { formatMoney } from '../utils/format';
import { useStyles } from '../theme/useStyles';
import type { Palette } from '../theme/colors';
import { t } from '../i18n';

export function TransactionsScreen() {
  const s = useStyles(makeStyles);
  const user = useUser();
  const params = useLocalSearchParams<{ type?: string }>();
  const initial: TxType | null = params.type === 'income' || params.type === 'expense' ? params.type : null;
  const [filter, setFilter] = useState<TxType | null>(initial);

  useEffect(() => setFilter(initial), [initial]);

  const { data: balance } = useBalance();
  const { data: totals } = useDbQuery((db, uid) => getTotals(db, uid), [], { income: 0, expense: 0 });
  const { data: txs, loading } = useDbQuery(
    (db, uid) => getTransactions(db, uid, { type: filter ?? undefined }),
    [filter],
    []
  );

  const header = (
    <View style={s.header}>
      <View style={s.banner}>
        <Text style={s.bannerLabel}>{t('Total Balance')}</Text>
        <Text style={s.bannerValue} numberOfLines={1} adjustsFontSizeToFit>
          {formatMoney(balance.balance, user.currency)}
        </Text>
      </View>
      <IncomeExpenseCards
        income={totals.income}
        expense={totals.expense}
        active={filter}
        onPress={(t) => setFilter((f) => (f === t ? null : t))}
      />
    </View>
  );

  const right = (
    <Pressable onPress={() => router.push('/search')} style={s.iconBtn} accessibilityLabel={t('Search')}>
      <Ionicons name="search" size={18} color="#093030" />
    </Pressable>
  );

  return (
    <Screen
      title="Transactions"
      back={false}
      right={right}
      header={header}
      tab="transactions"
      footer={
        <Button
          title={filter === 'income' ? 'Add Income' : filter === 'expense' ? 'Add Expense' : 'Add Transaction'}
          onPress={() =>
            router.push({ pathname: '/add-transaction', params: filter ? { type: filter } : {} })
          }
        />
      }
    >
      {!loading && txs.length === 0 ? (
        <EmptyState
          icon="swap-horizontal-outline"
          title={filter === 'income' ? 'No income yet' : filter === 'expense' ? 'No expenses yet' : 'No transactions yet'}
          text="Tap the button below to add one."
        />
      ) : (
        <TransactionList items={txs} onCalendar={() => router.push('/calendar')} />
      )}
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    header: { gap: 14 },
    banner: {
      backgroundColor: c.sheet,
      borderRadius: 16,
      paddingVertical: 12,
      alignItems: 'center',
      marginHorizontal: 20,
    },
    bannerLabel: { fontSize: 14, fontWeight: '600', color: c.text },
    bannerValue: { fontSize: 24, fontWeight: '800', color: c.text },
    iconBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: '#DFF7E2',
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
