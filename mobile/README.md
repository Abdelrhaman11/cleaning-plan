# Cleaning Plan — Staff Mobile App (Expo + React Native + TypeScript)

Expo SDK 58 · React Native 0.88 · TypeScript · React Navigation · axios · Expo SecureStore

> **Status: phase 1 of 2** — project setup, API layer with refresh-token handling, SecureStore session, Auth screens
> (Login, Register, Forgot/Reset password), route guard and the 3-tab shell. Rooms list, QR scan, offline queue and
> scan history are built in phase 2 (`features/rooms`, `features/qr-scan`, `features/scan-history`).

## Run it

Requires Node.js ≥ 20, the backend running, and the **Expo Go** app (or an Android/iOS emulator).

```bash
npm install
cp .env.example .env        # already present; set the backend URL (see below)
npx expo start              # scan the QR with Expo Go, or press a / i for an emulator
```

### Backend URL (`.env`)

`EXPO_PUBLIC_API_BASE_URL` (the default backend port is 3000):

| Where the app runs | Value |
|---|---|
| iOS simulator | `http://localhost:3000` |
| Android emulator | `http://10.0.2.2:3000` (also the automatic default on Android if the variable is empty) |
| Physical phone (Expo Go) | `http://<your-computer-LAN-IP>:3000` — phone and computer on the same Wi-Fi |

Restart `expo start` after changing `.env`. Only public values belong there (it is bundled into the app).
The backend's `CORS_ORIGINS` does not affect native apps.

Scripts: `npm run typecheck` · `npm test` (refresh-token flow against a mock backend) · `npx expo start`.

## Structure

```
App.tsx  index.ts  app.json  babel.config.js  tsconfig.json  .env  .env.example  .gitignore
src/
  config/env.ts                  API base URL from EXPO_PUBLIC_API_BASE_URL
  theme/tokens.ts                colors (light/dark, same teal brand as the dashboard), spacing, radius, font sizes
  types/api.ts                   every backend payload / response type
  services/                      api.service.ts  (ApiServices class: axios + refresh token + all endpoints)
                                 token.store.ts  (Expo SecureStore)   index.ts (apiServices instance)
  context/                       AuthContext · ThemeContext · ToastContext   (SyncContext arrives in phase 2)
  navigation/                    RootNavigator (the guard) · AuthNavigator · AppNavigator (bottom tabs) · types
  components/                    Button, TextField, PasswordInput (eye toggle), Screen, Skeleton, States (Empty/Error),
                                 PendingSyncBadge, FormError, AuthHeader
  helpers/                       errors.ts  (+ room status, date/time and offline queue helpers in phase 2)
  features/
    auth/        screens + validation
    rooms/       phase 2        qr-scan/  phase 2        scan-history/  phase 2
    profile/     Profile screen (user info, dark mode, sign out)
```

## Auth, tokens and the route guard

* `ApiServices` mirrors the dashboard class: `setToken`, base URL from env, one axios instance with interceptors, and all
  endpoints (auth, `/rooms/my`, `/scans`, `/scans/sync`, `/scans/:id/photo`, `/scans/my`).
* **Refresh token**: adds `Authorization: Bearer …`; refreshes **proactively** 30 s before expiry; on a `401` performs **one**
  `POST /auth/refresh` (single-flight: parallel requests share it), stores the rotated pair and **retries the request once**.
  If the refresh token is rejected → SecureStore is wiped, a toast says the session expired and the app returns to Login
  (auto-logout). A network failure never logs the user out.
* **Logout** revokes the session on the server (`POST /auth/logout`) and always wipes SecureStore, even offline.
* **Storage**: access token, refresh token, expiry and the cached profile live only in **Expo SecureStore** (Keychain / Keystore).
* **Start-up**: the saved session is verified with `GET /auth/me`; with no connection the cached profile is used so staff can still open the app and scan offline.
* **Guard**: `RootNavigator` renders the *Auth* stack or the *App* tabs depending on the verified session, so protected screens
  cannot be opened without a token and a signed-in user can never navigate back to Login/Register.
* **Errors** use the backend shape `{ statusCode, error, message }` (`ApiError`); `statusCode 0` = no network. 4xx messages are shown,
  5xx/unknown errors become a generic message.
* **Forgot password**: `POST /auth/forgot-password` (Supabase emails a numeric code; max 3/hour per address), then
  `POST /auth/reset-password` with email + code + new password. All sessions are revoked on the server after a reset.
  Configure the Supabase "Reset password" email template to show `{{ .Token }}` (see the backend README).
* **Register**: `POST /auth/register`; the account must be confirmed through the email link before the first login.

## Notes

* Sign in with an account created through Register (confirm the email first) or a seeded one from the backend (`npm run seed`):
  `sara.staff@example.com / Staff#12345`.
