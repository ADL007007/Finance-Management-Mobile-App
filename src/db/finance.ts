import type { SQLiteDatabase } from 'expo-sqlite';
import type {
  Category,
  CategoryWithTotal,
  SavingsDeposit,
  SavingsGoal,
  Totals,
  Transaction,
  TxType,
} from './types';
import type { DateRange } from '../utils/period';

/* ----------------------------- Категории ----------------------------- */

export async function getCategories(db: SQLiteDatabase, userId: number, type?: TxType) {
  return db.getAllAsync<Category>(
    `SELECT id, name, type, icon, color FROM categories
     WHERE user_id = ? AND (? IS NULL OR type = ?)
     ORDER BY type, name COLLATE NOCASE`,
    userId,
    type ?? null,
    type ?? null
  );
}

export async function getCategory(db: SQLiteDatabase, userId: number, id: number) {
  return db.getFirstAsync<Category>(
    'SELECT id, name, type, icon, color FROM categories WHERE id = ? AND user_id = ?',
    id,
    userId
  );
}

/** Категории с суммой операций за период */
export async function getCategoriesWithTotals(
  db: SQLiteDatabase,
  userId: number,
  type: TxType,
  range?: DateRange
) {
  return db.getAllAsync<CategoryWithTotal>(
    `SELECT c.id, c.name, c.type, c.icon, c.color,
            COALESCE(SUM(t.amount), 0) AS total, COUNT(t.id) AS count
     FROM categories c
     LEFT JOIN transactions t
       ON t.category_id = c.id
      AND (? IS NULL OR t.date >= ?)
      AND (? IS NULL OR t.date < ?)
     WHERE c.user_id = ? AND c.type = ?
     GROUP BY c.id
     ORDER BY total DESC, c.name COLLATE NOCASE`,
    range?.start ?? null,
    range?.start ?? null,
    range?.end ?? null,
    range?.end ?? null,
    userId,
    type
  );
}

export async function createCategory(
  db: SQLiteDatabase,
  userId: number,
  data: { name: string; type: TxType; icon: string; color: string }
) {
  const res = await db.runAsync(
    'INSERT INTO categories (user_id, name, type, icon, color) VALUES (?, ?, ?, ?, ?)',
    userId,
    data.name.trim(),
    data.type,
    data.icon,
    data.color
  );
  return res.lastInsertRowId;
}

export async function deleteCategory(db: SQLiteDatabase, userId: number, id: number) {
  const used = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM transactions WHERE category_id = ? AND user_id = ?',
    id,
    userId
  );
  if ((used?.n ?? 0) > 0) {
    throw new Error('This category has transactions. Delete or move them first.');
  }
  await db.runAsync('DELETE FROM categories WHERE id = ? AND user_id = ?', id, userId);
}

/* ----------------------------- Операции ----------------------------- */

const TX_SELECT = `
  SELECT t.id, t.category_id AS categoryId, c.name AS categoryName, c.icon AS categoryIcon,
         c.color AS categoryColor, t.type, t.title, t.amount, t.note, t.date
  FROM transactions t
  JOIN categories c ON c.id = t.category_id`;

export interface TxFilter {
  type?: TxType;
  categoryId?: number;
  range?: DateRange;
  search?: string;
  limit?: number;
}

export async function getTransactions(db: SQLiteDatabase, userId: number, f: TxFilter = {}) {
  const where: string[] = ['t.user_id = ?'];
  const params: (string | number)[] = [userId];
  if (f.type) {
    where.push('t.type = ?');
    params.push(f.type);
  }
  if (f.categoryId) {
    where.push('t.category_id = ?');
    params.push(f.categoryId);
  }
  if (f.range) {
    where.push('t.date >= ? AND t.date < ?');
    params.push(f.range.start, f.range.end);
  }
  if (f.search?.trim()) {
    // ESCAPE защищает от того, что % и _ в поиске будут работать как шаблон
    const q = `%${f.search.trim().replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
    where.push("(t.title LIKE ? ESCAPE '\\' OR t.note LIKE ? ESCAPE '\\' OR c.name LIKE ? ESCAPE '\\')");
    params.push(q, q, q);
  }
  let sql = `${TX_SELECT} WHERE ${where.join(' AND ')} ORDER BY t.date DESC, t.id DESC`;
  if (f.limit) {
    sql += ' LIMIT ?';
    params.push(f.limit);
  }
  return db.getAllAsync<Transaction>(sql, params);
}

export async function getTransaction(db: SQLiteDatabase, userId: number, id: number) {
  return db.getFirstAsync<Transaction>(`${TX_SELECT} WHERE t.id = ? AND t.user_id = ?`, id, userId);
}

export interface TxInput {
  categoryId: number;
  type: TxType;
  title: string;
  amount: number;
  note: string;
  date: string;
}

export async function createTransaction(db: SQLiteDatabase, userId: number, tx: TxInput) {
  const res = await db.runAsync(
    `INSERT INTO transactions (user_id, category_id, type, title, amount, note, date)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    userId,
    tx.categoryId,
    tx.type,
    tx.title.trim(),
    tx.amount,
    tx.note.trim(),
    tx.date
  );
  return res.lastInsertRowId;
}

export async function updateTransaction(db: SQLiteDatabase, userId: number, id: number, tx: TxInput) {
  await db.runAsync(
    `UPDATE transactions SET category_id = ?, type = ?, title = ?, amount = ?, note = ?, date = ?
     WHERE id = ? AND user_id = ?`,
    tx.categoryId,
    tx.type,
    tx.title.trim(),
    tx.amount,
    tx.note.trim(),
    tx.date,
    id,
    userId
  );
}

export async function deleteTransaction(db: SQLiteDatabase, userId: number, id: number) {
  await db.runAsync('DELETE FROM transactions WHERE id = ? AND user_id = ?', id, userId);
}

/** Сумма доходов и расходов. Без range — за всё время. */
export async function getTotals(db: SQLiteDatabase, userId: number, range?: DateRange): Promise<Totals> {
  const row = await db.getFirstAsync<Totals>(
    `SELECT
       COALESCE(SUM(CASE WHEN type = 'income'  THEN amount END), 0) AS income,
       COALESCE(SUM(CASE WHEN type = 'expense' THEN amount END), 0) AS expense
     FROM transactions
     WHERE user_id = ? AND (? IS NULL OR date >= ?) AND (? IS NULL OR date < ?)`,
    userId,
    range?.start ?? null,
    range?.start ?? null,
    range?.end ?? null,
    range?.end ?? null
  );
  return row ?? { income: 0, expense: 0 };
}

/** Итоги по нескольким диапазонам сразу — для графиков */
export async function getTotalsByRanges(db: SQLiteDatabase, userId: number, ranges: DateRange[]) {
  return Promise.all(ranges.map((r) => getTotals(db, userId, r)));
}

/** Сумма по дням месяца — для календаря */
export async function getDailyTotals(db: SQLiteDatabase, userId: number, range: DateRange) {
  return db.getAllAsync<{ day: string; income: number; expense: number }>(
    `SELECT substr(date, 1, 10) AS day,
            COALESCE(SUM(CASE WHEN type = 'income'  THEN amount END), 0) AS income,
            COALESCE(SUM(CASE WHEN type = 'expense' THEN amount END), 0) AS expense
     FROM transactions
     WHERE user_id = ? AND date >= ? AND date < ?
     GROUP BY day`,
    userId,
    range.start,
    range.end
  );
}

/* ----------------------------- Накопления ----------------------------- */

export async function getSavingsGoals(db: SQLiteDatabase, userId: number) {
  return db.getAllAsync<SavingsGoal>(
    `SELECT g.id, g.name, g.icon, g.color, g.target_amount AS targetAmount,
            COALESCE(SUM(d.amount), 0) AS saved
     FROM savings_goals g
     LEFT JOIN savings_deposits d ON d.goal_id = g.id
     WHERE g.user_id = ?
     GROUP BY g.id
     ORDER BY g.created_at, g.id`,
    userId
  );
}

/** Всего отложено во все цели — эти деньги вычитаются из доступного баланса */
export async function getTotalSaved(db: SQLiteDatabase, userId: number) {
  const row = await db.getFirstAsync<{ total: number }>(
    `SELECT COALESCE(SUM(d.amount), 0) AS total
     FROM savings_deposits d JOIN savings_goals g ON g.id = d.goal_id
     WHERE g.user_id = ?`,
    userId
  );
  return row?.total ?? 0;
}

export async function getSavingsGoal(db: SQLiteDatabase, userId: number, id: number) {
  return db.getFirstAsync<SavingsGoal>(
    `SELECT g.id, g.name, g.icon, g.color, g.target_amount AS targetAmount,
            COALESCE(SUM(d.amount), 0) AS saved
     FROM savings_goals g
     LEFT JOIN savings_deposits d ON d.goal_id = g.id
     WHERE g.user_id = ? AND g.id = ?
     GROUP BY g.id`,
    userId,
    id
  );
}

export async function getDeposits(db: SQLiteDatabase, userId: number, goalId: number) {
  return db.getAllAsync<SavingsDeposit>(
    `SELECT d.id, d.goal_id AS goalId, d.amount, d.date, d.note
     FROM savings_deposits d
     JOIN savings_goals g ON g.id = d.goal_id
     WHERE g.user_id = ? AND d.goal_id = ?
     ORDER BY d.date DESC, d.id DESC`,
    userId,
    goalId
  );
}

export async function createSavingsGoal(
  db: SQLiteDatabase,
  userId: number,
  data: { name: string; icon: string; color: string; targetAmount: number }
) {
  const res = await db.runAsync(
    'INSERT INTO savings_goals (user_id, name, icon, color, target_amount) VALUES (?, ?, ?, ?, ?)',
    userId,
    data.name.trim(),
    data.icon,
    data.color,
    data.targetAmount
  );
  return res.lastInsertRowId;
}

export async function deleteSavingsGoal(db: SQLiteDatabase, userId: number, id: number) {
  await db.runAsync('DELETE FROM savings_goals WHERE id = ? AND user_id = ?', id, userId);
}

export async function addDeposit(
  db: SQLiteDatabase,
  userId: number,
  data: { goalId: number; amount: number; date: string; note: string }
) {
  const goal = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM savings_goals WHERE id = ? AND user_id = ?',
    data.goalId,
    userId
  );
  if (!goal) throw new Error('Goal not found');
  await db.runAsync(
    'INSERT INTO savings_deposits (goal_id, amount, date, note) VALUES (?, ?, ?, ?)',
    data.goalId,
    data.amount,
    data.date,
    data.note.trim()
  );
}

export async function deleteDeposit(db: SQLiteDatabase, userId: number, id: number) {
  await db.runAsync(
    `DELETE FROM savings_deposits
     WHERE id = ? AND goal_id IN (SELECT id FROM savings_goals WHERE user_id = ?)`,
    id,
    userId
  );
}
