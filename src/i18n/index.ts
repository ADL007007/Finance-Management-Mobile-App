import { ru } from './ru';

export type Language = 'en' | 'ru';

export const LANGUAGES: { code: Language; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'ru', label: 'Русский' },
];

const DICTIONARIES: Record<Language, Record<string, string> | null> = {
  en: null,
  ru,
};

let current: Language = 'ru';

export function getLanguage(): Language {
  return current;
}

export function applyLanguage(lang: Language) {
  current = lang;
}

export function t(key: string, params?: Record<string, string | number>): string {
  const dict = DICTIONARIES[current];
  let text = dict?.[key] ?? key;
  if (params) {
    text = text.replace(/\{(\w+)\}/g, (_, name: string) =>
      params[name] !== undefined ? String(params[name]) : `{${name}}`
    );
  }
  return text;
}
