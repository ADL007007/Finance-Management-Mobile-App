import Storage from 'expo-sqlite/kv-store';

// Флаг "онбординг уже показан" — обычная настройка, шифровать не нужно
const KEY = 'finwise_onboarding_seen';

export async function isOnboardingSeen(): Promise<boolean> {
  return (await Storage.getItem(KEY)) === '1';
}

export async function markOnboardingSeen(): Promise<void> {
  await Storage.setItem(KEY, '1');
}
