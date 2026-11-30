import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { TransactionList } from '../components/finance';
import { EmptyState, Field, Segmented } from '../components/ui';
import { useTheme, useUser } from '../context/AppContext';
import { useDbQuery } from '../hooks/useDbQuery';
import { getCategories, getTransactions } from '../db/finance';
import type { TxType } from '../db/types';
import { formatMoney, fromDateKey, parseUserDate, toDateKey } from '../utils/format';
import { currentRange, type Period } from '../utils/period';
import { useStyles } from '../theme/useStyles';
import type { Palette } from '../theme/colors';
import { t } from '../i18n';

type TypeFilter = 'All' | 'Income' | 'Expense';
type DatePreset = 'All time' | Period | 'Custom';
const PRESETS: DatePreset[] = ['All time', 'Weekly', 'Monthly', 'Yearly', 'Custom'];

export function SearchScreen() {
  const s = useStyles(makeStyles);
  const c = useTheme();
  const user = useUser();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [type, setType] = useState<TypeFilter>('All');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [preset, setPreset] = useState<DatePreset>('All time');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setQuery(text), 250);
    return () => clearTimeout(t);
  }, [text]);

  const txType: TxType | undefined = type === 'All' ? undefined : type === 'Income' ? 'income' : 'expense';
  const { data: categories } = useDbQuery((db, uid) => getCategories(db, uid, txType), [txType], []);

  let range: { start: string; end: string } | undefined;
  let rangeError: string | null = null;
  if (preset === 'Custom') {
    const a = parseUserDate(from);
    const b = parseUserDate(to);
    if ((from && !a) || (to && !b)) rangeError = t('Use DD/MM/YYYY');
    else if (a || b) {
      const end = b ? fromDateKey(b) : new Date(2100, 0, 1);
      end.setDate(end.getDate() + 1);
      range = { start: a ?? '0000-01-01', end: toDateKey(end) };
    }
  } else if (preset !== 'All time') {
    range = currentRange(preset);
  }
  const rangeKey = range ? `${range.start}|${range.end}` : '';

  const { data: results } = useDbQuery(
    (db, uid) =>
      getTransactions(db, uid, {
        search: query,
        type: txType,
        categoryId: categoryId ?? undefined,
        range,
      }),
    [query, txType, categoryId, rangeKey],
    []
  );

  const income = results.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0);
  const expense = results.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0);

  return (
    <Screen title="Search">
      <Field
        label="Search"
        value={text}
        onChangeText={setText}
        placeholder="Title, note or category"
        autoFocus
        returnKeyType="search"
        right={<Ionicons name="search" size={18} color={c.text} />}
      />
      <Segmented
        options={['All', 'Income', 'Expense'] as const}
        value={type}
        onChange={(v) => {
          setType(v);
          setCategoryId(null);
        }}
      />

      <Text style={s.label}>{t('Categories')}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
        <Chip label="Any" active={categoryId === null} onPress={() => setCategoryId(null)} />
        {categories.map((cat) => (
          <Chip key={cat.id} label={cat.name} active={categoryId === cat.id} onPress={() => setCategoryId(cat.id)} />
        ))}
      </ScrollView>

      <Text style={s.label}>{t('Date')}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
        {PRESETS.map((p) => (
          <Chip
            key={p}
            label={p === 'Weekly' ? 'This week' : p === 'Monthly' ? 'This month' : p === 'Yearly' ? 'This year' : p}
            active={preset === p}
            onPress={() => setPreset(p)}
          />
        ))}
      </ScrollView>
      {preset === 'Custom' && (
        <View style={s.row}>
          <View style={s.flex}>
            <Field label="From" value={from} onChangeText={setFrom} placeholder="DD/MM/YYYY" maxLength={10} />
          </View>
          <View style={s.flex}>
            <Field label="To" value={to} onChangeText={setTo} placeholder="DD/MM/YYYY" maxLength={10} error={rangeError} />
          </View>
        </View>
      )}

      <View style={s.summary}>
        <Text style={s.summaryText}>{t('Found: {n}', { n: results.length })}</Text>
        <Text style={[s.summaryText, { color: c.primary }]}>{formatMoney(income, user.currency, { sign: true })}</Text>
        <Text style={[s.summaryText, { color: c.blue }]}>{formatMoney(-expense, user.currency)}</Text>
      </View>

      {results.length === 0 ? (
        <EmptyState icon="search-outline" title="Nothing found" text="Try another word or filter." />
      ) : (
        <TransactionList items={results} />
      )}
    </Screen>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const s = useStyles(makeStyles);
  return (
    <Pressable onPress={onPress} style={[s.chip, active && s.chipActive]} accessibilityState={{ selected: active }}>
      <Text style={[s.chipText, active && s.chipTextActive]}>{t(label)}</Text>
    </Pressable>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    flex: { flex: 1 },
    label: { fontSize: 15, fontWeight: '600', color: c.text, marginBottom: -8, marginLeft: 4 },
    chips: { gap: 8, paddingVertical: 2 },
    chip: { paddingHorizontal: 14, height: 34, borderRadius: 17, backgroundColor: c.pill, justifyContent: 'center' },
    chipActive: { backgroundColor: c.primary },
    chipText: { fontSize: 13, fontWeight: '600', color: c.text },
    chipTextActive: { color: '#093030' },
    row: { flexDirection: 'row', gap: 12 },
    summary: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      backgroundColor: c.pill,
      borderRadius: 16,
      padding: 12,
    },
    summaryText: { fontSize: 13, fontWeight: '700', color: c.text },
  });
