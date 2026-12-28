# NIMCOS Staff Recruitment Portal

Automated online staff recruitment system for the **Nigeria Immigration Service Staff Multipurpose Cooperative Society Ltd (NIMCOS)**. The application is a single-page React web app backed by Firebase (Authentication, Cloud Firestore and Hosting) that lets applicants register, browse vacancies, apply with a PDF CV and track every stage of their application, while giving Admin / HR staff a protected back office for managing jobs, applications, interviews and recruitment reports.

## Table of Contents

- [Highlights](#highlights)
- [Tech Stack](#tech-stack)
- [Documentation Index](#documentation-index)
- [Quick Start](#quick-start)
- [Available Scripts](#available-scripts)
- [Application Routes](#application-routes)
- [Application Status Flow](#application-status-flow)
- [Project Structure](#project-structure)
- [Data and Firebase Notes](#data-and-firebase-notes)
- [Sample Data](#sample-data)
- [Deployment](#deployment)
- [Testing Status](#testing-status)
- [Known Limitations](#known-limitations)

## Highlights

| Area | What is implemented |
| --- | --- |
| Applicant accounts | Email/password registration and login, profile document with name, email, phone, qualification level and years of experience. |
| Vacancies | Public list of open vacancies (`Open` status and deadline not passed), in-memory search by title, department filter, and a detail page with requirements. |
| Applications | One application per applicant per vacancy, submitted atomically with a PDF CV (max 700 KB) stored as Firestore bytes. Duplicate applications are blocked in the UI and by the rules' document-id scheme. |
| Tracking | Applicants see their applications, current status badges and any interview invitation (date, time, venue) on **My Applications**. |
| Admin / HR | Separate admin login, guarded admin area, dashboard stats, job management (post, edit, close, reopen by editing status), application management (filters, CV download, manual status changes, automatic shortlisting), interview scheduling and rescheduling, and printable recruitment reports. |
| Automatic shortlisting | Runs only after a job's deadline; reviews every `Pending` application for that job; sets applicants meeting **both** qualification and experience requirements to `Shortlisted` and the rest to `Not Selected`. |
| Security | Firestore Security Rules enforce role checks, ownership, the application document-id scheme, forced `Pending` status on creation, job-open validation, profile snapshot matching, CV existence for an application, and a 700 KB CV size cap. |
| Responsive UI | Hand-written CSS with design tokens, mobile navigation, admin sidebar drawer, card layout on phones for the applications table, and print styles for reports. |

## Tech Stack

- **UI:** React `18.3.1` (JavaScript/JSX, function components and hooks only), React Router `6.30.6`, plain CSS (three stylesheets, no CSS framework or UI library).
- **Backend services:** Firebase JS SDK `10.14.1` modular API — Firebase Authentication (email/password), Cloud Firestore (database ID `default`), Firebase Hosting.
- **Build tooling:** Vite `5.4.21` with `@vitejs/plugin-react` `4.7.0`.
- **Scripting:** Node.js (developed on `v25.8.0`, npm `11.7.0`) for `scripts/seedJobs.mjs` and the Firebase CLI (`npx firebase-tools`).
- **Not used:** TypeScript, a custom server/API, Cloud Functions, Cloud Storage, Redux or another state library, a test framework, ESLint/Prettier configuration, CI/CD.

Full details: [TECH_STACK.md](./TECH_STACK.md).

## Documentation Index

| Document | Contents |
| --- | --- |
| [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md) | Purpose, scope, roles, business rules, high-level architecture and glossary. |
| [TECH_STACK.md](./TECH_STACK.md) | Categorized technologies, resolved versions, Firebase services used and trade-offs. |
| [FOLDER_STRUCTURE.md](./FOLDER_STRUCTURE.md) | Annotated directory tree, file-by-file map and naming conventions. |
| [FRONTEND_ARCHITECTURE.md](./FRONTEND_ARCHITECTURE.md) | Component tree, layering, routing, state, data fetching and error handling patterns. |
| [COMPONENT_DOCUMENTATION.md](./COMPONENT_DOCUMENTATION.md) | Props, state, hooks and behaviour for every component, layout and page. |
| [PAGES_AND_ROUTES.md](./PAGES_AND_ROUTES.md) | Route table, guards, redirects, per-page UI, actions and access matrix. |
| [DATABASE_DOCUMENTATION.md](./DATABASE_DOCUMENTATION.md) | Firestore database, collections, fields, relationships, ERD, indexes and rules summary. |
| [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) | Service layer function reference (the app has no custom REST API) and error mapping. |
| [FEATURES_AND_FUNCTIONALITIES.md](./FEATURES_AND_FUNCTIONALITIES.md) | Feature catalogue by role with behaviour, rules and implementation status. |
| [AUTHENTICATION_AND_SECURITY.md](./AUTHENTICATION_AND_SECURITY.md) | Auth flows, role detection, guards, security rules, validation layers and security considerations. |
| [DATA_FLOW_AND_WORKFLOWS.md](./DATA_FLOW_AND_WORKFLOWS.md) | Sequence diagrams and step-by-step workflows for every major process. |
| [UI_UX_DOCUMENTATION.md](./UI_UX_DOCUMENTATION.md) | Design tokens, typography, components, responsive breakpoints, accessibility and print design. |
| [TESTING_DOCUMENTATION.md](./TESTING_DOCUMENTATION.md) | Current test status (no automated tests in the repo) and a manual test plan. |
| [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) | Firebase setup, rules deployment, build, hosting deployment, admin bootstrap and troubleshooting. |
| [DEVELOPER_GUIDE.md](./DEVELOPER_GUIDE.md) | Local development setup, conventions, common tasks and how to extend the app. |
| [TECHNICAL_AUDIT.md](./TECHNICAL_AUDIT.md) | Architecture, security, performance, scalability and maintainability assessment with recommendations. |
| [ENVIRONMENT_CONFIGURATION.md](./ENVIRONMENT_CONFIGURATION.md) | Environment variables, `.env` / `.env.seed`, Firebase config files and configuration troubleshooting. |

## Quick Start

### Prerequisites

- Node.js `20.12+` recommended (the seed script relies on `node --env-file` and `process.loadEnvFile`; the project was developed on Node `v25.8.0`) and npm.
- A Firebase project with:
  - **Authentication → Sign-in method → Email/Password** enabled.
  - A **Cloud Firestore** database whose database ID is `default` (the project uses `getFirestore(app, 'default')`; this is the database name, not the built-in `(default)` database).
  - At least one admin account: a Firebase Auth user plus a Firestore document `admins/{uid}` (see [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md#4-create-an-admin-account)).

### Setup

```bash
# 1. Install dependencies
npm install

# 2. Create your environment file and fill in the Firebase web app values
#    (Firebase Console > Project settings > General > Your apps > Web app)
cp .env.example .env

# 3. Publish the Firestore security rules
npx --yes firebase-tools login
npx --yes firebase-tools deploy --only firestore --project nimcos-recruitment

# 4. Start the development server (opens http://localhost:5173)
npm run dev
```

Optional: `npm run seed` inserts seven sample jobs. It signs in as an admin, so set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in your terminal or in an untracked `.env.seed` file (see [ENVIRONMENT_CONFIGURATION.md](./ENVIRONMENT_CONFIGURATION.md#seed-credentials)).

## Available Scripts

| Script | Command | Purpose |
| --- | --- | --- |
| `npm run dev` | `vite --open` | Start the Vite dev server with hot reload and open the browser. |
| `npm run build` | `vite build` | Create the production bundle in `dist/`. |
| `npm run preview` | `vite preview` | Serve the built bundle locally for verification. |
| `npm run deploy` | `npx firebase-tools deploy` | Deploy Hosting (with the `npm run build` predeploy hook) and Firestore rules. |
| `npm run seed` | `node --env-file=.env scripts/seedJobs.mjs` | Insert seven sample jobs, skipping titles that already exist. |

There is no `test` or `lint` script in `package.json`.

## Application Routes

| Route | Page | Access |
| --- | --- | --- |
| `/` | Home | Public |
| `/register` | Applicant registration | Public |
| `/login` | Applicant login | Public |
| `/jobs` | Vacancies (search and department filter) | Public |
| `/jobs/:id` | Job details and application form | Public (applying requires an applicant account) |
| `/my-applications` | My Applications | Signed-in applicant only (admins are redirected to `/admin`) |
| `/admin/login` | Admin login | Public (standalone layout) |
| `/admin` | Dashboard | Admin only |
| `/admin/jobs` | Manage Jobs | Admin only |
| `/admin/jobs/new` | Post a New Job | Admin only |
| `/admin/jobs/:id/edit` | Edit Job | Admin only |
| `/admin/applications` | Applications management | Admin only |
| `/admin/interviews` | Interviews | Admin only |
| `/admin/reports` | Recruitment Reports | Admin only |
| `*` | Page Not Found | Public layout |

Details: [PAGES_AND_ROUTES.md](./PAGES_AND_ROUTES.md).

## Application Status Flow

```mermaid
stateDiagram-v2
    [*] --> Pending: Applicant submits application
    Pending --> Shortlisted: Admin shortlists (manual or automatic)
    Pending --> NotSelected: Admin marks Not Selected
    Shortlisted --> InvitedForInterview: Admin schedules an interview
    InvitedForInterview --> Employed: Admin marks Employed
    InvitedForInterview --> NotSelected: Admin marks Not Selected
    Shortlisted --> InvitedForInterview: Admin reschedules existing interview
    Employed --> [*]
    NotSelected --> [*]
```

- Manual status changes happen on **Admin → Applications** and are limited to `getManualStatusOptions(status)`.
- `Invited for Interview` is **never** set manually; it is set only when an interview is scheduled or rescheduled.
- `Employed` and `Not Selected` are terminal states in the UI.

## Project Structure

```text
nimcos-recruitment/
├── index.html                  # Vite HTML entry (title, Inter font, logo favicon)
├── vite.config.js              # Vite + React plugin
├── package.json                # Scripts and dependencies
├── firebase.json               # Hosting (dist + SPA rewrite) and Firestore rules config
├── .firebaserc                 # Default Firebase project alias
├── firestore.rules             # Firestore Security Rules (authoritative backend rules)
├── .env.example                # Environment template
├── public/logo.png             # NIMCOS logo used in UI and favicon
├── scripts/seedJobs.mjs        # Idempotent sample-job seeding script
└── src/
    ├── main.jsx                # React root + AuthProvider
    ├── App.jsx                 # Routes, layouts and global CSS imports
    ├── components/             # admin/, applications/, common/, jobs/, routes/
    ├── context/AuthContext.jsx # Auth state, role detection, auth actions
    ├── firebase/config.js      # Firebase app, Auth and Firestore (database "default") init
    ├── hooks/useAuth.js        # Context consumer hook
    ├── layouts/                # PublicLayout, AdminLayout
    ├── pages/                  # applicant/ and admin/ page components
    ├── services/               # authService, jobService, applicationService, interviewService, reportService
    ├── styles/                 # global.css, forms.css, admin.css
    └── utils/                  # constants.js, validators.js, shortlist.js
```

Full annotated tree: [FOLDER_STRUCTURE.md](./FOLDER_STRUCTURE.md).

## Data and Firebase Notes

- **No custom backend.** The browser talks to Firebase Auth and Firestore directly through the Firebase modular SDK; all business logic runs in the client, and Firestore Security Rules enforce the trusted invariants.
- **Database ID is `default`.** `src/firebase/config.js` calls `getFirestore(app, 'default')`, `scripts/seedJobs.mjs` does the same, and `firebase.json` targets `"database": "default"`. The project's Firestore database is named `default` (Enterprise edition, Firestore Native), not `(default)`. Changing this ID requires updating all three places.
- **Collections:** `admins`, `applicants`, `jobs`, `applications`, `cvs`, `interviews`.
- **Fixed document IDs:** `applications/{uid}_{jobId}`, `cvs/{uid}_{jobId}`, `interviews/{uid}_{jobId}`. The rules depend on this scheme.
- **No composite indexes required.** All queries use at most one equality filter and sorting is performed in JavaScript.
- **CV storage:** the PDF is stored as `Bytes` inside the `cvs` document (limit 700 KB, also enforced by the rules). Cloud Storage is not used.

Details: [DATABASE_DOCUMENTATION.md](./DATABASE_DOCUMENTATION.md) and [AUTHENTICATION_AND_SECURITY.md](./AUTHENTICATION_AND_SECURITY.md).

## Sample Data

`npm run seed` creates up to seven sample jobs (six `Open`, one `Closed`) in `jobs/`:

| Title | Department | Qualification | Min. Experience | Status |
| --- | --- | --- | --- | --- |
| Accountant | Finance & Accounts | HND/B.Sc | 3 | Open |
| Administrative Officer | Administration | HND/B.Sc | 2 | Open |
| ICT Support Officer | ICT | HND/B.Sc | 1 | Open |
| Internal Auditor | Internal Audit | HND/B.Sc | 4 | Open |
| Front Desk / Member Services Officer | Membership Services | OND/NCE | 1 | Open |
| Senior Cooperative Officer | Cooperative Services | Postgraduate | 5 | Open |
| Records Officer | Administration | OND/NCE | 1 | Closed |

Jobs whose title already exists (case-insensitive) are skipped. The script signs in as an admin and verifies `admins/{uid}` before writing.

## Deployment

Firebase Hosting serves `dist/` with a rewrite of every path to `/index.html` (React Router deep links work) and runs `npm run build` automatically before deploying (`predeploy` in `firebase.json`).

```bash
npm run deploy
# or target one product:
npx firebase-tools deploy --only hosting --project nimcos-recruitment
npx firebase-tools deploy --only firestore --project nimcos-recruitment
```

The default project alias in `.firebaserc` is `nimcos-recruitment`. Full steps, admin bootstrap and troubleshooting: [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md).

## Testing Status

The repository contains **no automated tests and no test framework** (`package.json` has no `test` script). Verification during development relied on the production build (`npm run build`), report-logic checks and direct checks against Firestore with the deployed rules. A detailed manual test plan and a future automation approach are documented in [TESTING_DOCUMENTATION.md](./TESTING_DOCUMENTATION.md).

## Known Limitations

- No password reset ("forgot password"), email verification, notifications or applicant profile editing.
- Admin accounts are provisioned manually in the Firebase console; there is no admin-management UI.
- Jobs and other documents cannot be deleted from the app (the rules define no delete permission); use the Firebase console.
- Admin and report screens read whole collections and sort/filter in the browser; there is no pagination or server-side sorting.
- No realtime listeners (`onSnapshot`); pages load on mount and refresh on demand.
- No Cloud Storage, Cloud Functions, App Check, offline persistence or automated tests.

See [TECHNICAL_AUDIT.md](./TECHNICAL_AUDIT.md) for the full assessment and prioritized recommendations.

## Project Status

- `package.json` version: `1.0.0`, `"private": true`. No license file is included.
- Documentation package version: 1.0.0 (written against the current source tree).
