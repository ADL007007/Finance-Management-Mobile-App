import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '../components/Screen';
import { PinPad } from '../components/PinPad';
import { ErrorText } from '../components/ui';
import { useApp, useUser } from '../context/AppContext';
import {
  authenticateWithBiometrics,
  checkPin,
  lockSecondsLeft,
  registerFailedAttempt,
  resetAttempts,
} from '../services/security';
import { useStyles } from '../theme/useStyles';
import type { Palette } from '../theme/colors';
import { t } from '../i18n';

export function SecurityPinScreen() {
  const s = useStyles(makeStyles);
  const { unlock, logout } = useApp();
  const user = useUser();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const scope = `pin_${user.id}`;

  const done = useCallback(async () => {
    await resetAttempts(scope);
    unlock();
  }, [scope, unlock]);

  const tryBiometric = useCallback(async () => {
    if (await authenticateWithBiometrics()) await done();
  }, [done]);

  useEffect(() => {
    if (user.biometricEnabled) tryBiometric();
  }, [user.biometricEnabled, tryBiometric]);

  const submit = async (value: string) => {
    setBusy(true);
    const wait = await lockSecondsLeft(scope);
    if (wait > 0) {
      setError(t('Too many attempts. Try again in {n} s.', { n: wait }));
    } else if (await checkPin(user.id, value)) {
      await done();
      return;
    } else {
      const left = await registerFailedAttempt(scope);
      setError(left > 0 ? t('Wrong PIN. Attempts left: {n}', { n: left }) : t('Too many attempts. Locked for 30 seconds.'));
    }
    setPin('');
    setBusy(false);
  };

  const usePassword = async () => {
    await logout();
  };

  return (
    <Screen title="Security Pin" back={false} bell={false} scroll={false} contentStyle={s.content}>
      <Text style={s.title}>{t('Enter Security Pin')}</Text>
      <Text style={s.subtitle}>{t('Hi, {name}', { name: user.name.split(' ')[0] })}</Text>
      <PinPad
        value={pin}
        onChange={(v) => {
          setPin(v);
          setError(null);
        }}
        onComplete={submit}
        onBiometric={user.biometricEnabled ? tryBiometric : undefined}
        disabled={busy}
      />
      <ErrorText>{error}</ErrorText>
      <View style={s.flex} />
      <Pressable onPress={usePassword}>
        <Text style={s.link}>{t('Forgot PIN? Log in with password')}</Text>
      </Pressable>
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    content: { alignItems: 'center', gap: 14 },
    flex: { flex: 1 },
    title: { fontSize: 18, fontWeight: '700', color: c.text },
    subtitle: { fontSize: 14, color: c.muted, marginBottom: 8 },
    link: { fontSize: 14, fontWeight: '600', color: c.blue },
  });
