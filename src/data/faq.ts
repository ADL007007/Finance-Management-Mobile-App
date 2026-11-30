export type HelpTopic = 'General' | 'Account' | 'Services';

export interface FaqEntry {
  id: string;
  topic: HelpTopic;
  question: string;
  answer: string;
  /** Слова, по которым чат поддержки находит ответ */
  keywords: string[];
}

export const FAQ_ITEMS: FaqEntry[] = [
  {
    id: 'use',
    topic: 'General',
    question: 'How to use FinWise?',
    answer:
      'Add every income and expense with the buttons on the Home screen. The balance, charts and budget update automatically. Use Categories to see where the money goes and Savings to put money aside for goals.',
    keywords: ['use', 'start', 'how', 'begin'],
  },
  {
    id: 'cost',
    topic: 'General',
    question: 'How much does it cost to use FinWise?',
    answer: 'FinWise is free. There are no ads and no paid features.',
    keywords: ['cost', 'price', 'free', 'pay'],
  },
  {
    id: 'offline',
    topic: 'General',
    question: 'Can I use the app offline?',
    answer:
      'Yes. All data is stored in a database on your phone. Internet is needed only for exchange rates.',
    keywords: ['offline', 'internet', 'online', 'sync'],
  },
  {
    id: 'password',
    topic: 'Account',
    question: 'How can I reset my password if I forgot it?',
    answer:
      'On the login screen tap "Forgot Password?" and enter your email and date of birth. If you are logged in, change it in Profile → Settings → Password Settings.',
    keywords: ['password', 'forgot', 'reset', 'login'],
  },
  {
    id: 'security',
    topic: 'Account',
    question: 'Are there any privacy or data security measures in place?',
    answer:
      'Passwords and PIN are stored only as salted hashes, the session is kept in the secure storage of the phone, and login is locked for 30 seconds after 5 wrong attempts. You can also set a PIN and fingerprint in Profile → Security.',
    keywords: ['security', 'safe', 'privacy', 'pin', 'fingerprint', 'face'],
  },
  {
    id: 'delete',
    topic: 'Account',
    question: 'How can I delete my account?',
    answer: 'Open Profile → Settings → Delete Account and confirm with your password. All data will be deleted.',
    keywords: ['delete', 'remove', 'account'],
  },
  {
    id: 'budget',
    topic: 'Services',
    question: 'How do I set a monthly budget?',
    answer:
      'Open Profile → Settings → Monthly Budget. The progress bar at the top of the screens shows how much of it is spent.',
    keywords: ['budget', 'limit', 'month'],
  },
  {
    id: 'history',
    topic: 'Services',
    question: 'How do I access my expense history?',
    answer:
      'Open the Transactions tab. Tap Income or Expense to filter, or use Search to find by text, category and date.',
    keywords: ['history', 'search', 'find', 'transaction', 'expense', 'income'],
  },
  {
    id: 'currency',
    topic: 'Services',
    question: 'Can I change the currency?',
    answer:
      'Yes, in Profile → Settings → Currency (KZT, USD, EUR, RUB). Live exchange rates and a converter are in Profile → Exchange Rates.',
    keywords: ['currency', 'tenge', 'kzt', 'dollar', 'rate', 'exchange'],
  },
];

/** Простейший поиск ответа по ключевым словам — для чата поддержки */
export function findAnswer(question: string): FaqEntry | null {
  const words = question.toLowerCase().split(/[^a-zа-яё0-9]+/i).filter(Boolean);
  let best: FaqEntry | null = null;
  let bestScore = 0;
  for (const item of FAQ_ITEMS) {
    const score = item.keywords.filter((k) => words.some((w) => w.startsWith(k))).length;
    if (score > bestScore) {
      best = item;
      bestScore = score;
    }
  }
  return best;
}
