# Nekla

Nekla (نكلة, the old Egyptian small coin) is a private, offline expense tracker for iOS and Android. Log spending in a few taps, set budgets, and see where your money goes. Everything stays on your phone: no account, no server, no tracking.

A React Native port of the Nekla Android app, built with Expo, in English and Arabic (right-to-left), with light and dark themes.

<p align="center">
  <img src="docs/screenshots/dark-home.jpg" width="200" alt="Home screen: spending this month, budget progress, income, amount left to spend, account balances and recent transactions" />
  <img src="docs/screenshots/dark-add.jpg" width="200" alt="Add expense screen with an amount keypad, category picker and the account it was paid from" />
  <img src="docs/screenshots/dark-reports.jpg" width="200" alt="Reports screen with total spent, a six-month trend chart and a breakdown by category" />
  <img src="docs/screenshots/dark-budgets.jpg" width="200" alt="Budgets screen with the All spending card and category budgets, one of them over its limit" />
</p>

## Features

- **Fast entry:** a large keypad, one-tap categories, the account it was paid from, an optional note and date.
- **Accounts:** cash, bank cards, InstaPay and mobile wallets, each with its own balance. Archive old ones, or leave savings out of the total.
- **Transfers:** move money between accounts. A transfer fee is saved as a Bills expense.
- **Expenses and income:** a detail page for every transaction, then month-by-month history with search (Arabic spelling variants included), a category filter and daily totals.
- **Repeating transactions:** rent, salary or subscriptions are added again every week, month or year.
- **Budgets:** one overall monthly budget, plus a limit for each expense category, with alerts you can turn off per budget.
- **Reports:** spending per week, month or year compared with the period before, a trend chart, a breakdown by category, a Year in review, and a PDF report.
- **Your own categories:** separate expense and income categories with a custom name, colour and icon.
- **Reminders and alerts:** a daily reminder at a time you choose (skipped on days you already logged something), and alerts at 80% and 100% of a budget, once a month each.
- **Your data:** CSV export, a full backup to a JSON file that you can restore later, and Delete all data.
- **App lock:** Face ID, fingerprint or the device passcode when the app opens.
- **Two languages:** English and Arabic, with a fully mirrored right-to-left layout and optional Arabic-Indic digits.

## Screenshots

### Light theme

<p>
  <img src="docs/screenshots/light-home.jpg" width="200" alt="Home screen in the light theme" />
  <img src="docs/screenshots/light-add.jpg" width="200" alt="Add expense screen in the light theme" />
  <img src="docs/screenshots/light-reports.jpg" width="200" alt="Reports screen in the light theme" />
</p>

### Arabic (right-to-left)

<p>
  <img src="docs/screenshots/arabic-home.jpg" width="200" alt="Home screen in Arabic with a mirrored layout" />
  <img src="docs/screenshots/arabic-add.jpg" width="200" alt="Add expense screen in Arabic" />
  <img src="docs/screenshots/arabic-activity.jpg" width="200" alt="Transactions screen in Arabic with filter chips" />
</p>

### Accounts, transfers and Year in review

<p>
  <img src="docs/screenshots/dark-accounts.jpg" width="200" alt="Accounts screen with the total balance, each account and a recent transfer with its fee" />
  <img src="docs/screenshots/dark-transfer.jpg" width="200" alt="Transfer screen moving money from Cash to the bank card" />
  <img src="docs/screenshots/dark-year.jpg" width="200" alt="Year in review with spending, income, savings and a bar for each month" />
</p>

### Onboarding, transactions and settings

<p>
  <img src="docs/screenshots/dark-welcome.jpg" width="200" alt="Welcome screen with language choice" />
  <img src="docs/screenshots/dark-currency.jpg" width="200" alt="Choose your currency during onboarding" />
  <img src="docs/screenshots/dark-activity.jpg" width="200" alt="Transactions screen with search, month and filters" />
</p>
<p>
  <img src="docs/screenshots/dark-settings.jpg" width="200" alt="Settings screen" />
  <img src="docs/screenshots/dark-edit-category.jpg" width="200" alt="Edit category screen with colour and icon choices" />
</p>

## Tech stack

| Area | Choice |
| --- | --- |
| Framework | [Expo](https://expo.dev) SDK 58, React Native 0.88, React 19, TypeScript |
| Navigation | Expo Router (file-based routes) |
| Storage | `expo-sqlite` with versioned migrations |
| State | Zustand |
| Translations | i18next and react-i18next |
| Device features | `expo-notifications`, `expo-local-authentication`, `expo-document-picker`, `expo-sharing` |
| Tests | Jest unit tests and [Maestro](https://maestro.mobile.dev) end-to-end flows |

### Design choices

- **Local first.** SQLite is the single source of truth, and a Zustand store mirrors it for the UI. Nothing leaves the device unless you export or back up.
- **Money as integers.** Amounts are stored in minor units (cents), so totals never drift from floating-point rounding.
- **One primary colour.** `#BFFA00` is only ever used as a fill with dark content on top, which keeps text readable in both themes. All colours come from tokens in `src/theme/tokens.ts`.
- **Right-to-left built in.** Layouts use start/end instead of left/right, so Arabic mirrors without separate screens. Amounts stay left-to-right, with Western digits unless Arabic-Indic digits are chosen in Settings.

## Getting started

Requirements:

- Node.js 20 or newer
- Xcode (iOS) or Android Studio (Android)

The app uses native modules that are not part of Expo Go, so it runs as a development build:

```bash
npm install
npx expo run:ios       # or: npx expo run:android
```

That builds and installs the app and starts the dev server. After the first build, `npx expo start` is enough until a native dependency or `app.json` changes.

The `ios/` and `android/` folders are generated from `app.json` and are not committed. Don't edit them by hand; change `app.json` or a config plugin and build again.

## Checks

```bash
npx tsc --noEmit   # typecheck
npx expo lint      # lint
npm test           # unit tests
```

The Maestro flows in `.maestro/` cover onboarding, transactions, repeating transactions, reports, budgets and settings. With the app installed on a booted simulator or emulator and the dev server running:

```bash
maestro test .maestro
```

The flows expect a fresh install in English. They share data, so `.maestro/config.yaml` runs them in order.

## Project layout

| Path | Contents |
| --- | --- |
| `src/app/` | Screens (Expo Router). Every file is a route. |
| `src/components/` | Shared UI components. |
| `src/db/` | SQLite schema, migrations and queries. |
| `src/stores/` | Zustand stores: `data` mirrors the database, `settings` holds preferences. |
| `src/lib/` | Logic without UI: dates, formatting, statistics, repeats, backup, notifications. |
| `src/i18n/` | English and Arabic strings. Both files must have the same keys. |
| `src/theme/` | Colours, sizes and fonts. |
| `docs/screenshots/` | The images in this README. |

## Contributing

Issues and pull requests are welcome. Before opening a pull request, please run the checks above.

- Add dependencies with `npx expo install <package>` so the version matches the Expo SDK.
- Database changes go in a new entry at the end of `MIGRATIONS` in `src/db/database.ts`. Never edit an existing entry.
- Every new piece of text needs an entry in both `src/i18n/locales/en.json` and `ar.json`.
- Use colours from `src/theme/tokens.ts`, never hardcoded values.

The app identifier is `com.aragabz.neklarn` for both iOS and Android. If you publish your own build, change it in `app.json`.

## License

[MIT](LICENSE) © 2026 Ahmed Ragab
