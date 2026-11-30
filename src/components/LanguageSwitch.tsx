import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../context/AppContext';
import { LANGUAGES } from '../i18n';

export function LanguageSwitch() {
  const { language, setLanguage } = useApp();
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {LANGUAGES.map((l) => {
        const active = l.code === language;
        return (
          <Pressable
            key={l.code}
            onPress={() => setLanguage(l.code)}
            style={[styles.item, active && styles.active]}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            accessibilityLabel={l.label}
          >
            <Text style={[styles.text, active && styles.textActive]}>{l.code.toUpperCase()}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', backgroundColor: '#DFF7E2', borderRadius: 16, padding: 3 },
  item: { paddingHorizontal: 12, height: 28, borderRadius: 14, justifyContent: 'center' },
  active: { backgroundColor: '#00D09E' },
  text: { fontSize: 13, fontWeight: '700', color: '#4B6B63' },
  textActive: { color: '#093030' },
});
