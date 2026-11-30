import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useStyles } from '../theme/useStyles';
import { useTheme } from '../context/AppContext';
import type { Palette } from '../theme/colors';

/* ----------------------------- Кнопки ----------------------------- */

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({ title, onPress, variant = 'primary', loading, disabled, style }: ButtonProps) {
  const s = useStyles(makeStyles);
  const off = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      style={({ pressed }) => [
        s.button,
        variant === 'secondary' && s.buttonSecondary,
        variant === 'danger' && s.buttonDanger,
        (pressed || off) && s.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color="#093030" />
      ) : (
        <Text style={[s.buttonText, variant === 'danger' && s.buttonTextDanger]}>{title}</Text>
      )}
    </Pressable>
  );
}

/* ----------------------------- Поле ввода ----------------------------- */

interface FieldProps extends TextInputProps {
  label: string;
  error?: string | null;
  /** Поле пароля с кнопкой "показать" */
  password?: boolean;
  right?: React.ReactNode;
}

export function Field({ label, error, password, right, style, ...input }: FieldProps) {
  const s = useStyles(makeStyles);
  const c = useTheme();
  const [hidden, setHidden] = useState(true);
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <View style={[s.inputWrap, !!error && s.inputError]}>
        <TextInput
          placeholderTextColor={c.muted}
          style={[s.input, style]}
          secureTextEntry={password && hidden}
          autoCapitalize={password ? 'none' : input.autoCapitalize}
          accessibilityLabel={label}
          {...input}
        />
        {password && (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={8}
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
          >
            <Ionicons name={hidden ? 'eye-off-outline' : 'eye-outline'} size={20} color={c.text} />
          </Pressable>
        )}
        {right}
      </View>
      {!!error && <Text style={s.errorText}>{error}</Text>}
    </View>
  );
}

/* ----------------------------- Сегменты / табы ----------------------------- */

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  labels,
}: {
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  labels?: Partial<Record<T, string>>;
}) {
  const s = useStyles(makeStyles);
  return (
    <View style={s.segmented} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o === value;
        return (
          <Pressable
            key={o}
            onPress={() => onChange(o)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[s.segment, active && s.segmentActive]}
          >
            <Text style={[s.segmentText, active && s.segmentTextActive]}>{labels?.[o] ?? o}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ----------------------------- Прогресс ----------------------------- */

export function ProgressBar({
  value,
  leftLabel,
  rightLabel,
}: {
  value: number; // 0..1, может быть больше 1 при перерасходе
  leftLabel?: string;
  rightLabel?: string;
}) {
  const s = useStyles(makeStyles);
  const clamped = Math.max(0, Math.min(1, value));
  return (
    <View style={s.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}>
      <View style={[s.fill, { width: `${clamped * 100}%` }, value > 1 && s.fillOver]} />
      {leftLabel && <Text style={[s.trackText, s.trackLeft]}>{leftLabel}</Text>}
      {rightLabel && (
        <Text style={[s.trackText, s.trackRight]}>{rightLabel}</Text>
      )}
    </View>
  );
}

/* ----------------------------- Пустое состояние ----------------------------- */

export function EmptyState({
  icon = 'document-text-outline',
  title,
  text,
  action,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  text?: string;
  action?: React.ReactNode;
}) {
  const s = useStyles(makeStyles);
  const c = useTheme();
  return (
    <View style={s.empty}>
      <View style={s.emptyIcon}>
        <Ionicons name={icon} size={34} color={c.primary} />
      </View>
      <Text style={s.emptyTitle}>{title}</Text>
      {text && <Text style={s.emptyText}>{text}</Text>}
      {action}
    </View>
  );
}

/* ----------------------------- Модальное окно ----------------------------- */

export function Sheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const s = useStyles(makeStyles);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} accessibilityLabel="Close">
        {/* Pressable внутри останавливает закрытие при нажатии на саму карточку */}
        <Pressable style={s.modalCard} onPress={() => {}}>
          <Text style={s.modalTitle}>{title}</Text>
          {subtitle && <Text style={s.modalSubtitle}>{subtitle}</Text>}
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function ConfirmModal({
  visible,
  title,
  message,
  confirmText,
  danger,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmText: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet visible={visible} onClose={onClose} title={title} subtitle={message}>
      <View style={{ gap: 10, alignSelf: 'stretch' }}>
        <Button title={confirmText} variant={danger ? 'danger' : 'primary'} onPress={onConfirm} />
        <Button title="Cancel" variant="secondary" onPress={onClose} />
      </View>
    </Sheet>
  );
}

/* ----------------------------- Мелочи ----------------------------- */

export function SectionHeader({ title, right }: { title: string; right?: React.ReactNode }) {
  const s = useStyles(makeStyles);
  return (
    <View style={s.sectionHeader}>
      <Text style={s.sectionTitle}>{title}</Text>
      {right}
    </View>
  );
}

export function ErrorText({ children }: { children?: string | null }) {
  const s = useStyles(makeStyles);
  if (!children) return null;
  return (
    <Text style={s.formError} accessibilityRole="alert">
      {children}
    </Text>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    button: {
      height: 48,
      borderRadius: 24,
      backgroundColor: c.primary,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 24,
      alignSelf: 'stretch',
    },
    buttonSecondary: { backgroundColor: c.pill },
    buttonDanger: { backgroundColor: c.danger },
    pressed: { opacity: 0.7 },
    buttonText: { fontSize: 16, fontWeight: '700', color: '#093030' },
    buttonTextDanger: { color: '#FFFFFF' },

    field: { gap: 6 },
    label: { fontSize: 15, fontWeight: '600', color: c.text, marginLeft: 4 },
    inputWrap: {
      minHeight: 46,
      borderRadius: 23,
      backgroundColor: c.pill,
      paddingHorizontal: 18,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    inputError: { borderColor: c.danger },
    input: { flex: 1, fontSize: 15, color: c.text, paddingVertical: 10 },
    errorText: { fontSize: 12, color: c.danger, marginLeft: 6 },
    formError: { fontSize: 14, color: c.danger, textAlign: 'center', fontWeight: '600' },

    segmented: {
      flexDirection: 'row',
      backgroundColor: c.pill,
      borderRadius: 22,
      padding: 4,
    },
    segment: { flex: 1, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
    segmentActive: { backgroundColor: c.primary },
    segmentText: { fontSize: 14, fontWeight: '600', color: c.text },
    segmentTextActive: { color: '#093030', fontWeight: '700' },

    track: {
      height: 26,
      borderRadius: 13,
      backgroundColor: '#052224',
      overflow: 'hidden',
      justifyContent: 'center',
    },
    fill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#F1FFF3', borderRadius: 13 },
    fillOver: { backgroundColor: '#FFB4B4' },
    trackText: { position: 'absolute', fontSize: 12, fontWeight: '700' },
    trackLeft: { left: 12, color: '#093030' },
    // Своя тёмная подложка, чтобы подпись читалась, даже когда шкала почти заполнена
    trackRight: {
      right: 3,
      color: '#F1FFF3',
      backgroundColor: '#052224',
      borderRadius: 10,
      paddingHorizontal: 8,
      paddingVertical: 2,
      overflow: 'hidden',
    },

    empty: { alignItems: 'center', paddingVertical: 32, gap: 8 },
    emptyIcon: {
      width: 72,
      height: 72,
      borderRadius: 24,
      backgroundColor: c.pill,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 6,
    },
    emptyTitle: { fontSize: 17, fontWeight: '700', color: c.text, textAlign: 'center' },
    emptyText: { fontSize: 14, color: c.muted, textAlign: 'center', marginBottom: 8, maxWidth: 280 },

    backdrop: { flex: 1, backgroundColor: c.overlay, justifyContent: 'center', paddingHorizontal: 28 },
    modalCard: {
      backgroundColor: c.sheet,
      borderRadius: 28,
      padding: 24,
      gap: 14,
      alignItems: 'stretch',
    },
    modalTitle: { fontSize: 19, fontWeight: '700', color: c.text, textAlign: 'center' },
    modalSubtitle: { fontSize: 14, color: c.muted, textAlign: 'center' },

    sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    sectionTitle: { fontSize: 17, fontWeight: '700', color: c.text },
  });
