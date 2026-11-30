/// <reference types="node" />
/**
 * Тесты слоя базы данных (src/db) без телефона: вместо expo-sqlite используется
 * встроенный в Node.js модуль node:sqlite с тем же набором методов.
 * Запуск: npm test   (нужен Node.js 22.13 или новее)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { migrateDatabase } from '../src/db/schema';
import * as U from '../src/db/users';
import * as F from '../src/db/finance';
import { chartBuckets, currentRange, PERIODS } from '../src/utils/period';
import * as fmt from '../src/utils/format';

type Params = (string | number | null)[];

/** Обёртка node:sqlite под интерфейс SQLiteDatabase из expo-sqlite */
function createTestDb() {
  const raw = new DatabaseSync(':memory:');
  const norm = (a: unknown[]): Params => (a.length === 1 && Array.isArray(a[0]) ? a[0] : a) as Params;
  const db = {
    execAsync: async (sql: string) => void raw.exec(sql),
    runAsync: async (sql: string, ...a: unknown[]) => {
      const r = raw.prepare(sql).run(...norm(a));
      return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) };
    },
    // node:sqlite возвращает объекты без прототипа — превращаем в обычные
    getAllAsync: async (sql: string, ...a: unknown[]) => raw.prepare(sql).all(...norm(a)).map((r) => ({ ...r })),
    getFirstAsync: async (sql: string, ...a: unknown[]) => {
      const row = raw.prepare(sql).get(...norm(a));
      return row ? { ...row } : null;
    },
    withTransactionAsync: async (fn: () => Promise<void>) => {
      raw.exec('BEGIN');
      try {
        await fn();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return db as any;
}

async function setup() {
  const db = createTestDb();
  await migrateDatabase(db);
  const uid = await U.createUser(
    db,
    { name: 'Aidar Test', email: 'Aidar@Mail.kz', phone: '', birthDate: '2005-03-01' },
    'hash',
    'salt'
  );
  const food = (await F.getCategories(db, uid, 'expense')).find((c) => c.name === 'Food')!;
  const salary = (await F.getCategories(db, uid, 'income')).find((c) => c.name === 'Salary')!;
  return { db, uid, food, salary, now: fmt.toLocalIso(new Date()) };
}

test('migrations run once and can be repeated', async () => {
  const db = createTestDb();
  await migrateDatabase(db);
  await migrateDatabase(db);
  const v = await db.getFirstAsync('PRAGMA user_version');
  assert.equal(v.user_version, 1);
});

test('user is created with default categories, email is case-insensitive', async () => {
  const { db, uid } = await setup();
  assert.equal(await U.emailExists(db, 'aidar@mail.KZ'), true);
  assert.equal(await U.emailExists(db, 'aidar@mail.kz', uid), false);
  assert.equal((await F.getCategories(db, uid)).length, 11);
  assert.equal((await F.getCategories(db, uid, 'expense')).length, 8);

  await U.updateUser(db, uid, { darkTheme: true, monthlyBudget: 100000, currency: 'USD' });
  const user = await U.getUserById(db, uid);
  assert.equal(user?.darkTheme, true);
  assert.equal(user?.monthlyBudget, 100000);
  assert.equal(user?.currency, 'USD');
});

test('totals for all time and for periods', async () => {
  const { db, uid, food, salary, now } = await setup();
  const lastYear = fmt.toLocalIso(new Date(new Date().getFullYear() - 1, 5, 10, 12, 0));
  await F.createTransaction(db, uid, { categoryId: salary.id, type: 'income', title: 'Salary', amount: 400000, note: '', date: now });
  await F.createTransaction(db, uid, { categoryId: food.id, type: 'expense', title: 'Dinner', amount: 12500.5, note: '', date: now });
  await F.createTransaction(db, uid, { categoryId: food.id, type: 'expense', title: 'Old', amount: 3000, note: '', date: lastYear });

  assert.deepEqual(await F.getTotals(db, uid), { income: 400000, expense: 15500.5 });
  assert.deepEqual(await F.getTotals(db, uid, currentRange('Monthly')), { income: 400000, expense: 12500.5 });
  assert.equal((await F.getTotals(db, uid, currentRange('Daily'))).expense, 12500.5);

  const list = await F.getTransactions(db, uid);
  assert.equal(list[list.length - 1].title, 'Old', 'newest first');

  const cats = await F.getCategoriesWithTotals(db, uid, 'expense', currentRange('Monthly'));
  assert.equal(cats[0].name, 'Food');
  assert.equal(cats[0].total, 12500.5);
  assert.equal(cats.length, 8, 'empty categories are listed too');

  const daily = await F.getDailyTotals(db, uid, currentRange('Monthly'));
  assert.equal(daily.length, 1);
});

test('search treats % and _ as normal characters', async () => {
  const { db, uid, food, now } = await setup();
  await F.createTransaction(db, uid, { categoryId: food.id, type: 'expense', title: 'Pizza 50%_off', amount: 5000, note: 'with friends', date: now });
  await F.createTransaction(db, uid, { categoryId: food.id, type: 'expense', title: 'Coffee', amount: 900, note: '', date: now });
  assert.equal((await F.getTransactions(db, uid, { search: '50%_' })).length, 1);
  assert.equal((await F.getTransactions(db, uid, { search: '%' })).length, 1);
  assert.equal((await F.getTransactions(db, uid, { search: 'friends' })).length, 1, 'search in note');
  assert.equal((await F.getTransactions(db, uid, { search: 'food' })).length, 2, 'search by category');
  assert.equal((await F.getTransactions(db, uid, { type: 'income' })).length, 0);
});

test('a user cannot read or change data of another user', async () => {
  const { db, uid, food, now } = await setup();
  const tx = await F.createTransaction(db, uid, { categoryId: food.id, type: 'expense', title: 'Mine', amount: 1, note: '', date: now });
  const other = await U.createUser(db, { name: 'Other', email: 'o@mail.kz', phone: '', birthDate: '' }, 'h', 's');
  assert.equal(await F.getTransaction(db, other, tx), null);
  await F.deleteTransaction(db, other, tx);
  assert.notEqual(await F.getTransaction(db, uid, tx), null);

  const goal = await F.createSavingsGoal(db, uid, { name: 'Car', icon: 'car-outline', color: '#000', targetAmount: 10 });
  await assert.rejects(F.addDeposit(db, other, { goalId: goal, amount: 1, date: now, note: '' }));
});

test('category rules', async () => {
  const { db, uid, food, now } = await setup();
  await F.createTransaction(db, uid, { categoryId: food.id, type: 'expense', title: 'x', amount: 1, note: '', date: now });
  await assert.rejects(F.deleteCategory(db, uid, food.id), 'category with transactions');
  const id = await F.createCategory(db, uid, { name: 'Coffee', type: 'expense', icon: 'cafe-outline', color: '#000' });
  await assert.rejects(F.createCategory(db, uid, { name: 'Coffee', type: 'expense', icon: 'x', color: '#000' }));
  await F.deleteCategory(db, uid, id);
  await assert.rejects(
    F.createTransaction(db, uid, { categoryId: food.id, type: 'expense', title: 'x', amount: -5, note: '', date: now }),
    'amount must be positive'
  );
});

test('savings goals and deposits', async () => {
  const { db, uid, now } = await setup();
  const g = await F.createSavingsGoal(db, uid, { name: 'iPhone', icon: 'phone-portrait-outline', color: '#3299FF', targetAmount: 500000 });
  await F.addDeposit(db, uid, { goalId: g, amount: 50000, date: now, note: '' });
  await F.addDeposit(db, uid, { goalId: g, amount: 25000, date: now, note: 'bonus' });
  assert.equal(await F.getTotalSaved(db, uid), 75000);
  assert.equal((await F.getSavingsGoals(db, uid))[0].saved, 75000);
  const deposits = await F.getDeposits(db, uid, g);
  await F.deleteDeposit(db, uid, deposits[0].id);
  assert.equal(await F.getTotalSaved(db, uid), deposits[1].amount);
  await F.deleteSavingsGoal(db, uid, g);
  assert.equal(await F.getTotalSaved(db, uid), 0, 'deposits are deleted with the goal');
});

test('deleting a user removes all of their data', async () => {
  const { db, uid, food, now } = await setup();
  await F.createTransaction(db, uid, { categoryId: food.id, type: 'expense', title: 'x', amount: 1, note: '', date: now });
  await U.deleteUser(db, uid);
  assert.equal(await U.getUserById(db, uid), null);
  for (const table of ['categories', 'transactions', 'savings_goals']) {
    const row = await db.getFirstAsync(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id = ?`, uid);
    assert.equal(row.n, 0, table);
  }
});

test('chart buckets follow each other without gaps', () => {
  for (const p of PERIODS) {
    const b = chartBuckets(p);
    for (let i = 1; i < b.length; i++) assert.equal(b[i - 1].end, b[i].start, p);
    assert.equal(b[b.length - 1].end, currentRange(p).end, p);
  }
});

test('money and date formatting', () => {
  assert.equal(fmt.formatMoney(1234567.5, 'KZT'), '1 234 567.50 ₸');
  assert.equal(fmt.formatMoney(-100, 'USD'), '-$100');
  assert.equal(fmt.formatMoney(15000, 'KZT', { compact: true }), '15k ₸');
  assert.equal(fmt.formatMoney(2500000, 'KZT', { compact: true }), '2.5M ₸');
  assert.equal(fmt.parseAmount('12 500,50'), 12500.5);
  assert.ok(Number.isNaN(fmt.parseAmount('12.345')));
  assert.ok(Number.isNaN(fmt.parseAmount('abc')));
  assert.equal(fmt.parseUserDate('1/3/2005'), '2005-03-01');
  assert.equal(fmt.parseUserDate('31/02/2005'), null);
  assert.equal(fmt.toLocalIso(fmt.fromLocalIso('2026-11-30T08:05')), '2026-11-30T08:05');
});
