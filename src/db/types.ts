import type { CurrencyCode } from '../utils/format';

export type TxType = 'income' | 'expense';

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string;
  birthDate: string;
  avatarUri: string;
  currency: CurrencyCode;
  monthlyBudget: number;
  darkTheme: boolean;
  pushEnabled: boolean;
  biometricEnabled: boolean;
  createdAt: string;
}

export interface Category {
  id: number;
  name: string;
  type: TxType;
  icon: string;
  color: string;
}

export interface CategoryWithTotal extends Category {
  total: number;
  count: number;
}

export interface Transaction {
  id: number;
  categoryId: number;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  type: TxType;
  title: string;
  amount: number;
  note: string;
  date: string; // "YYYY-MM-DDTHH:MM"
}

export interface Totals {
  income: number;
  expense: number;
}

export interface SavingsGoal {
  id: number;
  name: string;
  icon: string;
  color: string;
  targetAmount: number;
  saved: number;
}

export interface SavingsDeposit {
  id: number;
  goalId: number;
  amount: number;
  date: string;
  note: string;
}
