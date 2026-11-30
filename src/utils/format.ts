import { getLanguage, t } from '../i18n';

export type CurrencyCode = 'KZT' | 'USD' | 'EUR' | 'RUB';

export const CURRENCIES: { code: CurrencyCode; symbol: string; name: string }[] = [
  { code: 'KZT', symbol: '₸', name: 'Kazakhstani tenge' },
  { code: 'USD', symbol: '$', name: 'US dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'RUB', symbol: '₽', name: 'Russian ruble' },
];

const PREFIX_SYMBOL: Partial<Record<CurrencyCode, boolean>> = { USD: true, EUR: true };

export function currencySymbol(code: CurrencyCode): string {
  return CURRENCIES.find((c) => c.code === code)?.symbol ?? code;
}

function groupThousands(intPart: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function formatMoney(
  value: number,
  currency: CurrencyCode = 'KZT',
  opts: { sign?: boolean; compact?: boolean } = {}
): string {
  const abs = Math.abs(value);
  let body: string;
  if (opts.compact && abs >= 1000) {
    const units: [number, string][] = [
      [1e9, 'B'],
      [1e6, 'M'],
      [1e3, 'k'],
    ];
    const [div, suffix] = units.find(([d]) => abs >= d)!;
    const short = abs / div;
    body = `${short >= 100 ? Math.round(short) : Number(short.toFixed(1))}${suffix}`;
  } else {
    const fixed = abs.toFixed(2);
    const [intPart, frac] = fixed.split('.');
    body = groupThousands(intPart) + (frac === '00' ? '' : `.${frac}`);
  }
  const symbol = currencySymbol(currency);
  const withSymbol = PREFIX_SYMBOL[currency] ? `${symbol}${body}` : `${body} ${symbol}`;
  if (value < 0) return `-${withSymbol}`;
  if (opts.sign && value > 0) return `+${withSymbol}`;
  return withSymbol;
}

export function parseAmount(input: string): number {
  const cleaned = input.replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return NaN;
  return Number(cleaned);
}

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const RU_MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const RU_MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const RU_MONTHS_SHORT = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
const RU_WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

const isRu = () => getLanguage() === 'ru';

export function monthName(index: number): string {
  return isRu() ? RU_MONTHS[index] : MONTH_NAMES[index];
}

export function monthShort(index: number): string {
  return isRu() ? RU_MONTHS_SHORT[index] : MONTH_NAMES[index].slice(0, 3);
}

export function weekdayShort(index: number): string {
  return isRu() ? RU_WEEKDAYS[index] : WEEKDAY_SHORT[index];
}

function dayAndMonth(d: Date): string {
  return isRu() ? `${d.getDate()} ${RU_MONTHS_GEN[d.getMonth()]}` : `${MONTH_NAMES[d.getMonth()]} ${d.getDate()}`;
}

const pad = (n: number) => String(n).padStart(2, '0');

export function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function toLocalIso(d: Date): string {
  return `${toDateKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalIso(iso: string): Date {
  const [datePart, timePart = '00:00'] = iso.split('T');
  const date = fromDateKey(datePart);
  const [h, min] = timePart.split(':').map(Number);
  date.setHours(h || 0, min || 0, 0, 0);
  return date;
}

export function formatTxDate(iso: string): string {
  const d = fromLocalIso(iso);
  const today = new Date();
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (toDateKey(d) === toDateKey(today)) return `${time} - ${t('Today')}`;
  const label = dayAndMonth(d);
  return d.getFullYear() === today.getFullYear()
    ? `${time} - ${label}`
    : `${time} - ${label}, ${d.getFullYear()}`;
}

export function formatMonthTitle(d: Date): string {
  const now = new Date();
  return d.getFullYear() === now.getFullYear()
    ? monthName(d.getMonth())
    : `${monthName(d.getMonth())} ${d.getFullYear()}`;
}

export function formatShortDate(key: string): string {
  const d = fromDateKey(key);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function isValidDateKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const d = fromDateKey(key);
  return toDateKey(d) === key;
}

export function parseUserDate(input: string): string | null {
  const m = input.trim().match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (!m) return null;
  const key = `${m[3]}-${pad(Number(m[2]))}-${pad(Number(m[1]))}`;
  return isValidDateKey(key) ? key : null;
}

export function greeting(d = new Date()): string {
  const h = d.getHours();
  if (h < 5) return t('Good Night');
  if (h < 12) return t('Good Morning');
  if (h < 18) return t('Good Afternoon');
  return t('Good Evening');
}
