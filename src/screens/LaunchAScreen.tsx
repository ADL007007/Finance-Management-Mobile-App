import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { isOnboardingSeen } from '../services/onboarding';

// Заставку показываем подольше только при первом открытии приложения
let splashShown = false;

/** Стартовый экран: решает, куда отправить пользователя */
export function LaunchAScreen() {
  const { user, locked } = useApp();

  useEffect(() => {
    let cancelled = false;
    const delay = splashShown ? 0 : 1200;
    splashShown = true;

    const timer = setTimeout(async () => {
      if (cancelled) return;
      if (user) {
        router.replace(locked ? '/pin-lock' : '/home');
      } else {
        router.replace((await isOnboardingSeen()) ? '/welcome' : '/onboarding-1');
      }
    }, delay);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [user, locked]);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.content}>
        <MaterialCommunityIcons name="finance" size={84} color="#052224" />
        <Text style={styles.title}>FinWise</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#00D09E' },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  title: { marginTop: 12, fontSize: 38, fontWeight: '800', color: '#052224', letterSpacing: 0.5 },
});
