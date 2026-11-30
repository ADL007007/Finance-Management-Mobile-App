import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen } from '../components/Screen';
import { TransactionList } from '../components/finance';
import { Button, ConfirmModal, EmptyState, ErrorText } from '../components/ui';
import { CategoryIcon } from '../components/Icon';
import { useApp, useUser } from '../context/AppContext';
import { useDbQuery } from '../hooks/useDbQuery';
import { deleteCategory, getCategory, getTransactions } from '../db/finance';
import { formatMoney } from '../utils/format';
import { currentRange } from '../utils/period';
import { useStyles } from '../theme/useStyles';
import type { Palette } from '../theme/colors';
import { t } from '../i18n';

export function CategoryDetailScreen() {
  const s = useStyles(makeStyles);
  const { db, notifyDataChanged } = useApp();
  const user = useUser();
  const { id } = useLocalSearchParams<{ id: string }>();
  const categoryId = Number(id);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data } = useDbQuery(
    async (d, uid) => {
      const [category, txs] = await Promise.all([
        getCategory(d, uid, categoryId),
        getTransactions(d, uid, { categoryId }),
      ]);
      const month = await getTransactions(d, uid, { categoryId, range: currentRange('Monthly') });
      return {
        category,
        txs,
        total: txs.reduce((a, t) => a + t.amount, 0),
        month: month.reduce((a, t) => a + t.amount, 0),
      };
    },
    [categoryId],
    { category: null, txs: [], total: 0, month: 0 } as {
      category: Awaited<ReturnType<typeof getCategory>>;
      txs: Awaited<ReturnType<typeof getTransactions>>;
      total: number;
      month: number;
    }
  );

  const { category } = data;
  const isExpense = category?.type === 'expense';

  const remove = async () => {
    setConfirm(false);
    try {
      await deleteCategory(db, user.id, categoryId);
      notifyDataChanged();
      router.back();
    } catch (e) {
      setError(e instanceof Error ? t(e.message) : t('Could not delete'));
    }
  };

  const header = category && (
    <View style={s.header}>
      <CategoryIcon name={category.icon} color={category.color} size={64} rounded={22} />
      <View style={s.stats}>
        <View style={s.stat}>
          <Text style={s.statLabel}>{t('This month')}</Text>
          <Text style={s.statValue}>{formatMoney(data.month, user.currency)}</Text>
        </View>
        <View style={s.stat}>
          <Text style={s.statLabel}>{t('All time')}</Text>
          <Text style={s.statValue}>{formatMoney(data.total, user.currency)}</Text>
        </View>
      </View>
    </View>
  );

  return (
    <Screen
      title={category ? t(category.name) : t('Category')}
      header={header}
      right={
        <Pressable onPress={() => setConfirm(true)} hitSlop={10} accessibilityLabel={t('Delete category')}>
          <Ionicons name="trash-outline" size={22} color={s.trash.color} />
        </Pressable>
      }
      footer={
        <Button
          title={isExpense ? 'Add Expense' : 'Add Income'}
          onPress={() =>
            router.push({
              pathname: '/add-transaction',
              params: { type: category?.type ?? 'expense', categoryId: String(categoryId) },
            })
          }
        />
      }
    >
      <ErrorText>{error}</ErrorText>
      {data.txs.length === 0 ? (
        <EmptyState icon="receipt-outline" title="No transactions in this category" />
      ) : (
        <TransactionList items={data.txs} />
      )}
      <ConfirmModal
        visible={confirm}
        title="Delete Category"
        message={
          data.txs.length > 0
            ? 'This category has transactions. Delete them first.'
            : 'Are you sure you want to delete this category?'
        }
        confirmText="Delete"
        danger
        onConfirm={remove}
        onClose={() => setConfirm(false)}
      />
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'center', gap: 16 },
    stats: { flex: 1, flexDirection: 'row', gap: 10 },
    stat: { flex: 1, backgroundColor: c.sheet, borderRadius: 16, padding: 10 },
    statLabel: { fontSize: 12, color: c.text },
    statValue: { fontSize: 15, fontWeight: '800', color: c.text, marginTop: 2 },
    trash: { color: c.textOnHeader },
  });
