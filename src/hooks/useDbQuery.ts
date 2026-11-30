import { useCallback, useEffect, useRef, useState } from 'react';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useApp } from '../context/AppContext';

/**
 * Загружает данные из SQLite и перезагружает их, когда:
 *  - меняются deps (например, выбранный период),
 *  - где-то в приложении вызвали notifyDataChanged() (добавили/удалили операцию).
 *
 * Пример:
 *   const { data } = useDbQuery((db, uid) => getTotals(db, uid), [], { income: 0, expense: 0 });
 */
export function useDbQuery<T>(
  query: (db: SQLiteDatabase, userId: number) => Promise<T>,
  deps: React.DependencyList,
  initial: T
) {
  const { db, user, dataVersion } = useApp();
  const userId = user?.id ?? 0;
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const queryRef = useRef(query);
  queryRef.current = query;
  // Номер последнего запроса: ответ устаревшего запроса не должен затирать новый
  const requestId = useRef(0);

  const load = useCallback(async () => {
    if (!userId) return;
    const id = ++requestId.current;
    try {
      const result = await queryRef.current(db, userId);
      if (id === requestId.current) {
        setData(result);
        setError(null);
      }
    } catch (e) {
      if (id === requestId.current) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, userId, dataVersion, ...deps]);

  useEffect(() => {
    load();
  }, [load]);

  return { data, loading, error, reload: load };
}
