import React, { Suspense } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { AppProvider, useApp } from '../context/AppContext';
import { DATABASE_NAME, migrateDatabase } from '../db/schema';

function Loading() {
  return (
    <View style={{ flex: 1, backgroundColor: '#00D09E', alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color="#093030" size="large" />
    </View>
  );
}

/**
 * Stack.Protected сам не пускает на экраны, к которым нет доступа:
 *  - гость видит только онбординг, вход и регистрацию;
 *  - если стоит PIN, после запуска доступен только экран блокировки;
 *  - остальные экраны — только после входа.
 * Если guard становится false, роутер сам возвращает на index, а он решает, куда дальше.
 */
function RootStack() {
  const { ready, user, locked } = useApp();
  if (!ready) return <Loading />;

  const signedIn = !!user;
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Stack.Screen name="index" />

      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="onboarding-1" />
        <Stack.Screen name="onboarding-2" />
        <Stack.Screen name="welcome" />
        <Stack.Screen name="login" />
        <Stack.Screen name="signup" />
        <Stack.Screen name="forgot-password" />
        <Stack.Screen name="new-password" />
        <Stack.Screen name="password-changed" />
      </Stack.Protected>

      <Stack.Protected guard={signedIn && locked}>
        <Stack.Screen name="pin-lock" />
      </Stack.Protected>

      <Stack.Protected guard={signedIn && !locked}>
        <Stack.Screen name="home" />
        <Stack.Screen name="transactions" />
        <Stack.Screen name="add-transaction" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="analysis" />
        <Stack.Screen name="calendar" />
        <Stack.Screen name="search" />
        <Stack.Screen name="categories" />
        <Stack.Screen name="category-detail" />
        <Stack.Screen name="savings" />
        <Stack.Screen name="currency" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="edit-profile" />
        <Stack.Screen name="security" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="help" />
        <Stack.Screen name="online-support" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <Suspense fallback={<Loading />}>
      <SQLiteProvider databaseName={DATABASE_NAME} onInit={migrateDatabase} useSuspense>
        <AppProvider>
          <RootStack />
        </AppProvider>
      </SQLiteProvider>
    </Suspense>
  );
}
