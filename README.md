# FinWise: Personal Finance Manager

A mobile app for tracking income and expenses, planning a monthly budget and saving for goals.
It is built with **React Native + Expo**, **TypeScript** and a local **SQLite** database.

<p>
  <img src="docs/screenshots/home.jpg" width="200" alt="Home" />
  <img src="docs/screenshots/transactions.jpg" width="200" alt="Transactions" />
  <img src="docs/screenshots/analysis.jpg" width="200" alt="Analysis" />
  <img src="docs/screenshots/categories.jpg" width="200" alt="Categories" />
</p>
<p>
  <img src="docs/screenshots/savings.jpg" width="200" alt="Savings goal" />
  <img src="docs/screenshots/add.jpg" width="200" alt="Add expense with validation" />
  <img src="docs/screenshots/pin.jpg" width="200" alt="PIN lock" />
  <img src="docs/screenshots/dark.jpg" width="200" alt="Dark theme" />
</p>

## Features

- **Accounts**: sign up, log in, password recovery, change password, delete account
- **Transactions**: add, edit and delete income and expenses. Each one has a category, date, time and note.
- **Balance and budget**: the balance is calculated from real data. You can set a monthly limit, and a progress bar warns you at 80% and 100%.
- **Analysis**: an income/expense chart (day / week / month / year) and a breakdown of expenses by category
- **Categories**: 11 default categories, plus your own with an icon and colour
- **Savings goals**: put money aside and see the progress. Saved money is not counted in the available balance.
- **Calendar and search**: transactions by day; search by text, type, category and date range
- **Exchange rates**: live rates (KZT, USD, EUR, RUB and more) and a converter
- **Notifications** built from your data: budget warnings, large transactions and reached goals
- **Security**: PIN lock, fingerprint / Face ID, and login lockout after 5 wrong attempts
- **Two languages**: Russian and English. You can switch on the first screen or in Settings, and the choice is saved.
- **Dark theme**, a choice of currency (₸, $, €, ₽), FAQ and a support chat bot

## Security

| What | How |
|---|---|
| Passwords and PIN | Never stored in plain text. They are hashed with SHA-256, a random 16-byte salt and 1000 iterations (key stretching). |
| Session and PIN hash | Stored in `expo-secure-store` (iOS Keychain / Android Keystore) |
| Brute force | After 5 wrong attempts, login, PIN entry and password reset are locked for 30 s |
| User enumeration | The same message is shown for "no such email" and "wrong password" |
| SQL injection | All values are passed as query parameters. Column names come only from a whitelist. |
| Data isolation | Every query filters by `user_id`, so one user can't read or change another user's data (covered by tests) |
| Timing attacks | Hashes are compared in constant time |

> This is a local, offline app. In a production app with a server, passwords would be checked on the backend with bcrypt or argon2.

## Database

```
users ──< categories ──< transactions
  │
  └──< savings_goals ──< savings_deposits
```

- The schema is in [`src/db/schema.ts`](src/db/schema.ts). Migrations are versioned with `PRAGMA user_version`, so updating the app keeps user data.
- Constraints: `CHECK (amount > 0)`, `UNIQUE (user_id, type, name)` for categories, and foreign keys with `ON DELETE CASCADE`.
- Indexes: `(user_id, date)` for fast period queries
- Queries live in [`src/db/finance.ts`](src/db/finance.ts) and [`src/db/users.ts`](src/db/users.ts). Totals use `SUM(CASE …)`, `LEFT JOIN` and `GROUP BY`.

## Project structure

```
src/
  app/          routes (Expo Router); access is guarded with Stack.Protected
  screens/      screens
  components/   shared UI: Screen layout, buttons, inputs, chart, PIN pad, bottom navigation
  context/      AppContext: current user, login/logout, theme, data refresh
  db/           SQLite schema, migrations and queries
  hooks/        useDbQuery: loads data and reloads it after changes
  i18n/         translations (t() function, Russian dictionary)
  services/     security (hashing, PIN, biometrics), exchange rates API
  utils/        money/date formatting, periods for charts
  theme/        light and dark palettes
tests/          database tests (Node.js built-in node:sqlite)
```

## Run

Requirements: Node.js 22.13+ and the **Expo Go** app on your phone (or an Android/iOS emulator).

```bash
npm install
npm start          # scan the QR code with Expo Go
npm run android    # or open in an Android emulator
npm run web        # browser version
```

> Fingerprint / Face ID does not work in Expo Go on iOS. You need a development build for it: `npx expo run:ios`.

### Checks

```bash
npm run typecheck  # TypeScript
npm test           # database tests
```

## Tech stack

Expo SDK 58 · React Native 0.88 · React 19 · TypeScript · Expo Router · expo-sqlite · expo-secure-store · expo-local-authentication · expo-crypto · expo-image-picker

---

## Кратко на русском

FinWise - мобильное приложение для учёта личных финансов: доходы и расходы, бюджет на месяц, цели накопления, аналитика и курсы валют. Интерфейс на русском и английском, язык переключается в настройках.
Данные хранятся в SQLite на телефоне. Пароль и PIN хранятся только в виде хеша с солью.

Запуск: `npm install`, затем `npm start`, затем отсканировать QR-код в приложении Expo Go.

Project documentation updated