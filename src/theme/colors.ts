// Единая палитра приложения. Все экраны берут цвета отсюда через useTheme(),
// поэтому тёмная тема работает везде одинаково.

export interface Palette {
  primary: string; // фирменный зелёный
  header: string; // фон верхней части экранов
  sheet: string; // фон "листа" с контентом
  pill: string; // фон полей ввода, табов, навигации
  card: string; // карточки
  text: string; // основной текст
  textOnHeader: string; // текст поверх header
  muted: string; // второстепенный текст
  blue: string; // акцент для расходов
  blueIcon: string; // фон иконок операций
  white: string;
  danger: string;
  divider: string;
  overlay: string;
}

export const lightPalette: Palette = {
  primary: '#00D09E',
  header: '#00D09E',
  sheet: '#F1FFF3',
  pill: '#DFF7E2',
  card: '#FFFFFF',
  text: '#093030',
  textOnHeader: '#093030',
  muted: '#4B6B63',
  blue: '#0068FF',
  blueIcon: '#6DB6FF',
  white: '#FFFFFF',
  danger: '#E5484D',
  divider: '#A6D8C5',
  overlay: 'rgba(14, 62, 62, 0.58)',
};

export const darkPalette: Palette = {
  primary: '#00D09E',
  header: '#0E3E3E',
  sheet: '#052224',
  pill: '#0E3E3E',
  card: '#0E3E3E',
  text: '#F1FFF3',
  textOnHeader: '#F1FFF3',
  muted: '#8FB5AC',
  blue: '#3299FF',
  blueIcon: '#3299FF',
  white: '#FFFFFF',
  danger: '#FF6B6F',
  divider: '#1F5A55',
  overlay: 'rgba(0, 0, 0, 0.65)',
};

// Цвета, которые можно выбрать для категорий и целей.
export const CATEGORY_COLORS = [
  '#6DB6FF',
  '#3299FF',
  '#0068FF',
  '#00D09E',
  '#F4A93B',
  '#E5484D',
  '#9B6BFF',
  '#2EC4B6',
];
