import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import type { User } from '../db/types';
import {
  createUser,
  deleteUser,
  emailExists,
  getCredentialsByEmail,
  getCredentialsById,
  getUserById,
  updatePassword,
  updateUser,
  type UserPatch,
} from '../db/users';
import {
  clearSession,
  generateSalt,
  getSessionUserId,
  hashSecret,
  hasPin,
  lockSecondsLeft,
  registerFailedAttempt,
  removePin,
  resetAttempts,
  saveSession,
  validateEmail,
  validatePassword,
  validatePhone,
  verifySecret,
} from '../services/security';
import { darkPalette, lightPalette, type Palette } from '../theme/colors';
import { applyLanguage, t, type Language } from '../i18n';
import { loadSavedLanguage, saveLanguage } from '../i18n/storage';

export interface SignupData {
  name: string;
  email: string;
  phone: string;
  birthDate: string;
  password: string;
}

interface AppContextValue {
  db: SQLiteDatabase;
  ready: boolean;
  user: User | null;
  locked: boolean;
  colors: Palette;
  language: Language;
  setLanguage: (lang: Language) => Promise<void>;
  dataVersion: number;
  notifyDataChanged: () => void;
  login: (email: string, password: string) => Promise<string | null>;
  register: (data: SignupData) => Promise<string | null>;
  logout: () => Promise<void>;
  unlock: () => void;
  updateProfile: (patch: UserPatch) => Promise<string | null>;
  changePassword: (current: string, next: string) => Promise<string | null>;
  resetPassword: (email: string, birthDate: string, next: string) => Promise<string | null>;
  verifyBirthDate: (email: string, birthDate: string) => Promise<boolean>;
  deleteAccount: (password: string) => Promise<string | null>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const db = useSQLiteContext();
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [locked, setLocked] = useState(false);
  const [dataVersion, setDataVersion] = useState(0);
  const [language, setLanguageState] = useState<Language>('ru');

  useEffect(() => {
    (async () => {
      try {
        const lang = await loadSavedLanguage();
        applyLanguage(lang);
        setLanguageState(lang);
        const id = await getSessionUserId();
        const u = id ? await getUserById(db, id) : null;
        if (u) {
          setUser(u);
          setLocked(await hasPin(u.id));
        } else if (id) {
          await clearSession();
        }
      } finally {
        setReady(true);
      }
    })();
  }, [db]);

  const reloadUser = useCallback(
    async (id: number) => {
      setUser(await getUserById(db, id));
    },
    [db]
  );

  const setLanguage = useCallback(async (lang: Language) => {
    applyLanguage(lang);
    setLanguageState(lang);
    await saveLanguage(lang);
  }, []);

  const notifyDataChanged = useCallback(() => setDataVersion((v) => v + 1), []);

  const login = useCallback(
    async (email: string, password: string) => {
      const scope = `login_${email.trim().toLowerCase()}`;
      const wait = await lockSecondsLeft(scope);
      if (wait > 0) return t('Too many attempts. Try again in {n} s.', { n: wait });
      if (!email.trim() || !password) return t('Enter email and password');

      const cred = await getCredentialsByEmail(db, email);
      const ok = cred ? await verifySecret(password, cred.salt, cred.hash) : false;
      if (!cred || !ok) {
        const left = await registerFailedAttempt(scope);
        return left > 0
          ? t('Wrong email or password. Attempts left: {n}', { n: left })
          : t('Too many attempts. Login is locked for 30 seconds.');
      }
      await resetAttempts(scope);
      await saveSession(cred.id);
      await reloadUser(cred.id);
      setLocked(false);
      return null;
    },
    [db, reloadUser]
  );

  const register = useCallback(
    async (data: SignupData) => {
      if (data.name.trim().length < 2) return t('Enter your full name');
      if (!validateEmail(data.email)) return t('Enter a valid email');
      if (!validatePhone(data.phone)) return t('Enter a valid phone number');
      const pwError = validatePassword(data.password);
      if (pwError) return t(pwError);
      if (await emailExists(db, data.email)) return t('This email is already registered');

      const salt = generateSalt();
      const hash = await hashSecret(data.password, salt);
      const id = await createUser(db, data, hash, salt);
      await saveSession(id);
      await reloadUser(id);
      setLocked(false);
      return null;
    },
    [db, reloadUser]
  );

  const logout = useCallback(async () => {
    await clearSession();
    setUser(null);
    setLocked(false);
  }, []);

  const unlock = useCallback(() => setLocked(false), []);

  const updateProfile = useCallback(
    async (patch: UserPatch) => {
      if (!user) return t('Not logged in');
      if (patch.name !== undefined && patch.name.trim().length < 2) return t('Name is too short');
      if (patch.email !== undefined) {
        if (!validateEmail(patch.email)) return t('Enter a valid email');
        if (await emailExists(db, patch.email, user.id)) return t('This email is already used');
      }
      if (patch.phone !== undefined && !validatePhone(patch.phone)) return t('Enter a valid phone number');
      if (patch.monthlyBudget !== undefined && !(patch.monthlyBudget >= 0)) return t('Invalid budget');
      await updateUser(db, user.id, patch);
      await reloadUser(user.id);
      return null;
    },
    [db, user, reloadUser]
  );

  const changePassword = useCallback(
    async (current: string, next: string) => {
      if (!user) return t('Not logged in');
      const cred = await getCredentialsById(db, user.id);
      if (!cred || !(await verifySecret(current, cred.salt, cred.hash)))
        return t('Current password is wrong');
      const pwError = validatePassword(next);
      if (pwError) return t(pwError);
      if (current === next) return t('New password must be different');
      const salt = generateSalt();
      await updatePassword(db, user.id, await hashSecret(next, salt), salt);
      return null;
    },
    [db, user]
  );

  const verifyBirthDate = useCallback(
    async (email: string, birthDate: string) => {
      const scope = `reset_${email.trim().toLowerCase()}`;
      if ((await lockSecondsLeft(scope)) > 0) return false;
      const cred = await getCredentialsByEmail(db, email);
      const ok = !!cred && cred.birthDate !== '' && cred.birthDate === birthDate;
      if (ok) await resetAttempts(scope);
      else await registerFailedAttempt(scope);
      return ok;
    },
    [db]
  );

  const resetPassword = useCallback(
    async (email: string, birthDate: string, next: string) => {
      const cred = await getCredentialsByEmail(db, email);
      if (!cred || cred.birthDate === '' || cred.birthDate !== birthDate)
        return t('Verification failed. Start again.');
      const pwError = validatePassword(next);
      if (pwError) return t(pwError);
      const salt = generateSalt();
      await updatePassword(db, cred.id, await hashSecret(next, salt), salt);
      return null;
    },
    [db]
  );

  const deleteAccount = useCallback(
    async (password: string) => {
      if (!user) return t('Not logged in');
      const cred = await getCredentialsById(db, user.id);
      if (!cred || !(await verifySecret(password, cred.salt, cred.hash))) return t('Wrong password');
      await deleteUser(db, user.id);
      await removePin(user.id);
      await logout();
      return null;
    },
    [db, user, logout]
  );

  const colors = user?.darkTheme ? darkPalette : lightPalette;

  const value = useMemo<AppContextValue>(
    () => ({
      db,
      ready,
      user,
      locked,
      colors,
      language,
      setLanguage,
      dataVersion,
      notifyDataChanged,
      login,
      register,
      logout,
      unlock,
      updateProfile,
      changePassword,
      resetPassword,
      verifyBirthDate,
      deleteAccount,
    }),
    [
      db,
      ready,
      user,
      locked,
      colors,
      language,
      setLanguage,
      dataVersion,
      notifyDataChanged,
      login,
      register,
      logout,
      unlock,
      updateProfile,
      changePassword,
      resetPassword,
      verifyBirthDate,
      deleteAccount,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

const SIGNED_OUT: User = {
  id: 0,
  name: '',
  email: '',
  phone: '',
  birthDate: '',
  avatarUri: '',
  currency: 'KZT',
  monthlyBudget: 0,
  darkTheme: false,
  pushEnabled: false,
  biometricEnabled: false,
  createdAt: '',
};

export function useUser(): User {
  return useApp().user ?? SIGNED_OUT;
}

export function useTheme(): Palette {
  return useApp().colors;
}
