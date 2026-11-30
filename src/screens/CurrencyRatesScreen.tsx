import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { Button, EmptyState, Field, Segmented } from '../components/ui';
import { useTheme, useUser } from '../context/AppContext';
import { fetchExchangeRates, type RateItem } from '../services/currencyApi';
import { parseAmount } from '../utils/format';
import { useStyles } from '../theme/useStyles';
import type { Palette } from '../theme/colors';

const BASE_CURRENCIES = ['KZT', 'USD', 'EUR', 'RUB'] as const;
const TARGET_QUOTES = ['KZT', 'USD', 'EUR', 'RUB', 'GBP', 'CNY', 'TRY', 'JPY'];

const format = (n: number) => {
  const digits = n >= 100 ? 2 : n >= 1 ? 3 : 5;
  const [i, f] = n.toFixed(digits).split('.');
  return `${i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')}.${f}`;
};

/** Курсы валют и конвертер */
export function CurrencyRatesScreen() {
  const s = useStyles(makeStyles);
  const c = useTheme();
  const user = useUser();
  // По умолчанию показываем курс доллара, а если валюта пользователя не тенге — её
  const [base, setBase] = useState<(typeof BASE_CURRENCIES)[number]>(
    user.currency === 'KZT' ? 'USD' : user.currency
  );
  const [amount, setAmount] = useState('1');
  const [rates, setRates] = useState<RateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (b: string, isActive: () => boolean = () => true) => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchExchangeRates(b, TARGET_QUOTES.filter((q) => q !== b));
      if (isActive()) setRates(list);
    } catch (e) {
      if (isActive()) setError(e instanceof Error ? e.message : 'Loading error');
    } finally {
      if (isActive()) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    load(base, () => active);
    return () => {
      active = false;
    };
  }, [base, load]);

  const value = parseAmount(amount || '0');
  const multiplier = Number.isNaN(value) ? 0 : value;

  return (
    <Screen
      title="Exchange Rates"
      right={
        <Pressable onPress={() => load(base)} style={s.refresh} accessibilityLabel="Refresh rates">
          <Ionicons name="refresh" size={18} color="#093030" />
        </Pressable>
      }
    >
      <Segmented options={BASE_CURRENCIES} value={base} onChange={setBase} />
      <Field
        label={`Amount in ${base}`}
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        placeholder="1"
        error={Number.isNaN(value) && amount ? 'Enter a number' : null}
      />

      {loading ? (
        <ActivityIndicator size="large" color={c.primary} style={s.loader} />
      ) : error ? (
        <EmptyState
          icon="cloud-offline-outline"
          title="Could not load rates"
          text={error}
          action={<Button title="Try again" onPress={() => load(base)} style={s.retry} />}
        />
      ) : (
        <View style={s.list}>
          {rates[0]?.date && <Text style={s.date}>Rates date: {rates[0].date.split('-').reverse().join('/')}</Text>}
          {rates.map((r) => (
            <View key={r.quote} style={s.card}>
              <View style={s.flex}>
                <Text style={s.pair}>
                  {base} → {r.quote}
                </Text>
                <Text style={s.sub}>
                  1 {base} = {format(r.rate)} {r.quote}
                </Text>
              </View>
              <Text style={s.value} numberOfLines={1} adjustsFontSizeToFit>
                {format(r.rate * multiplier)}
              </Text>
            </View>
          ))}
        </View>
      )}
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    flex: { flex: 1 },
    refresh: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: '#DFF7E2',
      alignItems: 'center',
      justifyContent: 'center',
    },
    loader: { marginTop: 40 },
    retry: { marginTop: 8, alignSelf: 'center' },
    list: { gap: 12 },
    date: { fontSize: 12, color: c.muted, textAlign: 'center' },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.pill,
      borderRadius: 18,
      paddingHorizontal: 16,
      paddingVertical: 14,
      gap: 10,
    },
    pair: { fontSize: 15, fontWeight: '700', color: c.text },
    sub: { fontSize: 12, color: c.muted, marginTop: 2 },
    value: { fontSize: 17, fontWeight: '800', color: c.text, maxWidth: '50%' },
  });
