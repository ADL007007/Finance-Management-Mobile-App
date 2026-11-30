import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '../components/Screen';
import { Button, ErrorText, Field } from '../components/ui';
import { useApp } from '../context/AppContext';
import { parseUserDate } from '../utils/format';
import { lockSecondsLeft } from '../services/security';
import { useStyles } from '../theme/useStyles';
import type { Palette } from '../theme/colors';

/**
 * Восстановление пароля. Сервера и почты нет, поэтому личность подтверждаем
 * датой рождения, указанной при регистрации. После 5 ошибок — пауза 30 секунд.
 */
export function ForgotPasswordScreen() {
  const s = useStyles(makeStyles);
  const { verifyBirthDate } = useApp();
  const [email, setEmail] = useState('');
  const [birth, setBirth] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const next = async () => {
    setError(null);
    const birthDate = parseUserDate(birth);
    if (!email.trim() || !birthDate) return setError('Enter email and date of birth (DD/MM/YYYY)');
    setLoading(true);
    const ok = await verifyBirthDate(email, birthDate);
    setLoading(false);
    if (!ok) {
      const wait = await lockSecondsLeft(`reset_${email.trim().toLowerCase()}`);
      return setError(wait > 0 ? `Too many attempts. Try again in ${wait} s.` : 'Email or date of birth is wrong');
    }
    router.push({ pathname: '/new-password', params: { email: email.trim(), birthDate } });
  };

  return (
    <Screen title="Forgot Password" bell={false}>
      <View style={s.form}>
        <Text style={s.title}>Reset Password?</Text>
        <Text style={s.text}>
          Enter the email and date of birth you used when creating the account.
        </Text>
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          placeholder="example@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <Field label="Date Of Birth" value={birth} onChangeText={setBirth} placeholder="DD/MM/YYYY" maxLength={10} />
        <ErrorText>{error}</ErrorText>
        <Button title="Next Step" onPress={next} loading={loading} style={s.wide} />
        <Button title="Back to Log In" variant="secondary" onPress={() => router.replace('/login')} style={s.wide} />
      </View>
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    form: { gap: 16, paddingTop: 12 },
    title: { fontSize: 18, fontWeight: '700', color: c.text },
    text: { fontSize: 14, color: c.muted },
    wide: { marginHorizontal: 40 },
  });
