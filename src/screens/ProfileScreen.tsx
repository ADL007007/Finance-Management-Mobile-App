import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { Screen } from '../components/Screen';
import { Avatar } from '../components/Avatar';
import { ConfirmModal } from '../components/ui';
import { useApp, useUser } from '../context/AppContext';
import { useStyles } from '../theme/useStyles';
import type { Palette } from '../theme/colors';
import { t } from '../i18n';

const MENU: { label: string; icon: keyof typeof Ionicons.glyphMap; route?: Href }[] = [
  { label: 'Edit Profile', icon: 'person-outline', route: '/edit-profile' },
  { label: 'Security', icon: 'shield-checkmark-outline', route: '/security' },
  { label: 'Settings', icon: 'settings-outline', route: '/settings' },
  { label: 'Savings Goals', icon: 'flag-outline', route: '/savings' },
  { label: 'Exchange Rates', icon: 'swap-vertical-outline', route: '/currency' },
  { label: 'Help', icon: 'help-circle-outline', route: '/help' },
  { label: 'Logout', icon: 'log-out-outline' },
];

export function ProfileScreen() {
  const s = useStyles(makeStyles);
  const { logout } = useApp();
  const user = useUser();
  const [confirm, setConfirm] = useState(false);

  return (
    <Screen title="Profile" back={false} tab="profile" contentStyle={s.content}>
      <View style={s.top}>
        <View style={s.avatarWrap}>
          <Avatar uri={user.avatarUri} name={user.name} />
        </View>
        <Text style={s.name}>{user.name}</Text>
        <Text style={s.email}>{user.email}</Text>
      </View>

      <View style={s.menu}>
        {MENU.map((item) => (
          <Pressable
            key={item.label}
            style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]}
            onPress={() => (item.route ? router.push(item.route) : setConfirm(true))}
          >
            <View style={[s.icon, !item.route && s.iconLogout]}>
              <Ionicons name={item.icon} size={22} color="#FFFFFF" />
            </View>
            <Text style={s.label}>{t(item.label)}</Text>
            {item.route && <Ionicons name="chevron-forward" size={18} color={s.chevron.color} />}
          </Pressable>
        ))}
      </View>

      <ConfirmModal
        visible={confirm}
        title="End Session"
        message="Are you sure you want to log out?"
        confirmText="Yes, End Session"
        onConfirm={async () => {
          setConfirm(false);
          await logout();
        }}
        onClose={() => setConfirm(false)}
      />
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    content: { paddingTop: 20 },
    top: { alignItems: 'center', gap: 2 },
    avatarWrap: { marginBottom: 8 },
    name: { fontSize: 20, fontWeight: '700', color: c.text },
    email: { fontSize: 13, color: c.muted },
    menu: { gap: 16, marginTop: 8 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 16 },
    icon: {
      width: 50,
      height: 50,
      borderRadius: 18,
      backgroundColor: c.blueIcon,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconLogout: { backgroundColor: c.primary },
    label: { flex: 1, fontSize: 16, fontWeight: '600', color: c.text },
    chevron: { color: c.muted },
  });
