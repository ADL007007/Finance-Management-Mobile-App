import { monthShort, toDateKey, weekdayShort } from './format';
import { t } from '../i18n';

export type Period = 'Daily' | 'Weekly' | 'Monthly' | 'Yearly';
export const PERIODS: Period[] = ['Daily', 'Weekly', 'Monthly', 'Yearly'];

export interface DateRange {
  start: string;
  end: string;
}

export interface Bucket extends DateRange {
  label: string;
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const startOfWeek = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));

export function currentRange(period: Period, ref = new Date()): DateRange {
  const day = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
  switch (period) {
    case 'Daily':
      return { start: toDateKey(day), end: toDateKey(addDays(day, 1)) };
    case 'Weekly': {
      const s = startOfWeek(day);
      return { start: toDateKey(s), end: toDateKey(addDays(s, 7)) };
    }
    case 'Monthly':
      return monthRange(ref.getFullYear(), ref.getMonth());
    case 'Yearly':
      return {
        start: toDateKey(new Date(ref.getFullYear(), 0, 1)),
        end: toDateKey(new Date(ref.getFullYear() + 1, 0, 1)),
      };
  }
}

export function monthRange(year: number, month: number): DateRange {
  return {
    start: toDateKey(new Date(year, month, 1)),
    end: toDateKey(new Date(year, month + 1, 1)),
  };
}

export function chartBuckets(period: Period, ref = new Date()): Bucket[] {
  const day = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
  const result: Bucket[] = [];
  switch (period) {
    case 'Daily':
      for (let i = 6; i >= 0; i--) {
        const d = addDays(day, -i);
        result.push({
          label: weekdayShort((d.getDay() + 6) % 7),
          start: toDateKey(d),
          end: toDateKey(addDays(d, 1)),
        });
      }
      break;
    case 'Weekly': {
      const s = startOfWeek(day);
      for (let i = 3; i >= 0; i--) {
        const ws = addDays(s, -7 * i);
        result.push({
          label: `${ws.getDate()}.${String(ws.getMonth() + 1).padStart(2, '0')}`,
          start: toDateKey(ws),
          end: toDateKey(addDays(ws, 7)),
        });
      }
      break;
    }
    case 'Monthly':
      for (let i = 5; i >= 0; i--) {
        const m = new Date(ref.getFullYear(), ref.getMonth() - i, 1);
        result.push({
          label: monthShort(m.getMonth()),
          ...monthRange(m.getFullYear(), m.getMonth()),
        });
      }
      break;
    case 'Yearly':
      for (let i = 4; i >= 0; i--) {
        const y = ref.getFullYear() - i;
        result.push({
          label: String(y),
          start: toDateKey(new Date(y, 0, 1)),
          end: toDateKey(new Date(y + 1, 0, 1)),
        });
      }
      break;
  }
  return result;
}

export function periodLabel(period: Period): string {
  switch (period) {
    case 'Daily':
      return t('today');
    case 'Weekly':
      return t('this week');
    case 'Monthly':
      return t('this month');
    case 'Yearly':
      return t('this year');
  }
}
