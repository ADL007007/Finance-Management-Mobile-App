import React from 'react';
import { StyleSheet, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { useStyles } from '../theme/useStyles';
import type { Palette } from '../theme/colors';
import { useTheme } from '../context/AppContext';

export type BottomNavTab = 'home' | 'analysis' | 'transactions' | 'categories' | 'profile';

const NAV_ITEMS: {
  key: BottomNavTab;
  icon: keyof typeof Ionicons.glyphMap;
  route: Href;
  label: string;
}[] = [
  { key: 'home', icon: 'home-outline', route: '/home', label: 'Home' },
  { key: 'analysis', icon: 'stats-chart-outline', route: '/analysis', label: 'Analysis' },
  { key: 'transactions', icon: 'swap-horizontal-outline', route: '/transactions', label: 'Transactions' },
  { key: 'categories', icon: 'layers-outline', route: '/categories', label: 'Categories' },
  { key: 'profile', icon: 'person-outline', route: '/profile', label: 'Profile' },
];

/** Одна нижняя навигация для всех экранов — раньше она была скопирована в 22 файла */
export function BottomNavigation({ activeTab }: { activeTab: BottomNavTab | null }) {
  const s = useStyles(makeStyles);
  const c = useTheme();

  return (
    <SafeAreaView edges={['bottom']} style={s.wrapper}>
      <View style={s.bar}>
        {NAV_ITEMS.map((item) => {
          const active = item.key === activeTab;
          return (
            <Pressable
              key={item.key}
              accessibilityRole="tab"
              accessibilityLabel={item.label}
              accessibilityState={{ selected: active }}
              onPress={() => !active && router.replace(item.route)}
              style={[s.item, active && s.active]}
              hitSlop={6}
            >
              <Ionicons name={item.icon} size={22} color={active ? '#093030' : c.text} />
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    wrapper: { backgroundColor: c.pill },
    bar: {
      height: 64,
      backgroundColor: c.pill,
      paddingHorizontal: 22,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    item: { width: 46, height: 46, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
    active: { backgroundColor: c.primary },
  });

export default BottomNavigation;
