import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, ErrorText, Field, Segmented, Sheet } from './ui';
import { CATEGORY_ICONS, CategoryIcon } from './Icon';
import { CATEGORY_COLORS, type Palette } from '../theme/colors';
import { useStyles } from '../theme/useStyles';
import type { TxType } from '../db/types';

export interface NewCategoryData {
  name: string;
  type: TxType;
  icon: string;
  color: string;
}

interface Props {
  visible: boolean;
  title?: string;
  /** Фиксированный тип (например, для целей накопления выбор типа не нужен) */
  fixedType?: TxType;
  initialType?: TxType;
  initialIcon?: string;
  extra?: React.ReactNode;
  onClose: () => void;
  /** Возвращает текст ошибки или null при успехе */
  onSave: (data: NewCategoryData) => Promise<string | null>;
}

export function NewCategoryModal({ visible, title = 'New Category', fixedType, initialType = 'expense', initialIcon = CATEGORY_ICONS[0], extra, onClose, onSave }: Props) {
  const s = useStyles(makeStyles);
  const [name, setName] = useState('');
  const [type, setType] = useState<TxType>(fixedType ?? initialType);
  const [icon, setIcon] = useState<string>(initialIcon);
  const [color, setColor] = useState(CATEGORY_COLORS[0]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setName('');
      setType(fixedType ?? initialType);
      setIcon(initialIcon);
      setColor(CATEGORY_COLORS[0]);
      setError(null);
    }
  }, [visible, fixedType, initialType, initialIcon]);

  const save = async () => {
    if (name.trim().length < 2) return setError('Name is too short');
    setSaving(true);
    const err = await onSave({ name: name.trim(), type, icon, color });
    setSaving(false);
    if (err) setError(err);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <View style={s.preview}>
        <CategoryIcon name={icon} color={color} size={56} rounded={20} />
      </View>
      <Field label="Name" value={name} onChangeText={setName} placeholder="Write..." maxLength={30} />
      {extra}
      {!fixedType && (
        <Segmented
          options={['expense', 'income'] as const}
          labels={{ expense: 'Expense', income: 'Income' }}
          value={type}
          onChange={setType}
        />
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
        {CATEGORY_ICONS.map((i) => (
          <Pressable
            key={i}
            onPress={() => setIcon(i)}
            style={[s.iconBtn, i === icon && s.selected]}
            accessibilityLabel={i}
          >
            <Ionicons name={i} size={20} color={s.iconColor.color} />
          </Pressable>
        ))}
      </ScrollView>
      <View style={s.colors}>
        {CATEGORY_COLORS.map((c) => (
          <Pressable
            key={c}
            onPress={() => setColor(c)}
            style={[s.colorDot, { backgroundColor: c }, c === color && s.colorSelected]}
            accessibilityLabel={`Color ${c}`}
          />
        ))}
      </View>
      <ErrorText>{error}</ErrorText>
      <Button title="Save" onPress={save} loading={saving} />
      <Button title="Cancel" variant="secondary" onPress={onClose} />
    </Sheet>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    preview: { alignItems: 'center' },
    row: { gap: 8, paddingVertical: 2 },
    iconBtn: {
      width: 40,
      height: 40,
      borderRadius: 14,
      backgroundColor: c.pill,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: 'transparent',
    },
    selected: { borderColor: c.primary },
    iconColor: { color: c.text },
    colors: { flexDirection: 'row', justifyContent: 'space-between' },
    colorDot: { width: 28, height: 28, borderRadius: 14, borderWidth: 3, borderColor: 'transparent' },
    colorSelected: { borderColor: c.text },
  });
