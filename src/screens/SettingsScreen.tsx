import React, { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Button, ErrorText, Field, SectionHeader, Sheet } from '../components/ui';
import { useApp, useUser } from '../context/AppContext';
import { CURRENCIES, currencySymbol, formatMoney, parseAmount } from '../utils/format';
import { useStyles } from '../theme/useStyles';
import type { Palette } from '../theme/colors';
import { LANGUAGES, t } from '../i18n';

type Dialog = 'password' | 'delete' | null;

export function SettingsScreen() {
  const s = useStyles(makeStyles);
  const { updateProfile, changePassword, deleteAccount, colors, language, setLanguage } = useApp();
  const user = useUser();
  const [budget, setBudget] = useState(user.monthlyBudget > 0 ? String(user.monthlyBudget) : '');
  const [budgetMsg, setBudgetMsg] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const open = (d: Dialog) => {
    setDialog(d);
    setCurrent('');
    setNext('');
    setConfirm('');
    setError(null);
  };

  const saveBudget = async () => {
    const value = budget.trim() === '' ? 0 : parseAmount(budget);
    if (Number.isNaN(value)) return setBudgetMsg(t('Enter a number'));
    const err = await updateProfile({ monthlyBudget: value });
    setBudgetMsg(
      err ?? (value > 0 ? t('Budget set: {sum} per month', { sum: formatMoney(value, user.currency) }) : t('Budget removed'))
    );
  };

  const submitPassword = async () => {
    if (next !== confirm) return setError('Passwords do not match');
    setBusy(true);
    const err = await changePassword(current, next);
    setBusy(false);
    if (err) return setError(err);
    setDialog(null);
    setInfo(t('Password changed successfully'));
  };

  const submitDelete = async () => {
    setBusy(true);
    const err = await deleteAccount(current);
    setBusy(false);
    if (err) setError(err);
  };

  return (
    <Screen title="Settings">
      <SectionHeader title="Language" />
      <View style={s.currencies}>
        {LANGUAGES.map((l) => {
          const active = l.code === language;
          return (
            <Pressable
              key={l.code}
              style={[s.currency, s.language, active && s.currencyActive]}
              onPress={() => setLanguage(l.code)}
              accessibilityState={{ selected: active }}
            >
              <Text style={s.currencySymbol}>{l.code.toUpperCase()}</Text>
              <Text style={s.currencyCode}>{l.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <SectionHeader title="Currency" />
      <View style={s.currencies}>
        {CURRENCIES.map((c) => {
          const active = c.code === user.currency;
          return (
            <Pressable
              key={c.code}
              style={[s.currency, active && s.currencyActive]}
              onPress={() => updateProfile({ currency: c.code })}
              accessibilityState={{ selected: active }}
            >
              <Text style={s.currencySymbol}>{c.symbol}</Text>
              <Text style={s.currencyCode}>{c.code}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={s.hint}>{t('Only the sign changes, amounts are not converted.')}</Text>

      <SectionHeader title="Monthly Budget" />
      <Field
        label={t('Limit for expenses, {currency}', { currency: currencySymbol(user.currency) })}
        value={budget}
        onChangeText={(v) => {
          setBudget(v);
          setBudgetMsg(null);
        }}
        keyboardType="decimal-pad"
        placeholder="For example 300 000"
      />
      {budgetMsg && <Text style={s.info}>{budgetMsg}</Text>}
      <Button title="Save Budget" variant="secondary" onPress={saveBudget} />

      <SectionHeader title="General" />
      <View style={s.row}>
        <Ionicons name="notifications-outline" size={22} color={colors.text} />
        <Text style={[s.label, s.flex]}>{t('Notifications')}</Text>
        <Switch
          value={user.pushEnabled}
          onValueChange={(v) => {
            updateProfile({ pushEnabled: v });
          }}
          trackColor={{ true: colors.primary, false: colors.pill }}
          thumbColor="#FFFFFF"
        />
      </View>
      <View style={s.row}>
        <Ionicons name="moon-outline" size={22} color={colors.text} />
        <Text style={[s.label, s.flex]}>{t('Dark Theme')}</Text>
        <Switch
          value={user.darkTheme}
          onValueChange={(v) => {
            updateProfile({ darkTheme: v });
          }}
          trackColor={{ true: colors.primary, false: colors.pill }}
          thumbColor="#FFFFFF"
        />
      </View>
      <Pressable style={s.row} onPress={() => open('password')}>
        <Ionicons name="key-outline" size={22} color={colors.text} />
        <Text style={[s.label, s.flex]}>{t('Password Settings')}</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      </Pressable>
      <Pressable style={s.row} onPress={() => open('delete')}>
        <Ionicons name="trash-outline" size={22} color={colors.danger} />
        <Text style={[s.label, s.flex, { color: colors.danger }]}>{t('Delete Account')}</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      </Pressable>
      {info && <Text style={s.info}>{info}</Text>}

      <Sheet visible={dialog === 'password'} onClose={() => setDialog(null)} title="Password Settings">
        <Field label="Current Password" value={current} onChangeText={setCurrent} password />
        <Field label="New Password" value={next} onChangeText={setNext} password />
        <Field label="Confirm New Password" value={confirm} onChangeText={setConfirm} password />
        <ErrorText>{error}</ErrorText>
        <Button title="Change Password" onPress={submitPassword} loading={busy} />
        <Button title="Cancel" variant="secondary" onPress={() => setDialog(null)} />
      </Sheet>

      <Sheet
        visible={dialog === 'delete'}
        onClose={() => setDialog(null)}
        title="Delete Account"
        subtitle="All your transactions, categories and goals will be deleted forever. Enter your password to confirm."
      >
        <Field label="Password" value={current} onChangeText={setCurrent} password />
        <ErrorText>{error}</ErrorText>
        <Button title="Yes, Delete Account" variant="danger" onPress={submitDelete} loading={busy} />
        <Button title="Cancel" variant="secondary" onPress={() => setDialog(null)} />
      </Sheet>
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    flex: { flex: 1 },
    currencies: { flexDirection: 'row', gap: 10 },
    currency: {
      flex: 1,
      height: 64,
      borderRadius: 18,
      backgroundColor: c.pill,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: 'transparent',
    },
    currencyActive: { borderColor: c.primary },
    language: { height: 56 },
    currencySymbol: { fontSize: 20, fontWeight: '800', color: c.text },
    currencyCode: { fontSize: 12, color: c.muted },
    hint: { fontSize: 12, color: c.muted, marginTop: -8 },
    info: { fontSize: 13, color: c.blue, fontWeight: '600', textAlign: 'center' },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: c.divider,
    },
    label: { fontSize: 15, fontWeight: '600', color: c.text },
  });
