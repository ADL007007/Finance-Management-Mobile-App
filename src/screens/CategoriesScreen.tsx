import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '../components/Screen';
import { BalanceHeader } from '../components/finance';
import { Segmented } from '../components/ui';
import { CategoryIcon } from '../components/Icon';
import { NewCategoryModal } from '../components/NewCategoryModal';
import { useApp, useUser } from '../context/AppContext';
import { useDbQuery } from '../hooks/useDbQuery';
import { createCategory, getCategoriesWithTotals } from '../db/finance';
import type { TxType } from '../db/types';
import { formatMoney } from '../utils/format';
import { currentRange } from '../utils/period';
import { useStyles } from '../theme/useStyles';
import type { Palette } from '../theme/colors';
import { t } from '../i18n';

export function CategoriesScreen() {
  const s = useStyles(makeStyles);
  const { db, notifyDataChanged } = useApp();
  const user = useUser();
  const [type, setType] = useState<TxType>('expense');
  const [modal, setModal] = useState(false);

  const { data: categories } = useDbQuery(
    (d, uid) => getCategoriesWithTotals(d, uid, type, currentRange('Monthly')),
    [type],
    []
  );

  const save = async (data: { name: string; type: TxType; icon: string; color: string }) => {
    try {
      await createCategory(db, user.id, data);
    } catch {
      return t('A category with this name already exists');
    }
    setModal(false);
    setType(data.type);
    notifyDataChanged();
    return null;
  };

  return (
    <Screen title="Categories" back={false} header={<BalanceHeader />} tab="categories">
      <Segmented
        options={['expense', 'income'] as const}
        labels={{ expense: 'Expenses', income: 'Income' }}
        value={type}
        onChange={setType}
      />
      <Text style={s.hint}>{t('Amounts for this month. Tap a category to see its transactions.')}</Text>
      <View style={s.grid}>
        {categories.map((c) => (
          <Pressable
            key={c.id}
            style={s.tile}
            onPress={() => router.push({ pathname: '/category-detail', params: { id: String(c.id) } })}
          >
            <CategoryIcon name={c.icon} color={c.color} size={72} rounded={26} />
            <Text style={s.name} numberOfLines={1}>
              {t(c.name)}
            </Text>
            <Text style={s.total} numberOfLines={1}>
              {c.total > 0 ? formatMoney(c.total, user.currency, { compact: true }) : '—'}
            </Text>
          </Pressable>
        ))}
        {type === 'expense' && (
          <Pressable style={s.tile} onPress={() => router.push('/savings')}>
            <CategoryIcon name="wallet-outline" color="#0068FF" size={72} rounded={26} />
            <Text style={s.name}>{t('Savings')}</Text>
            <Text style={s.total}>{t('Goals')}</Text>
          </Pressable>
        )}
        <Pressable style={s.tile} onPress={() => setModal(true)} accessibilityLabel={t('Add category')}>
          <CategoryIcon name="add" color="#A6D8C5" size={72} rounded={26} />
          <Text style={s.name}>{t('More')}</Text>
          <Text style={s.total}> </Text>
        </Pressable>
      </View>

      <NewCategoryModal
        visible={modal}
        initialType={type}
        onClose={() => setModal(false)}
        onSave={save}
      />
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    hint: { fontSize: 12, color: c.muted, textAlign: 'center' },
    grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 },
    tile: { width: '33.33%', alignItems: 'center', gap: 4 },
    name: { fontSize: 13, fontWeight: '600', color: c.text, maxWidth: '92%', marginTop: 4 },
    total: { fontSize: 11, color: c.blue, fontWeight: '700' },
  });
