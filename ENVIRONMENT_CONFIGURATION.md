# Environment Configuration

This document describes every configuration input the application needs, how each variable is loaded and exposed, which files are committed, and how to diagnose configuration errors. Real secret values are intentionally not reproduced here; placeholders are shown instead.

## 1. Configuration Files

| File | Committed? | Purpose |
| --- | --- | --- |
| `.env` | No (ignored) | Local values for the five `VITE_FIREBASE_*` variables used by Vite in development and at build time, and loaded by `npm run seed` for its Firebase config. |
| `.env.example` | Yes | Template with the five `VITE_FIREBASE_*` variables plus commented instructions for `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`. |
| `.env.seed` (optional) | No (ignored) | Optional file read by `scripts/seedJobs.mjs` for `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`. Not part of the app build. |
| `firebase.json` | Yes | Hosting configuration (`public: "dist"`, `predeploy: ["npm run build"]`, ignore list, SPA rewrite `** → /index.html`) and Firestore rules configuration (array with `"database": "default"`, `"rules": "firestore.rules"`). |
| `.firebaserc` | Yes | Maps the `default` Firebase project alias to `nimcos-recruitment` so `firebase deploy` targets the right project without `--project`. |
| `firestore.rules` | Yes | Security rules deployed to the Firestore database `default`. |
| `vite.config.js` | Yes | Only registers `@vitejs/plugin-react`. It does **not** set `envPrefix`, `define`, aliases or proxies, so Vite's default behaviour applies. |
| `package.json` | Yes | Scripts that invoke `vite` (which loads `.env` for `VITE_*` variables) and `node --env-file=.env scripts/seedJobs.mjs` (which loads `.env` into `process.env`). |
| `.gitignore` | Yes | Ensures `.env`, `.env.local`, `.env.*.local` and `.env.seed` are never committed. |

## 2. Environment Variables

### 2.1 Application Variables (Vite)

These are read in `src/firebase/config.js`. Vite only exposes variables prefixed with `VITE_` to browser code (`import.meta.env.VITE_*`), and it inlines their values into the production bundle at build time.

| Variable | Required | Scope | Used by | Purpose | Example placeholder |
| --- | --- | --- | --- | --- | --- |
| `VITE_FIREBASE_API_KEY` | Yes | Browser (public) | `src/firebase/config.js`, `scripts/seedJobs.mjs` | Firebase Web API key for the project. | `<firebase-web-api-key>` |
| `VITE_FIREBASE_AUTH_DOMAIN` | Yes | Browser (public) | same | Auth domain, typically `<project-id>.firebaseapp.com`. | `nimcos-recruitment.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | Yes | Browser (public) | same | Firebase project ID. | `nimcos-recruitment` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Yes | Browser (public) | same | Sender ID from the Firebase web app configuration. | `<messaging-sender-id>` |
| `VITE_FIREBASE_APP_ID` | Yes | Browser (public) | same | Firebase web app ID. | `<firebase-app-id>` |

Example `.env` (placeholders only):

```dotenv
# Firebase web app settings (Vite only exposes variables that start with VITE_)
# Get these from: Firebase Console > Project settings > General > Your apps > Web app
VITE_FIREBASE_API_KEY=<firebase-web-api-key>
VITE_FIREBASE_AUTH_DOMAIN=nimcos-recruitment.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=nimcos-recruitment
VITE_FIREBASE_MESSAGING_SENDER_ID=<messaging-sender-id>
VITE_FIREBASE_APP_ID=<firebase-app-id>
```

Notes:

- All five values are required by `src/firebase/config.js` and by `scripts/seedJobs.mjs`; the seed script exits with a list of missing keys if any is empty.
- These values are **not secrets** in the traditional sense — any web app must send them to the browser. They are inlined into `dist/` by `vite build`. Access control is enforced by `firestore.rules`, not by hiding these values. Never put the admin seed password or any private server key into a `VITE_*` variable.
- `.env` is loaded by Vite automatically when running `npm run dev`, `npm run build` and `npm run preview`. Restart the dev server after changing values, and re-run the build after changing values for production.

<a id="seed-credentials"></a>

### 2.2 Seed Script Variables (Node only)

`scripts/seedJobs.mjs` runs in Node, not in the browser. It reads the five `VITE_FIREBASE_*` values from `process.env` (loaded from `.env` by `node --env-file=.env`) and requires two additional variables for admin sign-in:

| Variable | Required for seed | Scope | Purpose | Example placeholder |
| --- | --- | --- | --- | --- |
| `SEED_ADMIN_EMAIL` | Yes | Node process only | Email of an Auth user that has an `admins/{uid}` document. | `admin@example.com` |
| `SEED_ADMIN_PASSWORD` | Yes | Node process only | Password for that admin account. | `<admin-password>` |

These are **not** `VITE_` variables and must not be stored in `.env` as `VITE_*` values. Use one of:

```powershell
# Option 1a (PowerShell, current session only)
$env:SEED_ADMIN_EMAIL="admin@example.com"; $env:SEED_ADMIN_PASSWORD="<admin-password>"; npm run seed

# Option 1b (macOS / Linux)
SEED_ADMIN_EMAIL="admin@example.com" SEED_ADMIN_PASSWORD="<admin-password>" npm run seed

# Option 1c (Command Prompt)
set SEED_ADMIN_EMAIL=admin@example.com && set SEED_ADMIN_PASSWORD=<admin-password> && npm run seed
```

```dotenv
# Option 2: .env.seed in the project root (ignored by git)
SEED_ADMIN_EMAIL=admin@example.com
SEED_ADMIN_PASSWORD=<admin-password>
```

Then run `npm run seed`.

Credential resolution order in `scripts/seedJobs.mjs`:

1. `npm run seed` starts Node with `--env-file=.env`, which loads the five `VITE_FIREBASE_*` values into `process.env` (variables already present in the environment take precedence over the file).
2. If `.env.seed` exists in the current working directory, the script calls `process.loadEnvFile('.env.seed')`, adding `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` to `process.env` (existing process environment variables are not overwritten).
3. The script trims and lowercases `SEED_ADMIN_EMAIL`, then signs in with the Firebase Auth REST-backed SDK.

### 2.3 Variable Summary Matrix

| Variable | `.env` | `.env.seed` | Browser bundle | Node seed script |
| --- | --- | --- | --- | --- |
| `VITE_FIREBASE_API_KEY` | Required | No | Inlined by Vite | Read via process env |
| `VITE_FIREBASE_AUTH_DOMAIN` | Required | No | Inlined by Vite | Read via process env |
| `VITE_FIREBASE_PROJECT_ID` | Required | No | Inlined by Vite | Read via process env |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Required | No | Inlined by Vite | Read via process env |
| `VITE_FIREBASE_APP_ID` | Required | No | Inlined by Vite | Read via process env |
| `SEED_ADMIN_EMAIL` | No | Optional | Never | Required (env or `.env.seed`) |
| `SEED_ADMIN_PASSWORD` | No | Optional | Never | Required (env or `.env.seed`) |

## 3. Firebase Project Configuration

### 3.1 Firebase Console Settings

| Setting | Required value/state | Notes |
| --- | --- | --- |
| Project ID | `nimcos-recruitment` (or your own project, then update `.firebaserc` and `.env`) | `.firebaserc` maps `default` to `nimcos-recruitment`. |
| Web app registration | One web app with its SDK config copied into `.env` | Firebase Console → Project settings → General → Your apps. |
| Authentication provider | Email/Password enabled | Authentication → Sign-in method. No other provider is used. |
| Authorized domains | `localhost`, `nimcos-recruitment.firebaseapp.com`, `nimcos-recruitment.web.app` (Firebase default) plus any custom domain added later | Needed for Auth to work on the origins you serve from. |
| Cloud Firestore | Database created with **database ID `default`** (Enterprise edition / Firestore Native) | The console shows the database edition and ID. The app calls `getFirestore(app, 'default')`, the seed script does the same, and `firebase.json` targets `"database": "default"`. The built-in `(default)` ID is **not** used by this codebase. |
| Firestore rules | `firestore.rules` published to database `default` | Deploy with the CLI (section 4) or paste into the console Rules editor. |
| Admin accounts | At least one Auth user with an `admins/{uid}` document | Created manually; see [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md#4-create-an-admin-account). |
| Hosting | Site from project `nimcos-recruitment` | `firebase.json` public directory `dist`, SPA rewrite. |

### 3.2 `firebase.json`

```json
{
  "hosting": {
    "public": "dist",
    "predeploy": ["npm run build"],
    "ignore": ["firebase.json", "**/.*", "**/node_modules/**"],
    "rewrites": [
      {
        "source": "**",
        "destination": "/index.html"
      }
    ]
  },
  "firestore": [
    {
      "database": "default",
      "rules": "firestore.rules"
    }
  ]
}
```

Key points:

- `predeploy` runs `npm run build` before deploying Hosting. Deploying only Firestore (`--only firestore`) does not trigger the hosting predeploy because Hosting is not part of that deploy. In this project's workflow, rules are deployed with `npx --yes firebase-tools deploy --only firestore --project nimcos-recruitment` and Hosting with `npm run deploy` or `--only hosting`.
- The `firestore` config is an **array** because the target database ID is `default`; a single-object form assumes `(default)`.
- The rewrite sends every URL to `/index.html`, which is required for React Router deep links on Hosting.

### 3.3 `.firebaserc`

```json
{
  "projects": {
    "default": "nimcos-recruitment"
  }
}
```

## 4. Deploying Rules and Hosting Configuration

```bash
# One-time interactive login (opens a browser)
npx --yes firebase-tools login

# Publish firestore.rules to database "default" in project nimcos-recruitment
npx --yes firebase-tools deploy --only firestore --project nimcos-recruitment

# Deploy Hosting (runs `npm run build` first via predeploy) and any other configured targets
npm run deploy
```

If you are using a different Firebase project, replace `nimcos-recruitment` in `.firebaserc` and/or pass `--project <your-project-id>`.

## 5. Environment Behaviour in Each Mode

| Mode | Command | Where env comes from | Notes |
| --- | --- | --- | --- |
| Development | `npm run dev` | Vite loads `.env` (and other Vite env files such as `.env.local`) from the project root | Only `VITE_*` variables reach `import.meta.env`; restart after editing `.env`. Dev server runs on `http://localhost:5173`. |
| Production build | `npm run build` | Same `.env` read at build time | `VITE_*` values are statically replaced in the bundle. Changing env requires rebuilding and redeploying. |
| Preview | `npm run preview` | Serves the existing `dist/` | Env is whatever was baked in at build time. |
| Seed | `npm run seed` | `.env` (via `--env-file`), `.env.seed` if present, plus process env for seed credentials | Node-only; nothing is exposed to the browser. |
| Hosting | `npm run deploy` | Predeploy runs `npm run build` in the developer machine environment | The Firebase CLI uses its own stored login; no env variable is needed for the project alias because `.firebaserc` sets it. |

There are no separate `.env.development` / `.env.production` files and no runtime configuration endpoint; a single `.env` is used for both development and production builds.

## 6. Security Handling

- `.env`, `.env.local`, `.env.*.local` and `.env.seed` are listed in `.gitignore`; `.env.example` is the only env file that should be committed.
- Do not put real credentials in `.env.example`, README files or documentation.
- The Firebase web config is client-side by design. Protect data with `firestore.rules`; optionally restrict the API key in Google Cloud Console (API restrictions: Identity Toolkit + Cloud Firestore API) and enable App Check in the future (not currently implemented).
- Treat `SEED_ADMIN_PASSWORD` as sensitive: it grants admin access through the Auth account. Prefer entering it in the terminal per session rather than saving it in `.env.seed`.
- The Firebase CLI stores your deploy login in your user profile (outside the repository), not in project files.

## 7. Verification Checklist

| Check | Command / action | Expected |
| --- | --- | --- |
| Dependencies installed | `npm install` | Completes without errors. |
| Env file present and complete | Confirm `.env` has all five `VITE_FIREBASE_*` keys with values | `src/firebase/config.js` initializes without errors. |
| Dev server starts | `npm run dev` | Opens `http://localhost:5173`; Home loads jobs without an API-key error. |
| Production build succeeds | `npm run build` | `dist/` generated. |
| Rules deployed | `npx --yes firebase-tools deploy --only firestore --project nimcos-recruitment` | CLI reports the rules release succeeded. |
| Admin login works | Visit `/admin/login` with the admin account | Redirects to `/admin` with "Admin login successful." |
| Seed works | `SEED_ADMIN_EMAIL=… SEED_ADMIN_PASSWORD=… npm run seed` | Prints created/skipped jobs and "Done". |

## 8. Configuration Troubleshooting

| Symptom / message | Likely cause | Fix |
| --- | --- | --- |
| "Firebase is not configured correctly. Check the settings in your .env file and restart the app." (`auth/api-key…` code) | Missing or wrong `VITE_FIREBASE_API_KEY`, or dev server not restarted after editing `.env` | Fill all five `VITE_*` values from the Firebase console and restart `npm run dev`. |
| "Firebase Authentication is not set up correctly. Check the Firebase console and your .env file." (`auth/invalid-api-key`, `auth/configuration-not-found`) | Wrong project values or Auth not initialised for the project | Re-copy the web app config; confirm the project exists. |
| "Email/password sign-in is not enabled for this project. Enable it in the Firebase console." (`auth/operation-not-allowed`) | Email/Password provider disabled | Enable it in Authentication → Sign-in method. |
| "Cloud Firestore is not set up for this project yet. Create the Firestore database in the Firebase console and publish firestore.rules, then try again." (`not-found`) | Firestore database missing, or the code targets a database ID that does not exist | Create the Firestore database with ID `default` (Enterprise edition) or align `getFirestore(app, 'default')`, `scripts/seedJobs.mjs` and `firebase.json` with your actual database ID. |
| "You do not have permission to perform this action. Admin access is required." / `permission-denied` errors | Rules not published, user lacks `admins/{uid}`, or the database ID in `firebase.json` does not match the one used by the app | Deploy `firestore.rules` to database `default`; verify the `admins/{uid}` document exists. |
| "Access denied. This account is not an administrator." | Auth login succeeded but `admins/{uid}` document is missing | Create the document; use the exact Auth UID. |
| Seed prints "Firebase settings are missing from .env: …" | Running `node scripts/seedJobs.mjs` directly without `--env-file=.env`, or `.env` lacks keys | Run `npm run seed` or provide the variables. |
| Seed prints "Admin credentials are required…" | `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` not set | Set them in the terminal or `.env.seed` (section 2.2). |
| Seed prints "… is not an administrator: Firestore has no admins/{uid} document." | The seed account is not registered as admin | Create `admins/{uid}` and re-run. |
| Seed prints "The Firebase settings in .env are not valid…" | Wrong API key/project in `.env` | Re-copy values from the console. |
| "Network error. Check your internet connection and try again." | Offline, blocked network, or Firebase unreachable | Check connectivity and retry. |
| Admin login shows a generic message after signing in | `admins/{uid}` read failed (for example rules not deployed) | Check the browser console log "Admin check failed" and deploy the rules. |
| Deep link 404 after deploying Hosting | SPA rewrite missing | Ensure `firebase.json` contains the `** → /index.html` rewrite and redeploy Hosting. |

## 9. Related Documents

- [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) — step-by-step Firebase setup and deployment.
- [AUTHENTICATION_AND_SECURITY.md](./AUTHENTICATION_AND_SECURITY.md) — how the config values and rules protect data.
- [DEVELOPER_GUIDE.md](./DEVELOPER_GUIDE.md) — day-to-day development setup.
- [TECH_STACK.md](./TECH_STACK.md) — tool and runtime versions.
