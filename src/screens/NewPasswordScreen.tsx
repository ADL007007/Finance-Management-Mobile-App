import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen } from '../components/Screen';
import { Button, ErrorText, Field } from '../components/ui';
import { useApp } from '../context/AppContext';

export function NewPasswordScreen() {
  const { resetPassword } = useApp();
  const { email = '', birthDate = '' } = useLocalSearchParams<{ email: string; birthDate: string }>();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError(null);
    if (password !== confirm) return setError('Passwords do not match');
    setLoading(true);
    const err = await resetPassword(email, birthDate, password);
    setLoading(false);
    if (err) setError(err);
    else router.replace('/password-changed');
  };

  return (
    <Screen title="New Password" bell={false}>
      <View style={styles.form}>
        <Field label="New Password" value={password} onChangeText={setPassword} password placeholder="••••••••" />
        <Field label="Confirm New Password" value={confirm} onChangeText={setConfirm} password placeholder="••••••••" />
        <ErrorText>{error}</ErrorText>
        <Button title="Change Password" onPress={submit} loading={loading} style={styles.wide} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16, paddingTop: 16 },
  wide: { marginHorizontal: 40 },
});
