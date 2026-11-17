# Expense Manager

A personal expense tracker for iOS and Android, built with Expo and React Native. All data stays on the device; there is no account and no server.

## Features

- **Transactions:** add, edit and delete expenses and income with a category, note and date.
- **Repeating transactions:** rent, salary or subscriptions are added again every week, month or year.
- **Categories:** separate expense and income categories with a custom name, colour and icon.
- **Budgets:** an overall monthly budget and a monthly limit per expense category.
- **Reports:** spending per week, month or year, with earlier periods, a trend chart and a category breakdown.
- **Notifications:** a daily reminder at a time you choose, and alerts at 80% and 100% of a budget.
- **Data:** CSV export, plus a full backup to a JSON file and restore from it.
- **App lock:** Face ID, fingerprint or device passcode when the app opens.
- **Languages:** English and Arabic (right-to-left), with light and dark themes.

## Requirements

- Node.js 20 or newer
- Xcode (iOS) or Android Studio (Android)

The app uses native modules that are not part of Expo Go, so it needs a development build.

## Run it

```bash
npm install
npx expo run:ios       # or: npx expo run:android
```

That builds and installs the development build and starts the dev server. After the first build, `npx expo start` is enough until a native dependency or `app.json` changes.

The `ios/` and `android/` folders are generated from `app.json` and are not committed. Never edit them by hand; change `app.json` or a config plugin and run the build again.

## Checks

```bash
npx tsc --noEmit   # typecheck
npx expo lint      # lint
npm test           # unit tests (Jest)
```

End-to-end flows for [Maestro](https://maestro.mobile.dev) are in `.maestro/`. With the app installed on a booted simulator or emulator and the dev server running:

```bash
maestro test .maestro
```

The flows expect a fresh install in English and start with onboarding.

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

## Notes for development

- Amounts are stored as integers in minor units (cents). Only currencies with two decimal places are offered.
- Database changes go in a new entry at the end of `MIGRATIONS` in `src/db/database.ts`. Never edit an existing entry.
- Add dependencies with `npx expo install <package>` so the version matches the Expo SDK.
- The app identifier is `com.aragabz.pem` for both `ios.bundleIdentifier` and `android.package`. It is permanent once the app is published to a store.
