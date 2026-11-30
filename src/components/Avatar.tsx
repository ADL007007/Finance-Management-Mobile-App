import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

/** Фото профиля, а если его нет — инициалы на зелёном фоне */
export function Avatar({ uri, name, size = 110 }: { uri: string; name: string; size?: number }) {
  const initials =
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]!.toUpperCase())
      .join('') || '?';
  const style = { width: size, height: size, borderRadius: size / 2 };
  return uri ? (
    <Image source={{ uri }} style={[styles.base, style]} accessibilityLabel="Profile photo" />
  ) : (
    <View style={[styles.base, styles.placeholder, style]}>
      <Text style={[styles.initials, { fontSize: size * 0.36 }]}>{initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { borderWidth: 4, borderColor: '#F1FFF3' },
  placeholder: { backgroundColor: '#00D09E', alignItems: 'center', justifyContent: 'center' },
  initials: { fontWeight: '800', color: '#093030' },
});
