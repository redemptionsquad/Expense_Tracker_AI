# ExpenseAI Mobile (Expo)

Production-oriented Android-first Expo app for Expense Tracker AI. Shares the same backend as the web app. Auth uses Bearer JWT (`Authorization` + `X-Client: mobile`).

## Quick start (dev)

```bash
cd mobile
npm install
npx expo start
```

Backend must be running on port 8000. For a **physical phone**, set:

```bash
# mobile/.env
EXPO_PUBLIC_API_URL=http://YOUR_LAN_IP:8000/api
```

and backend `HOST=0.0.0.0`.

Android emulator default: `http://10.0.2.2:8000/api`.

## Production / Play Store checklist

| Item | Status / action |
|------|-----------------|
| HTTPS public API | Set `EXPO_PUBLIC_API_URL=https://api.yourdomain.com/api` in EAS secrets |
| `APP_ENV=production` | Set by `eas.json` production profile (disables cleartext HTTP) |
| Privacy policy URL | `EXPO_PUBLIC_PRIVACY_URL=https://yourdomain.com/privacy` |
| EAS project | `npx eas init` then set `EAS_PROJECT_ID` |
| App icons | Replace teal placeholders in `assets/` with brand art |
| Play Data Safety | Disclose financial data + optional AI processing |
| Closed testing | Real bank PDFs on real devices before production rollout |
| MongoDB + parser hosted | Same stack as web production |

### Build AAB

```bash
npx eas-cli login
# Set secrets in Expo dashboard or:
# eas secret:create --name EXPO_PUBLIC_API_URL --value https://api.yourdomain.com/api
npx eas build -p android --profile production
```

## App structure

```
mobile/
  App.js                 navigation shell + production config gate
  app.config.js          env-aware Expo config
  eas.json               EAS build profiles
  src/
    api.js               timed fetch, Bearer auth, 401 handling
    AuthContext.js       session + secure token store
    config.js            HTTPS production guards
    theme.js             Ledger design tokens (matches web)
    components/ui.js     shared Button/Card/Field
    screens/             Overview, Ledger, Import, Settings
```

## Features

- Easy home flow: **Import → Compare → Save tips**
- **Insights** tab: side-by-side month compare + rupee save suggestions
- Push reminders (weekly check-in + monthly compare nudge)
- Ledger with tap-to-recategorize (learns on backend)
- Statement import (PDF/CSV/Excel + optional password)
- Settings: reminders, AI toggle, CSV export, password, delete account, privacy

## Production issues already cleared in code

1. **Cleartext HTTP blocked in production builds** (`usesCleartextTraffic: false` when `APP_ENV=production`).
2. **Localhost API refused in production** (`config.js` throws; `ConfigGate` shows a fatal screen).
3. **PDF password 401 no longer logs the user out** (distinguished from session expiry).
4. **Request timeouts** (45s normal, 120s upload) with readable offline errors.
5. **Session expiry** clears Secure Store token automatically.
6. **Ledger FlatList** virtualized (`removeClippedSubviews`, windowing) for large histories.
