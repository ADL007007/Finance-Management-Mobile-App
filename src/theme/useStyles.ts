import { useMemo } from 'react';
import { useTheme } from '../context/AppContext';
import type { Palette } from './colors';

export function useStyles<T>(factory: (c: Palette) => T): T {
  const colors = useTheme();
  return useMemo(() => factory(colors), [colors, factory]);
}
