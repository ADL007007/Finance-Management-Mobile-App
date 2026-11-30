import React, { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { Screen } from '../components/Screen';
import { Avatar } from '../components/Avatar';
import { Button, ErrorText, Field, SectionHeader } from '../components/ui';
import { useApp, useUser } from '../context/AppContext';
import { useStyles } from '../theme/useStyles';
import type { Palette } from '../theme/colors';
import { t } from '../i18n';

export function EditMyProfileScreen() {
  const s = useStyles(makeStyles);
  const { updateProfile, colors } = useApp();
  const user = useUser();
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const [email, setEmail] = useState(user.email);
  const [avatarUri, setAvatarUri] = useState(user.avatarUri);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
    });
    if (!result.canceled && result.assets[0]) setAvatarUri(result.assets[0].uri);
  };

  const save = async () => {
    setSaving(true);
    const err = await updateProfile({ name, phone, email, avatarUri });
    setSaving(false);
    if (err) setError(err);
    else router.back();
  };

  const toggle = (key: 'darkTheme' | 'pushEnabled') => (value: boolean) => {
    updateProfile({ [key]: value });
  };

  return (
    <Screen title="Edit My Profile" footer={<Button title="Update Profile" onPress={save} loading={saving} />}>
      <View style={s.top}>
        <View>
          <Avatar uri={avatarUri} name={name || user.name} />
          <Pressable style={s.camera} onPress={pickPhoto} accessibilityLabel="Change photo">
            <Ionicons name="camera-outline" size={16} color="#FFFFFF" />
          </Pressable>
        </View>
        {!!avatarUri && (
          <Pressable onPress={() => setAvatarUri('')}>
            <Text style={s.remove}>{t('Remove photo')}</Text>
          </Pressable>
        )}
      </View>

      <SectionHeader title="Account Settings" />
      <Field label="Full Name" value={name} onChangeText={setName} maxLength={40} />
      <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Field label="Email Address" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />

      <View style={s.switchRow}>
        <Text style={s.switchLabel}>{t('Push Notifications')}</Text>
        <Switch
          value={user.pushEnabled}
          onValueChange={toggle('pushEnabled')}
          trackColor={{ true: colors.primary, false: colors.pill }}
          thumbColor="#FFFFFF"
        />
      </View>
      <View style={s.switchRow}>
        <Text style={s.switchLabel}>{t('Turn Dark Theme')}</Text>
        <Switch
          value={user.darkTheme}
          onValueChange={toggle('darkTheme')}
          trackColor={{ true: colors.primary, false: colors.pill }}
          thumbColor="#FFFFFF"
        />
      </View>
      <ErrorText>{error}</ErrorText>
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    top: { alignItems: 'center', gap: 8 },
    camera: {
      position: 'absolute',
      right: 2,
      bottom: 4,
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: c.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    remove: { fontSize: 13, color: c.danger, fontWeight: '600' },
    switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    switchLabel: { fontSize: 15, fontWeight: '600', color: c.text },
  });
