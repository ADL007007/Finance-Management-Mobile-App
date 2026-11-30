import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '../components/Screen';
import { Button, ErrorText, Field } from '../components/ui';
import { useApp } from '../context/AppContext';
import { useStyles } from '../theme/useStyles';
import type { Palette } from '../theme/colors';

export function LoginScreen() {
  const s = useStyles(makeStyles);
  const { login } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setLoading(true);
    setError(null);
    const err = await login(email, password);
    setLoading(false);
    // При успехе Stack.Protected сам уберёт экран входа, а index откроет главную
    if (err) setError(err);
  };

  return (
    <Screen title="Welcome" bell={false}>
      <View style={s.form}>
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          placeholder="example@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          placeholder="••••••••"
          password
          autoComplete="current-password"
          textContentType="password"
          onSubmitEditing={submit}
          returnKeyType="go"
        />
        <ErrorText>{error}</ErrorText>
        <Button title="Log In" onPress={submit} loading={loading} style={s.wide} />
        <Pressable onPress={() => router.push('/forgot-password')}>
          <Text style={s.link}>Forgot Password?</Text>
        </Pressable>
        <Button title="Sign Up" variant="secondary" onPress={() => router.replace('/signup')} style={s.wide} />
        <View style={s.footer}>
          <Text style={s.footerText}>Don't have an account? </Text>
          <Pressable onPress={() => router.replace('/signup')}>
            <Text style={s.footerLink}>Sign Up</Text>
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    form: { gap: 16, paddingTop: 16 },
    wide: { marginHorizontal: 40 },
    link: { textAlign: 'center', fontSize: 14, fontWeight: '600', color: c.text },
    footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 8 },
    footerText: { fontSize: 13, color: c.text },
    footerLink: { fontSize: 13, color: c.blue, fontWeight: '700' },
  });
