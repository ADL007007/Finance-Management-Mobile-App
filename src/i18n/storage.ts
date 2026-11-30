import Storage from 'expo-sqlite/kv-store';
import type { Language } from './index';

const STORAGE_KEY = 'finwise_language';

export async function loadSavedLanguage(): Promise<Language> {
  const saved = await Storage.getItem(STORAGE_KEY);
  return saved === 'ru' || saved === 'en' ? saved : 'ru';
}

export async function saveLanguage(lang: Language) {
  await Storage.setItem(STORAGE_KEY, lang);
}
