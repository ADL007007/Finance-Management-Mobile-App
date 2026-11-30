import type { SQLiteDatabase } from 'expo-sqlite';

export const DATABASE_NAME = 'finwise.db';

/**
 * Миграции базы. Каждый элемент массива — одна версия схемы.
 * Номер текущей версии хранится в PRAGMA user_version, поэтому при обновлении
 * приложения выполняются только новые миграции, а данные пользователя сохраняются.
 * Чтобы изменить схему — добавьте новый элемент в конец, старые не трогайте.
 */
const MIGRATIONS: string[] = [
  // v1 — начальная схема
  `
  CREATE TABLE users (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    name            TEXT    NOT NULL,
    email           TEXT    NOT NULL UNIQUE COLLATE NOCASE,
    phone           TEXT    NOT NULL DEFAULT '',
    birth_date      TEXT    NOT NULL DEFAULT '',
    password_hash   TEXT    NOT NULL,
    password_salt   TEXT    NOT NULL,
    avatar_uri      TEXT    NOT NULL DEFAULT '',
    currency        TEXT    NOT NULL DEFAULT 'KZT',
    monthly_budget  REAL    NOT NULL DEFAULT 0 CHECK (monthly_budget >= 0),
    dark_theme      INTEGER NOT NULL DEFAULT 0,
    push_enabled    INTEGER NOT NULL DEFAULT 1,
    biometric_enabled INTEGER NOT NULL DEFAULT 0,
    created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE categories (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name      TEXT    NOT NULL,
    type      TEXT    NOT NULL CHECK (type IN ('income', 'expense')),
    icon      TEXT    NOT NULL DEFAULT 'pricetag-outline',
    color     TEXT    NOT NULL DEFAULT '#6DB6FF',
    UNIQUE (user_id, type, name)
  );

  CREATE TABLE transactions (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    type        TEXT    NOT NULL CHECK (type IN ('income', 'expense')),
    title       TEXT    NOT NULL,
    amount      REAL    NOT NULL CHECK (amount > 0),
    note        TEXT    NOT NULL DEFAULT '',
    date        TEXT    NOT NULL,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX idx_transactions_user_date ON transactions(user_id, date);
  CREATE INDEX idx_transactions_category  ON transactions(category_id);

  CREATE TABLE savings_goals (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name          TEXT    NOT NULL,
    icon          TEXT    NOT NULL DEFAULT 'flag-outline',
    color         TEXT    NOT NULL DEFAULT '#3299FF',
    target_amount REAL    NOT NULL CHECK (target_amount > 0),
    created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE savings_deposits (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    goal_id  INTEGER NOT NULL REFERENCES savings_goals(id) ON DELETE CASCADE,
    amount   REAL    NOT NULL CHECK (amount > 0),
    date     TEXT    NOT NULL,
    note     TEXT    NOT NULL DEFAULT ''
  );
  CREATE INDEX idx_deposits_goal ON savings_deposits(goal_id);
  `,
];

export async function migrateDatabase(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;

  while (version < MIGRATIONS.length) {
    const sql = MIGRATIONS[version];
    await db.withTransactionAsync(async () => {
      await db.execAsync(sql);
    });
    version += 1;
    // PRAGMA не принимает параметры, но version — наше число, это безопасно
    await db.execAsync(`PRAGMA user_version = ${version}`);
  }
}
