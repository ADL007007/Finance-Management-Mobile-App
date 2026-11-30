import { useMemo } from 'react';
import { useTheme } from '../context/AppContext';
import type { Palette } from './colors';

/**
 * Стили, которые зависят от темы.
 *   const makeStyles = (c: Palette) => StyleSheet.create({ title: { color: c.text } });
 *   const s = useStyles(makeStyles);
 */
export function useStyles<T>(factory: (c: Palette) => T): T {
  const colors = useTheme();
  return useMemo(() => factory(colors), [colors, factory]);
}
