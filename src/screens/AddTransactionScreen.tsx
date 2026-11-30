import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen } from '../components/Screen';
import { Button, ConfirmModal, ErrorText, Field, Segmented } from '../components/ui';
import { CategoryIcon } from '../components/Icon';
import { useApp, useUser } from '../context/AppContext';
import { useDbQuery } from '../hooks/useDbQuery';
import {
  createTransaction,
  deleteTransaction,
  getCategories,
  getTransaction,
  updateTransaction,
} from '../db/finance';
import type { TxType } from '../db/types';
import {
  currencySymbol,
  formatShortDate,
  fromLocalIso,
  parseAmount,
  parseUserDate,
  toDateKey,
} from '../utils/format';
import { useStyles } from '../theme/useStyles';
import type { Palette } from '../theme/colors';

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Добавление и редактирование операции.
 *   /add-transaction?type=expense            — новый расход
 *   /add-transaction?type=expense&categoryId=3 — с выбранной категорией
 *   /add-transaction?id=12                   — редактирование
 */
export function AddTransactionScreen() {
  const s = useStyles(makeStyles);
  const { db, notifyDataChanged } = useApp();
  const user = useUser();
  const params = useLocalSearchParams<{ id?: string; type?: string; categoryId?: string }>();
  const editId = params.id ? Number(params.id) : null;

  const now = new Date();
  const [type, setType] = useState<TxType>(params.type === 'income' ? 'income' : 'expense');
  const [categoryId, setCategoryId] = useState<number | null>(
    params.categoryId ? Number(params.categoryId) : null
  );
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(formatShortDate(toDateKey(now)));
  const [time, setTime] = useState(`${pad(now.getHours())}:${pad(now.getMinutes())}`);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { data: categories } = useDbQuery((d, uid) => getCategories(d, uid, type), [type], []);

  // Загрузка операции для редактирования
  useEffect(() => {
    if (!editId) return;
    getTransaction(db, user.id, editId).then((tx) => {
      if (!tx) return setFormError('Transaction not found');
      const d = fromLocalIso(tx.date);
      setType(tx.type);
      setCategoryId(tx.categoryId);
      setTitle(tx.title);
      setAmount(String(tx.amount));
      setDate(formatShortDate(toDateKey(d)));
      setTime(`${pad(d.getHours())}:${pad(d.getMinutes())}`);
      setNote(tx.note);
    });
  }, [db, user.id, editId]);

  // При смене типа сбрасываем категорию, если она другого типа
  useEffect(() => {
    if (categoryId && categories.length > 0 && !categories.some((c) => c.id === categoryId)) {
      setCategoryId(null);
    }
  }, [categories, categoryId]);

  const save = async () => {
    const e: Record<string, string> = {};
    const value = parseAmount(amount);
    const dateKey = parseUserDate(date);
    if (!categoryId) e.category = 'Choose a category';
    if (!title.trim()) e.title = 'Enter a title';
    if (!(value > 0)) e.amount = 'Enter an amount greater than 0';
    else if (value > 1e12) e.amount = 'Amount is too large';
    if (!dateKey) e.date = 'Date must be DD/MM/YYYY';
    if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(time.trim())) e.time = 'Time must be HH:MM';
    setErrors(e);
    if (Object.keys(e).length > 0 || !categoryId || !dateKey) return;

    const [h, m] = time.trim().split(':').map(Number);
    const input = {
      categoryId,
      type,
      title,
      amount: value,
      note,
      date: `${dateKey}T${pad(h)}:${pad(m)}`,
    };
    setSaving(true);
    try {
      if (editId) await updateTransaction(db, user.id, editId, input);
      else await createTransaction(db, user.id, input);
      notifyDataChanged();
      router.back();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save');
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!editId) return;
    await deleteTransaction(db, user.id, editId);
    setConfirmDelete(false);
    notifyDataChanged();
    router.back();
  };

  const setQuickDate = (offset: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    setDate(formatShortDate(toDateKey(d)));
  };

  return (
    <Screen
      title={editId ? 'Edit Transaction' : type === 'income' ? 'Add Income' : 'Add Expense'}
      bell={false}
      footer={
        <View style={s.footer}>
          <Button title="Save" onPress={save} loading={saving} />
          {editId && <Button title="Delete" variant="secondary" onPress={() => setConfirmDelete(true)} />}
        </View>
      }
    >
      <Segmented
        options={['expense', 'income'] as const}
        labels={{ expense: 'Expense', income: 'Income' }}
        value={type}
        onChange={setType}
      />

      <View style={s.block}>
        <Text style={s.label}>Category</Text>
        <View style={s.cats}>
          {categories.map((c) => {
            const active = c.id === categoryId;
            return (
              <Pressable
                key={c.id}
                onPress={() => setCategoryId(c.id)}
                style={[s.cat, active && s.catActive]}
                accessibilityState={{ selected: active }}
              >
                <CategoryIcon name={c.icon} color={c.color} size={36} rounded={12} />
                <Text style={s.catText} numberOfLines={1}>
                  {c.name}
                </Text>
              </Pressable>
            );
          })}
          <Pressable style={s.cat} onPress={() => router.push('/categories')}>
            <CategoryIcon name="add" color="#A6D8C5" size={36} rounded={12} />
            <Text style={s.catText}>New</Text>
          </Pressable>
        </View>
        {!!errors.category && <Text style={s.error}>{errors.category}</Text>}
      </View>

      <Field
        label="Title"
        value={title}
        onChangeText={setTitle}
        placeholder={type === 'income' ? 'Salary' : 'Dinner'}
        error={errors.title}
        maxLength={40}
      />
      <Field
        label={`Amount, ${currencySymbol(user.currency)}`}
        value={amount}
        onChangeText={setAmount}
        placeholder="0"
        keyboardType="decimal-pad"
        error={errors.amount}
      />
      <View style={s.row}>
        <View style={s.flex}>
          <Field label="Date" value={date} onChangeText={setDate} placeholder="DD/MM/YYYY" error={errors.date} maxLength={10} />
        </View>
        <View style={s.timeCol}>
          <Field label="Time" value={time} onChangeText={setTime} placeholder="HH:MM" error={errors.time} maxLength={5} />
        </View>
      </View>
      <View style={s.quick}>
        <Pressable style={s.chip} onPress={() => setQuickDate(0)}>
          <Text style={s.chipText}>Today</Text>
        </Pressable>
        <Pressable style={s.chip} onPress={() => setQuickDate(-1)}>
          <Text style={s.chipText}>Yesterday</Text>
        </Pressable>
      </View>
      <Field
        label="Note"
        value={note}
        onChangeText={setNote}
        placeholder="Optional"
        multiline
        maxLength={200}
        style={s.note}
      />
      <ErrorText>{formError}</ErrorText>

      <ConfirmModal
        visible={confirmDelete}
        title="Delete Transaction"
        message="This transaction will be removed. The balance will be recalculated."
        confirmText="Yes, Delete"
        danger
        onConfirm={remove}
        onClose={() => setConfirmDelete(false)}
      />
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    flex: { flex: 1 },
    footer: { gap: 10 },
    block: { gap: 8 },
    label: { fontSize: 15, fontWeight: '600', color: c.text, marginLeft: 4 },
    cats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    cat: {
      width: '23%',
      alignItems: 'center',
      gap: 4,
      paddingVertical: 8,
      borderRadius: 16,
      borderWidth: 2,
      borderColor: 'transparent',
    },
    catActive: { borderColor: c.primary, backgroundColor: c.pill },
    catText: { fontSize: 11, color: c.text, maxWidth: '90%' },
    error: { fontSize: 12, color: c.danger, marginLeft: 6 },
    row: { flexDirection: 'row', gap: 12 },
    timeCol: { width: 110 },
    quick: { flexDirection: 'row', gap: 8, marginTop: -6 },
    chip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14, backgroundColor: c.pill },
    chipText: { fontSize: 12, fontWeight: '600', color: c.text },
    note: { minHeight: 70, textAlignVertical: 'top' },
  });
