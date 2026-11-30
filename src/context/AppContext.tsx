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

/*
 * Главный контекст приложения: текущий пользователь, вход/выход, блокировка PIN-кодом,
 * тема и счётчик изменений данных (dataVersion). Когда операция добавлена или удалена,
 * вызываем notifyDataChanged(), и все экраны, которые читают данные через useDbQuery,
 * автоматически перечитывают их из базы.
 */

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

  // Восстановление сессии при запуске
  useEffect(() => {
    (async () => {
      try {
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

  const notifyDataChanged = useCallback(() => setDataVersion((v) => v + 1), []);

  const login = useCallback(
    async (email: string, password: string) => {
      const scope = `login_${email.trim().toLowerCase()}`;
      const wait = await lockSecondsLeft(scope);
      if (wait > 0) return `Too many attempts. Try again in ${wait} s.`;
      if (!email.trim() || !password) return 'Enter email and password';

      const cred = await getCredentialsByEmail(db, email);
      const ok = cred ? await verifySecret(password, cred.salt, cred.hash) : false;
      if (!cred || !ok) {
        const left = await registerFailedAttempt(scope);
        // Одинаковое сообщение для "нет такого email" и "неверный пароль" —
        // так злоумышленник не узнает, какие email зарегистрированы
        return left > 0
          ? `Wrong email or password. Attempts left: ${left}`
          : 'Too many attempts. Login is locked for 30 seconds.';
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
      if (data.name.trim().length < 2) return 'Enter your full name';
      if (!validateEmail(data.email)) return 'Enter a valid email';
      if (!validatePhone(data.phone)) return 'Enter a valid phone number';
      const pwError = validatePassword(data.password);
      if (pwError) return pwError;
      if (await emailExists(db, data.email)) return 'This email is already registered';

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
      if (!user) return 'Not logged in';
      if (patch.name !== undefined && patch.name.trim().length < 2) return 'Name is too short';
      if (patch.email !== undefined) {
        if (!validateEmail(patch.email)) return 'Enter a valid email';
        if (await emailExists(db, patch.email, user.id)) return 'This email is already used';
      }
      if (patch.phone !== undefined && !validatePhone(patch.phone)) return 'Enter a valid phone number';
      if (patch.monthlyBudget !== undefined && !(patch.monthlyBudget >= 0)) return 'Invalid budget';
      await updateUser(db, user.id, patch);
      await reloadUser(user.id);
      return null;
    },
    [db, user, reloadUser]
  );

  const changePassword = useCallback(
    async (current: string, next: string) => {
      if (!user) return 'Not logged in';
      const cred = await getCredentialsById(db, user.id);
      if (!cred || !(await verifySecret(current, cred.salt, cred.hash)))
        return 'Current password is wrong';
      const pwError = validatePassword(next);
      if (pwError) return pwError;
      if (current === next) return 'New password must be different';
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
      // Повторно проверяем данные, чтобы экран нового пароля нельзя было открыть в обход
      if (!cred || cred.birthDate === '' || cred.birthDate !== birthDate)
        return 'Verification failed. Start again.';
      const pwError = validatePassword(next);
      if (pwError) return pwError;
      const salt = generateSalt();
      await updatePassword(db, cred.id, await hashSecret(next, salt), salt);
      return null;
    },
    [db]
  );

  const deleteAccount = useCallback(
    async (password: string) => {
      if (!user) return 'Not logged in';
      const cred = await getCredentialsById(db, user.id);
      if (!cred || !(await verifySecret(password, cred.salt, cred.hash))) return 'Wrong password';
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

// Пустой пользователь на долю секунды после выхода, пока навигатор закрывает экраны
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

/** Для экранов, где пользователь точно вошёл (защищены Stack.Protected) */
export function useUser(): User {
  return useApp().user ?? SIGNED_OUT;
}

export function useTheme(): Palette {
  return useApp().colors;
}
