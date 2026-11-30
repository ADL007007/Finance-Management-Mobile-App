import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '../components/Screen';
import { Button, ErrorText, Field } from '../components/ui';
import { useApp } from '../context/AppContext';
import { parseUserDate, toDateKey } from '../utils/format';
import { useStyles } from '../theme/useStyles';
import type { Palette } from '../theme/colors';
import { t } from '../i18n';

export function SignupScreen() {
  const s = useStyles(makeStyles);
  const { register } = useApp();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    birth: '',
    password: '',
    confirm: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const set = (key: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [key]: v }));

  const submit = async () => {
    setError(null);
    const birthDate = parseUserDate(form.birth);
    if (!birthDate) return setError('Date of birth must be DD/MM/YYYY');
    if (birthDate > toDateKey(new Date())) return setError('Date of birth is in the future');
    if (form.password !== form.confirm) return setError('Passwords do not match');
    setLoading(true);
    const err = await register({
      name: form.name,
      email: form.email,
      phone: form.phone,
      birthDate,
      password: form.password,
    });
    setLoading(false);
    if (err) setError(err);
  };

  return (
    <Screen title="Create Account" bell={false}>
      <View style={s.form}>
        <Field label="Full Name" value={form.name} onChangeText={set('name')} placeholder="Aidar Nurlanov" autoComplete="name" />
        <Field
          label="Email"
          value={form.email}
          onChangeText={set('email')}
          placeholder="example@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
        />
        <Field
          label="Mobile Number"
          value={form.phone}
          onChangeText={set('phone')}
          placeholder="+7 777 123 45 67"
          keyboardType="phone-pad"
          autoComplete="tel"
        />
        <Field
          label="Date Of Birth"
          value={form.birth}
          onChangeText={set('birth')}
          placeholder="DD/MM/YYYY"
          keyboardType="numbers-and-punctuation"
          maxLength={10}
        />
        <Field
          label="Password"
          value={form.password}
          onChangeText={set('password')}
          placeholder="At least 8 characters, letters and numbers"
          password
          autoComplete="new-password"
        />
        <Field label="Confirm Password" value={form.confirm} onChangeText={set('confirm')} placeholder="••••••••" password />
        <Text style={s.note}>
          {t('Date of birth is used to restore your password. All data is stored only on this device.')}
        </Text>
        <ErrorText>{error}</ErrorText>
        <Button title="Sign Up" onPress={submit} loading={loading} style={s.wide} />
        <View style={s.footer}>
          <Text style={s.footerText}>{t('Already have an account?')} </Text>
          <Pressable onPress={() => router.replace('/login')}>
            <Text style={s.footerLink}>{t('Log In')}</Text>
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    form: { gap: 14 },
    wide: { marginHorizontal: 40 },
    note: { fontSize: 12, color: c.muted, textAlign: 'center' },
    footer: { flexDirection: 'row', justifyContent: 'center' },
    footerText: { fontSize: 13, color: c.text },
    footerLink: { fontSize: 13, color: c.blue, fontWeight: '700' },
  });
