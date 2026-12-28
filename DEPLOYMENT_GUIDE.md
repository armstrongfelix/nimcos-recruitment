# Deployment Guide

This guide covers deploying the NIMCOS Staff Recruitment Portal to Firebase: creating the Firebase project and database, creating an admin account, configuring environment variables, publishing Firestore security rules, building and deploying the React app to Firebase Hosting, verifying the deployment and troubleshooting. Reference values and file contents are in [ENVIRONMENT_CONFIGURATION.md](./ENVIRONMENT_CONFIGURATION.md); the rules themselves are in [AUTHENTICATION_AND_SECURITY.md](./AUTHENTICATION_AND_SECURITY.md).

## 1. Deployment Overview

The application is a static single-page app built by Vite and served by Firebase Hosting. It talks directly to Firebase Authentication and Cloud Firestore from the browser. There are no Cloud Functions, no Cloud Storage bucket usage and no server tier to deploy.

```mermaid
flowchart LR
  DEV["Developer machine<br/>npm run build"] -->|"uploads dist/ via Firebase CLI"| HOST["Firebase Hosting<br/>nimcos-recruitment.web.app<br/>rewrite ** → /index.html"]
  HOST -->|"serves HTML, CSS, JS"| BROWSER["Browser (SPA)"]
  BROWSER -->|"Email/Password sign-in"| AUTH["Firebase Authentication"]
  BROWSER -->|"authorised by firestore.rules"| DB[("Cloud Firestore<br/>database ID: default")]
  CLI["Firebase CLI<br/>firebase deploy"] -->|"--only firestore"| DB
  CLI -->|"hosting target"| HOST
```

Deployment targets in `firebase.json`:

| Target | Configuration | Deployed with |
| --- | --- | --- |
| Hosting | `public: "dist"`, `predeploy: ["npm run build"]`, SPA rewrite `**` → `/index.html`, ignore list | `npm run deploy` or `npx --yes firebase-tools deploy --only hosting` |
| Firestore rules | Array entry with `"database": "default"` and `"rules": "firestore.rules"` | `npx --yes firebase-tools deploy --only firestore --project nimcos-recruitment` |

Project alias: `.firebaserc` maps `default` to `nimcos-recruitment`. Hosting URLs after deployment: `https://nimcos-recruitment.web.app` and `https://nimcos-recruitment.firebaseapp.com`.

> Status note: the repository is fully configured for Hosting, but the site had not yet been published to Firebase Hosting when this documentation was written (rules were deployed and the app was run locally). Follow sections 2–8 for a first deployment, or section 10 for later releases.

## 2. Prerequisites

| Requirement | Details |
| --- | --- |
| Node.js and npm | Node 20.6+ is required for `npm run seed` (`node --env-file`); Node 20.19+ or 22 LTS recommended. Vite 5 needs Node 18+. |
| Dependencies | `npm install` in the project root |
| Firebase account | Access to the `nimcos-recruitment` project (or your own project) with permission to manage Authentication, Firestore and Hosting |
| Firebase CLI | Not installed as a dependency; invoked with `npx --yes firebase-tools`, or install globally with `npm install -g firebase-tools` |
| Firebase CLI login | Once per machine: `npx --yes firebase-tools login` (opens a browser) |
| Environment file | `.env` with the five `VITE_FIREBASE_*` values (section 5) |
| Production build | `npm run build` succeeds locally |

## 3. Firebase Project Setup

### 3.1 Choose or create the project

- To use the existing project, ask for access to **`nimcos-recruitment`** (project number `753434957881`). Nothing in `.firebaserc` or `.env` needs to change once you have access.
- To use your own project: create it in the [Firebase Console](https://console.firebase.google.com/), then update `.firebaserc` (`"default": "<your-project-id>"`) and replace all project-specific values in `.env`. Pass `--project <your-project-id>` to CLI commands when not relying on the alias.

### 3.2 Register a web app and copy the SDK config

1. Firebase Console → **Project settings** (gear icon) → **General** → **Your apps**.
2. Select the existing web app or click **Add app → Web** (nickname e.g. `NIMCOS Recruitment Portal`; Hosting setup can be skipped here).
3. Copy the `firebaseConfig` values and map them into `.env` (variable names in section 5). These values are public client identifiers; security is enforced by `firestore.rules`, not by hiding this config.

### 3.3 Enable Email/Password Authentication

1. Console → **Build → Authentication → Sign-in method**.
2. Enable **Email/Password** (the only provider used). Leave Email link and all federated providers disabled.

### 3.4 Create Cloud Firestore with database ID `default`

The codebase explicitly connects to a database whose ID is `default`:

- `src/firebase/config.js` calls `getFirestore(app, 'default')`
- `scripts/seedJobs.mjs` calls `getFirestore(app, 'default')`
- `firebase.json` targets `"database": "default"`

The Firebase default database is normally named `(default)`, which **this app does not use**. Create the database as follows:

1. Console → **Build → Firestore Database → Create database**.
2. Choose **Enterprise edition** and Native mode (the project's database was created this way), and set the **database ID** to `default`. Do not accept `(default)`.
3. Choose a location close to Nigeria; the location cannot be changed later.
4. Start in production (locked) mode; the real rules are published in section 6. If the console wizard does not allow choosing the database ID, create it with the Firebase CLI (`npx --yes firebase-tools firestore:databases:create --help` lists the current database ID, edition and location flags) or with `gcloud firestore databases create`.
5. Verify in Console → Firestore Database → the database selector shows database ID `default` and the rules editor is editing that same database.

> Deploying rules to a project that only has `(default)` fails or does not affect the database the app reads. Confirm the database ID first.

### 3.5 Authorized domains

Console → **Authentication → Settings → Authorized domains** should contain `localhost`, `nimcos-recruitment.firebaseapp.com` and `nimcos-recruitment.web.app` (Firebase default). Add any custom domain you later attach to Hosting. Email/Password sign-in itself is not restricted by this list, but password-reset links and any future federated providers require the domain to be authorised.

## 4. Create an Admin Account

Admin accounts are provisioned manually in the Firebase Console; no UI or script creates `admins` documents, and Firestore rules forbid clients from writing them. An account is an admin **only if** its Auth UID has a matching document at `admins/{uid}`.

### 4.1 Create the Authentication user

1. Console → **Build → Authentication → Users → Add user**.
2. Enter the admin's email address and a strong password. Confirm the user appears in the Users list and copy the **User UID** (for example `AbCdEfGhIjKlMnOpQrStUv`).

### 4.2 Create the `admins/{uid}` document

1. Console → **Build → Firestore Database → Data**.
2. Click **Start collection** (first time) or **Add collection** with collection ID **`admins`**.
3. Set the **Document ID** to the exact UID copied in step 4.1 (no spaces, no email).
4. Add fields. Only the document's existence is checked by security rules, but these fields are recommended:

| Field | Type | Value | Purpose |
| --- | --- | --- | --- |
| `name` (or `fullname`) | String | Display name, e.g. `Recruitment Admin` | Shown in the admin top bar and navbar (falls back to email) |
| `email` | String | Admin's email address | Descriptive/audit |
| `role` | String | `admin` | Descriptive; rules do not read it |
| `createdAt` | Timestamp | Current time | Optional record keeping |

5. Click **Save**.

### 4.3 Verify admin sign-in

1. Open `/admin/login` and sign in with the admin email and password.
2. Expected: redirect to `/admin` with flash "Admin login successful." and the admin name in the top bar.
3. If sign-in fails with "Access denied. This account is not an administrator.", the `admins/{uid}` document is missing, in another database (check the database selector is `default`) or uses a wrong document ID. Note that the admin login flow signs the user out on failure.
4. If the page shows no name, the document simply lacks `name`/`fullname`; add one and sign in again.

### 4.4 Optional: promote an existing applicant (not recommended for production)

If the email is already registered as an applicant, add `admins/{uid}` using the same UID from Authentication → Users. The app then treats the user as an admin (admin role takes precedence over an applicant document). The `applicants/{uid}` document remains until you delete it in the Console. Delete it to avoid confusing data; applications already submitted by that user stay untouched.

### 4.5 Managing admins afterwards

- **Add an admin:** repeat section 4 for each person; use a personal account per admin so actions can be traced to a person.
- **Remove an admin:** delete the `admins/{uid}` document in the Console (and optionally disable the Auth user). The person remains signed in on the client until the Auth session ends, so also disable/delete the Auth account for immediate removal. Client App Check, audit logging and admin management UI are future hardening items (see [TECHNICAL_AUDIT.md](./TECHNICAL_AUDIT.md)).

## 5. Configure Environment Variables

1. Copy the template: `copy .env.example .env` (Windows) or `cp .env.example .env`.
2. Fill in the five variables from section 3.2:

| Variable | Firebase Console source |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | `apiKey` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `VITE_FIREBASE_PROJECT_ID` | `projectId` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` |
| `VITE_FIREBASE_APP_ID` | `appId` |

3. Vite injects these at **build time** into `dist/`. After changing `.env`, restart `npm run dev`, and rebuild/redeploy for Hosting. A single `.env` is used for both development and production builds; there are no per-mode env files.
4. Never commit `.env`. `.gitignore` excludes `.env`, `.env.local`, `.env.*.local` and `.env.seed`; `.env.example` stays empty of real values.
5. For the optional seed script only, see section 9 (`SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`); they are not prefixed with `VITE_` and are never exposed to the browser.

## 6. Publish Firestore Security Rules

Deploy the rules in `firestore.rules` to database `default` using the CLI:

```bash
npx --yes firebase-tools login
npx --yes firebase-tools deploy --only firestore --project nimcos-recruitment
```

Expected CLI output: notes about deploying `firestore:rules` and a successful release to the `default` database. Deploying only Firestore does **not** run the Hosting `predeploy` build.

Alternative (Console): Firestore Database → Rules → select database `default` → paste the entire `firestore.rules` file → **Publish**. Use the CLI for repeatability and to avoid copy errors.

After publishing, verify the rules cover every collection (`admins`, `applicants`, `jobs`, `applications`, `cvs`, `interviews`) and confirm in the Rules tab that the active database is `default`. Rule contents and design rationale are in [AUTHENTICATION_AND_SECURITY.md](./AUTHENTICATION_AND_SECURITY.md#6-authorization-firestore-security-rules).

## 7. Build and Deploy Hosting

### 7.1 Build locally first

```bash
npm install
npm run build
npm run preview
```

`npm run build` must finish without errors and write `dist/`. `npm run preview` serves the built app locally to confirm the production bundle works.

### 7.2 Deploy

```bash
# Firebase CLI login (once per machine)
npx --yes firebase-tools login

# From the project root: Hosting only (predeploy runs `npm run build` automatically)
npx --yes firebase-tools deploy --only hosting --project nimcos-recruitment

# Or the project's script: deploys Hosting plus any other targets configured in firebase.json
npm run deploy
```

- `npm run deploy` is `npx firebase-tools deploy`; because `firebase.json` configures Hosting and Firestore, it deploys the rules and the site (with `predeploy` building first).
- To deploy both targets explicitly in one command: `npx --yes firebase-tools deploy --only hosting,firestore --project nimcos-recruitment`.
- Files uploaded are the contents of `dist/` (release upload), excluding `firebase.json`, dotfiles and `node_modules` per the `ignore` list.
- No security headers (CSP, HSTS, frame options) are sent because `firebase.json` has no `headers` section; adding them is a recommended hardening step (see [TECHNICAL_AUDIT.md](./TECHNICAL_AUDIT.md)).

### 7.3 Custom domain (optional)

Console → **Build → Hosting → Add custom domain**, enter the domain, add the TXT and A records shown to your DNS provider and wait for provisioning (an SSL certificate is issued automatically). No code change is needed because the SPA rewrite applies to all hosts. Add the custom domain under Authentication → Settings → Authorized domains for future auth action links/federated providers.

## 8. Post-Deployment Verification

Run these checks against `https://nimcos-recruitment.web.app`:

| # | Check | Expected |
| --- | --- | --- |
| 1 | Open the site home page | Page loads over HTTPS; "Latest Open Vacancies" loads (or the empty state); no console errors about missing Firebase config |
| 2 | Hard-refresh a deep link such as `/jobs/<some-id>` and `/admin/login` | Page renders (SPA rewrite works); no Firebase Hosting 404 |
| 3 | Register a test applicant on the production site | Account created, signed in, redirected to `/jobs` with flash; `applicants/{uid}` appears in database `default` |
| 4 | Apply to an open job as that applicant | Confirmation panel appears; documents written to `applications` and `cvs` |
| 5 | Sign in at `/admin/login` as the admin | Reaches `/admin` with totals matching the data just created |
| 6 | Try `/admin` as the applicant (signed out or in) | Redirected to `/admin/login`; cannot view admin data |
| 7 | Use the applicant account in the admin login form | "Access denied..." and the session is signed out |
| 8 | Unauthenticated Firestore check (Rules Playground) | Public `jobs` read allowed; reads of `applicants`, `applications`, `cvs`, `interviews` denied (see [TESTING_DOCUMENTATION.md](./TESTING_DOCUMENTATION.md) section 5.12) |
| 9 | Trigger a 404 on `/totally-unknown` | "Page Not Found" page (client-side catch-all) |
| 10 | Print a report in Chrome | Print layout hides admin chrome and shows the report heading |

If static assets are stale after a deploy, hard-refresh (Ctrl+Shift+R); Vite fingerprints asset filenames so `index.html` is the only file that may be cached.

## 9. Seeding Sample Data (Optional)

After rules are published and an admin exists, sample jobs can be inserted from the developer machine:

```powershell
# Option 1: credentials for this terminal session only
$env:SEED_ADMIN_EMAIL="admin@example.com"; $env:SEED_ADMIN_PASSWORD="your-password"; npm run seed

# Option 2: create an untracked .env.seed file in the project root
# SEED_ADMIN_EMAIL=admin@example.com
# SEED_ADMIN_PASSWORD=your-password
# then: npm run seed
```

The script reads Firebase settings from `.env` (via `node --env-file=.env`), signs in as the admin, checks `admins/{uid}`, skips titles that already exist (case-insensitive) and creates the missing jobs out of seven samples (six Open, one Closed). It writes only to `jobs` and always signs out. Seed credentials are for local tooling only; do not add them to the deployed site or commit `.env.seed`. Details: [DATA_FLOW_AND_WORKFLOWS.md](./DATA_FLOW_AND_WORKFLOWS.md#12-seed-script-workflow).

## 10. Re-Deploying, Rollback and Updating the App

### Normal release

```bash
git status                     # confirm intended changes
npm install                    # only if dependencies changed
npm run build                  # must pass
npx --yes firebase-tools deploy --only firestore --project nimcos-recruitment   # only if firestore.rules changed
npx --yes firebase-tools deploy --only hosting --project nimcos-recruitment    # builds again via predeploy and releases
```

If rules and code must change together in a backwards-compatible way, deploy in this order: first a rules change that supports both old and new clients, then the app; remove old permissions in a later rules deploy.

### Rollback

| Target | How to roll back |
| --- | --- |
| Hosting | Firebase Console → Hosting → Release history → select a previous release → **Rollback**; the CLI also provides `npx --yes firebase-tools hosting:rollback --project nimcos-recruitment` (interactive; confirm when prompted) |
| Firestore rules | Console → Firestore Database → Rules → rules history/version list → open the previous version and publish it; or restore the previous `firestore.rules` from version control and redeploy with `--only firestore` |
| Environment/config | Values are baked into the build; restore `.env`, rebuild and redeploy Hosting |
| Data | There is no in-app delete/restore. Use Firestore's managed backup/export features if configured in the Console; do not rely on application rollback for data recovery |

### Common post-release tasks

- **New admin:** section 4.
- **New project or domain:** sections 3.2, 3.5 and 7.3.
- **Changed Firebase config:** edit `.env`, rebuild, redeploy Hosting.
- **Rotated admin password:** Console → Authentication → Users → select user → Reset password (or delete the user and recreate it with the same email; a new UID requires a new `admins/{uid}` document).

## 11. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| App shows "Firebase is not configured correctly..." / `auth/api-key-not-valid` / blank page with missing config | `.env` missing, incomplete or wrong project values; build made before `.env` was filled | Fill all five `VITE_FIREBASE_*` values, restart dev or rebuild/redeploy |
| "Cloud Firestore is not set up for this project yet..." on every page | Database not created, or created only as `(default)` while the app uses `default` | Create/use database ID `default` (section 3.4) and publish rules to it |
| Admin login says "Access denied..." | No `admins/{uid}` document, wrong document ID, or a different database/project than the app is using | Recheck document ID = Auth UID in database `default` of the same project as `.env` |
| Admin login says "We could not load your admin profile..." | Profile lookup failed (network or rules read error) | Check connection; verify rules are published and `admins/{uid}` readable by its owner |
| `permission-denied` in the browser console while saving/loading | Rules not deployed to `default`, or user is not in `admins`, or data request violates a rule (e.g. job closed, profile changed, duplicate application) | Deploy rules to the right database; check the specific rule; for applications make sure the profile matches `applicants/{uid}` |
| `firebase deploy --only firestore` fails with "database default not found" or deploys rules that never take effect | Project has `(default)` only, or database ID mismatch | Create database `default` (section 3.4); do not change `firebase.json` to `(default)` without also changing the two `getFirestore(app, 'default')` calls |
| Deploy fails during `predeploy` (`npm run build`) | Build error, missing dependencies or missing `.env` on the deploying machine | Run `npm install` and `npm run build` locally and fix the error; the build machine needs `.env` because values are baked in |
| Deep links or refresh show Firebase "Site Not Found" / 404 | SPA rewrite missing from the deployed `firebase.json` | Ensure `firebase.json` contains the `rewrites` rule and redeploy Hosting |
| `Firebase CLI` says not logged in, or deploys to the wrong project | CLI session expired or alias renamed | `npx --yes firebase-tools login` and check `.firebaserc`; pass `--project nimcos-recruitment` explicitly |
| `npm run seed` reports missing Firebase settings | Run with plain `node scripts/seedJobs.mjs` instead of `npm run seed` | Use `npm run seed` (adds `--env-file=.env`) or export the five variables manually |
| Old version still visible after deploy | Browser cache of `index.html` | Hard-refresh; confirm the release in Console → Hosting → Release history |
| "Too many failed attempts..." during login | Firebase Auth rate limit after repeated bad passwords | Wait and retry (or reset the password in Console) |

## 12. Production Hardening Checklist

Short version; full threat model and rationale are in [AUTHENTICATION_AND_SECURITY.md](./AUTHENTICATION_AND_SECURITY.md#12-security-checklist-for-deployment) and [TECHNICAL_AUDIT.md](./TECHNICAL_AUDIT.md).

- [ ] Email/Password is the only enabled sign-in provider; at least one admin account has a strong, unique password.
- [ ] Firestore database ID `default` exists, is not in test mode, and `firestore.rules` is published to it.
- [ ] `.env` and `.env.seed` are untracked; no credentials appear in the repository or documentation.
- [ ] Custom domain (if used) is added to Hosting and Authorized domains.
- [ ] Security headers (CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, frame options) are added to `firebase.json` after testing against the Firebase endpoints the app uses.
- [ ] Firebase Authentication quotas / billing budget alerts are configured for the project.
- [ ] A separate pre-production Firebase project (or the Emulator Suite) is used for testing instead of the live project.
- [ ] App Check and Cloud Functions-based enforcement of shortlisting/status rules are planned (not yet implemented).

## 13. Related Documents

- [ENVIRONMENT_CONFIGURATION.md](./ENVIRONMENT_CONFIGURATION.md) — variables, config files and mode behaviour.
- [AUTHENTICATION_AND_SECURITY.md](./AUTHENTICATION_AND_SECURITY.md) — rules, admin bootstrap and security checklist.
- [TESTING_DOCUMENTATION.md](./TESTING_DOCUMENTATION.md) — tests to run after deployment.
- [DATA_FLOW_AND_WORKFLOWS.md](./DATA_FLOW_AND_WORKFLOWS.md) — seed workflow and application flows.
- [TECHNICAL_AUDIT.md](./TECHNICAL_AUDIT.md) — risks and recommended improvements.
