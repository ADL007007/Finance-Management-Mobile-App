import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { PinPad } from '../components/PinPad';
import { Button, ErrorText, Sheet } from '../components/ui';
import { useApp, useUser } from '../context/AppContext';
import {
  authenticateWithBiometrics,
  biometricAvailable,
  checkPin,
  hasPin,
  removePin,
  setPin,
} from '../services/security';
import { useStyles } from '../theme/useStyles';
import type { Palette } from '../theme/colors';

type Step = 'current' | 'new' | 'confirm';

/** PIN-код, биометрия и условия использования */
export function SecurityScreen() {
  const s = useStyles(makeStyles);
  const { updateProfile, colors } = useApp();
  const user = useUser();
  const [pinSet, setPinSet] = useState(false);
  const [bioAvailable, setBioAvailable] = useState(false);
  const [flow, setFlow] = useState<{ mode: 'change' | 'remove'; step: Step } | null>(null);
  const [value, setValue] = useState('');
  const [newPin, setNewPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [terms, setTerms] = useState(false);

  const refresh = useCallback(async () => {
    setPinSet(await hasPin(user.id));
    setBioAvailable(await biometricAvailable());
  }, [user.id]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const startChange = () => {
    setFlow({ mode: 'change', step: pinSet ? 'current' : 'new' });
    setValue('');
    setError(null);
    setInfo(null);
  };

  const onComplete = async (v: string) => {
    if (!flow) return;
    setValue('');
    if (flow.step === 'current') {
      if (!(await checkPin(user.id, v))) return setError('Wrong PIN');
      setError(null);
      if (flow.mode === 'remove') {
        await removePin(user.id);
        await updateProfile({ biometricEnabled: false });
        setFlow(null);
        setInfo('PIN removed. The app will open without a PIN.');
        return refresh();
      }
      return setFlow({ mode: 'change', step: 'new' });
    }
    if (flow.step === 'new') {
      if (/^(\d)\1+$/.test(v) || '0123456789'.includes(v)) return setError('PIN is too simple, try another');
      setNewPin(v);
      setError(null);
      return setFlow({ mode: 'change', step: 'confirm' });
    }
    if (v !== newPin) {
      setFlow({ mode: 'change', step: 'new' });
      return setError('PINs do not match, try again');
    }
    await setPin(user.id, v);
    setFlow(null);
    setInfo('PIN saved. It will be asked every time you open the app.');
    refresh();
  };

  const toggleBiometric = async (on: boolean) => {
    if (on) {
      if (!pinSet) return setInfo('Set a PIN first, it is used if fingerprint fails.');
      // Подтверждаем, что палец/лицо принадлежит владельцу
      if (!(await authenticateWithBiometrics('Confirm to enable'))) return;
    }
    await updateProfile({ biometricEnabled: on });
  };

  const stepTitle =
    flow?.step === 'current' ? 'Enter current PIN' : flow?.step === 'new' ? 'Enter new PIN' : 'Confirm new PIN';

  return (
    <Screen title="Security">
      <Text style={s.section}>Security</Text>
      <Row icon="keypad-outline" label={pinSet ? 'Change PIN' : 'Set PIN'} onPress={startChange} />
      {pinSet && (
        <Row
          icon="lock-open-outline"
          label="Remove PIN"
          onPress={() => {
            setFlow({ mode: 'remove', step: 'current' });
            setValue('');
            setError(null);
          }}
        />
      )}
      <View style={s.row}>
        <Ionicons name="finger-print" size={22} color={colors.text} />
        <View style={s.flex}>
          <Text style={s.label}>Fingerprint / Face ID</Text>
          {!bioAvailable && <Text style={s.hint}>Not available on this device</Text>}
        </View>
        <Switch
          value={user.biometricEnabled}
          onValueChange={toggleBiometric}
          disabled={!bioAvailable}
          trackColor={{ true: colors.primary, false: colors.pill }}
          thumbColor="#FFFFFF"
        />
      </View>
      <Row icon="document-text-outline" label="Terms And Conditions" onPress={() => setTerms(true)} />
      {info && <Text style={s.info}>{info}</Text>}

      <View style={s.tips}>
        <Text style={s.tipsTitle}>How your data is protected</Text>
        <Text style={s.tip}>• Password and PIN are stored only as salted SHA-256 hashes.</Text>
        <Text style={s.tip}>• Session and PIN are kept in the secure storage of the phone (Keychain / Keystore).</Text>
        <Text style={s.tip}>• After 5 wrong attempts login is locked for 30 seconds.</Text>
        <Text style={s.tip}>• All data stays on this device, nothing is sent to a server.</Text>
      </View>

      <Sheet visible={!!flow} onClose={() => setFlow(null)} title={stepTitle}>
        <PinPad value={value} onChange={(v) => { setValue(v); setError(null); }} onComplete={onComplete} />
        <ErrorText>{error}</ErrorText>
        <Button title="Cancel" variant="secondary" onPress={() => setFlow(null)} />
      </Sheet>

      <Sheet visible={terms} onClose={() => setTerms(false)} title="Terms And Conditions">
        <Text style={s.terms}>
          FinWise is a personal finance diary. All data is stored locally on your device. The app does not give
          financial advice and is not connected to your bank. Exchange rates are taken from public sources and may
          differ from bank rates. You are responsible for keeping your password and PIN secret.
        </Text>
        <Button title="Accept" onPress={() => setTerms(false)} />
      </Sheet>
    </Screen>
  );
}

function Row({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  const s = useStyles(makeStyles);
  const { colors } = useApp();
  return (
    <Pressable style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]} onPress={onPress}>
      <Ionicons name={icon} size={22} color={colors.text} />
      <Text style={[s.label, s.flex]}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    flex: { flex: 1 },
    section: { fontSize: 17, fontWeight: '700', color: c.text },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: c.divider,
    },
    label: { fontSize: 15, fontWeight: '600', color: c.text },
    hint: { fontSize: 11, color: c.muted },
    info: { fontSize: 13, color: c.blue, textAlign: 'center', fontWeight: '600' },
    tips: { backgroundColor: c.pill, borderRadius: 20, padding: 16, gap: 6 },
    tipsTitle: { fontSize: 15, fontWeight: '700', color: c.text, marginBottom: 2 },
    tip: { fontSize: 13, color: c.text },
    terms: { fontSize: 13, color: c.text, lineHeight: 19 },
  });
