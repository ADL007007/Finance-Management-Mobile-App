import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PIN_LENGTH } from '../services/security';
import { useStyles } from '../theme/useStyles';
import { useTheme } from '../context/AppContext';
import type { Palette } from '../theme/colors';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'] as const;

interface Props {
  value: string;
  onChange: (v: string) => void;
  /** Вызывается, когда введены все цифры */
  onComplete?: (v: string) => void;
  onBiometric?: () => void;
  disabled?: boolean;
}

/** Цифровая клавиатура для PIN-кода (своя, чтобы не открывалась системная) */
export function PinPad({ value, onChange, onComplete, onBiometric, disabled }: Props) {
  const s = useStyles(makeStyles);
  const c = useTheme();

  const press = (k: (typeof KEYS)[number]) => {
    if (disabled) return;
    if (k === 'bio') return onBiometric?.();
    if (k === 'del') return onChange(value.slice(0, -1));
    if (value.length >= PIN_LENGTH) return;
    const next = value + k;
    onChange(next);
    if (next.length === PIN_LENGTH) onComplete?.(next);
  };

  return (
    <View style={s.wrap}>
      <View style={s.dots} accessibilityLabel={`${value.length} of ${PIN_LENGTH} digits entered`}>
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <View key={i} style={[s.dot, i < value.length && s.dotFilled]} />
        ))}
      </View>
      <View style={s.grid}>
        {KEYS.map((k) => {
          if (k === 'bio' && !onBiometric) return <View key={k} style={s.key} />;
          return (
            <Pressable
              key={k}
              onPress={() => press(k)}
              style={({ pressed }) => [s.key, pressed && s.keyPressed]}
              accessibilityRole="button"
              accessibilityLabel={k === 'bio' ? 'Use fingerprint or Face ID' : k === 'del' ? 'Delete' : k}
            >
              {k === 'bio' ? (
                <Ionicons name="finger-print" size={28} color={c.text} />
              ) : k === 'del' ? (
                <Ionicons name="backspace-outline" size={26} color={c.text} />
              ) : (
                <Text style={s.keyText}>{k}</Text>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    wrap: { alignItems: 'center', gap: 28 },
    dots: { flexDirection: 'row', gap: 18 },
    dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: c.primary },
    dotFilled: { backgroundColor: c.primary },
    grid: { flexDirection: 'row', flexWrap: 'wrap', width: 270, justifyContent: 'space-between', rowGap: 14 },
    key: { width: 76, height: 64, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    keyPressed: { backgroundColor: c.pill },
    keyText: { fontSize: 26, fontWeight: '600', color: c.text },
  });
