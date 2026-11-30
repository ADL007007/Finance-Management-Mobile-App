import { useCallback, useEffect, useRef, useState } from 'react';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useApp } from '../context/AppContext';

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
  }, [db, userId, dataVersion, ...deps]);

  useEffect(() => {
    load();
  }, [load]);

  return { data, loading, error, reload: load };
}
