import type { SQLiteDatabase } from 'expo-sqlite';
import type { User } from './types';
import type { CurrencyCode } from '../utils/format';

interface UserRow {
  id: number;
  name: string;
  email: string;
  phone: string;
  birth_date: string;
  avatar_uri: string;
  currency: string;
  monthly_budget: number;
  dark_theme: number;
  push_enabled: number;
  biometric_enabled: number;
  created_at: string;
}

const USER_COLUMNS = `id, name, email, phone, birth_date, avatar_uri, currency, monthly_budget,
  dark_theme, push_enabled, biometric_enabled, created_at`;

function mapUser(r: UserRow): User {
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    phone: r.phone,
    birthDate: r.birth_date,
    avatarUri: r.avatar_uri,
    currency: r.currency as CurrencyCode,
    monthlyBudget: r.monthly_budget,
    darkTheme: r.dark_theme === 1,
    pushEnabled: r.push_enabled === 1,
    biometricEnabled: r.biometric_enabled === 1,
    createdAt: r.created_at,
  };
}

const DEFAULT_CATEGORIES: { name: string; type: 'income' | 'expense'; icon: string; color: string }[] = [
  { name: 'Food', type: 'expense', icon: 'restaurant-outline', color: '#6DB6FF' },
  { name: 'Groceries', type: 'expense', icon: 'basket-outline', color: '#3299FF' },
  { name: 'Transport', type: 'expense', icon: 'bus-outline', color: '#0068FF' },
  { name: 'Rent', type: 'expense', icon: 'home-outline', color: '#6DB6FF' },
  { name: 'Medicine', type: 'expense', icon: 'medkit-outline', color: '#3299FF' },
  { name: 'Entertainment', type: 'expense', icon: 'game-controller-outline', color: '#0068FF' },
  { name: 'Gifts', type: 'expense', icon: 'gift-outline', color: '#6DB6FF' },
  { name: 'Other', type: 'expense', icon: 'ellipsis-horizontal-circle-outline', color: '#3299FF' },
  { name: 'Salary', type: 'income', icon: 'briefcase-outline', color: '#00D09E' },
  { name: 'Freelance', type: 'income', icon: 'laptop-outline', color: '#2EC4B6' },
  { name: 'Other income', type: 'income', icon: 'cash-outline', color: '#00D09E' },
];

export async function getUserById(db: SQLiteDatabase, id: number): Promise<User | null> {
  const row = await db.getFirstAsync<UserRow>(`SELECT ${USER_COLUMNS} FROM users WHERE id = ?`, id);
  return row ? mapUser(row) : null;
}

/** Данные для проверки пароля — отдельно, чтобы хеш не попадал в объект User */
export async function getCredentialsByEmail(
  db: SQLiteDatabase,
  email: string
): Promise<{ id: number; hash: string; salt: string; birthDate: string } | null> {
  const row = await db.getFirstAsync<{
    id: number;
    password_hash: string;
    password_salt: string;
    birth_date: string;
  }>('SELECT id, password_hash, password_salt, birth_date FROM users WHERE email = ?', email.trim());
  return row
    ? { id: row.id, hash: row.password_hash, salt: row.password_salt, birthDate: row.birth_date }
    : null;
}

export async function getCredentialsById(
  db: SQLiteDatabase,
  id: number
): Promise<{ hash: string; salt: string } | null> {
  const row = await db.getFirstAsync<{ password_hash: string; password_salt: string }>(
    'SELECT password_hash, password_salt FROM users WHERE id = ?',
    id
  );
  return row ? { hash: row.password_hash, salt: row.password_salt } : null;
}

export async function emailExists(db: SQLiteDatabase, email: string, exceptId?: number) {
  const row = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM users WHERE email = ? AND id != ?',
    email.trim(),
    exceptId ?? -1
  );
  return row !== null;
}

export async function createUser(
  db: SQLiteDatabase,
  data: { name: string; email: string; phone: string; birthDate: string },
  hash: string,
  salt: string
): Promise<number> {
  let userId = 0;
  await db.withTransactionAsync(async () => {
    const res = await db.runAsync(
      `INSERT INTO users (name, email, phone, birth_date, password_hash, password_salt)
       VALUES (?, ?, ?, ?, ?, ?)`,
      data.name.trim(),
      data.email.trim(),
      data.phone.trim(),
      data.birthDate,
      hash,
      salt
    );
    userId = res.lastInsertRowId;
    for (const c of DEFAULT_CATEGORIES) {
      await db.runAsync(
        'INSERT INTO categories (user_id, name, type, icon, color) VALUES (?, ?, ?, ?, ?)',
        userId,
        c.name,
        c.type,
        c.icon,
        c.color
      );
    }
  });
  return userId;
}

export type UserPatch = Partial<
  Pick<
    User,
    | 'name'
    | 'email'
    | 'phone'
    | 'avatarUri'
    | 'currency'
    | 'monthlyBudget'
    | 'darkTheme'
    | 'pushEnabled'
    | 'biometricEnabled'
  >
>;

const PATCH_COLUMNS: Record<keyof UserPatch, string> = {
  name: 'name',
  email: 'email',
  phone: 'phone',
  avatarUri: 'avatar_uri',
  currency: 'currency',
  monthlyBudget: 'monthly_budget',
  darkTheme: 'dark_theme',
  pushEnabled: 'push_enabled',
  biometricEnabled: 'biometric_enabled',
};

export async function updateUser(db: SQLiteDatabase, id: number, patch: UserPatch) {
  const keys = Object.keys(patch) as (keyof UserPatch)[];
  if (keys.length === 0) return;
  // Имена колонок берутся только из белого списка PATCH_COLUMNS, значения — через параметры
  const setClause = keys.map((k) => `${PATCH_COLUMNS[k]} = ?`).join(', ');
  const values = keys.map((k) => {
    const v = patch[k];
    return typeof v === 'boolean' ? (v ? 1 : 0) : (v as string | number);
  });
  await db.runAsync(`UPDATE users SET ${setClause} WHERE id = ?`, ...values, id);
}

export async function updatePassword(db: SQLiteDatabase, id: number, hash: string, salt: string) {
  await db.runAsync(
    'UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?',
    hash,
    salt,
    id
  );
}

export async function deleteUser(db: SQLiteDatabase, id: number) {
  // Порядок важен: операции ссылаются на категории с ON DELETE RESTRICT
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM transactions WHERE user_id = ?', id);
    await db.runAsync('DELETE FROM users WHERE id = ?', id);
  });
}
