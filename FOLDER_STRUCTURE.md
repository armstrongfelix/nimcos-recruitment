# Folder Structure

This document maps every file in the repository to its purpose and explains the organisation conventions so new code can be placed consistently.

## 1. Annotated Directory Tree

```text
nimcos-recruitment/
├── .env                          # Local secrets/config (not committed): Firebase web app settings
├── .env.example                  # Template showing the required environment variables (committed)
├── .firebaserc                   # Firebase project alias: default -> nimcos-recruitment
├── .gitignore                    # Ignores node_modules, dist, .env*, Firebase CLI debug files, logs
├── firebase.json                 # Hosting (dist, predeploy build, SPA rewrite) + Firestore rules config
├── firestore.rules               # Firestore Security Rules (rules_version = '2')
├── index.html                    # Vite HTML entry: title, meta, Inter font, logo favicon, #root
├── package.json                  # Name, scripts (dev/build/preview/deploy/seed), dependencies, overrides
├── package-lock.json             # Lockfile (lockfileVersion 3, 195 entries)
├── vite.config.js                # defineConfig({ plugins: [react()] })
├── README.md                     # Project entry point and documentation index
├── (this documentation package: 17 additional *.md files at the repository root)
├── public/
│   └── logo.png                  # NIMCOS logo (favicon, navbar, footer actions, admin sidebar, admin login)
├── scripts/
│   └── seedJobs.mjs              # Node script: signs in as admin, inserts 7 sample jobs (idempotent by title)
├── dist/                         # Generated production build from `npm run build` (ignored by git)
├── node_modules/                 # Installed dependencies (ignored by git)
└── src/
    ├── main.jsx                  # ReactDOM.createRoot; wraps <App /> in <React.StrictMode> and <AuthProvider>
    ├── App.jsx                   # BrowserRouter, route tree, layouts, guards, NotFound, CSS imports
    ├── components/
    │   ├── admin/
    │   │   ├── AdminSidebar.jsx  # Admin navigation sidebar + mobile overlay
    │   │   ├── InterviewForm.jsx # Date/time/venue form used in the schedule/reschedule modal
    │   │   ├── ReportTable.jsx   # Generic columns/rows table for reports
    │   │   └── StatCard.jsx      # Dashboard metric card
    │   ├── applications/
    │   │   ├── ApplicationCard.jsx  # Phone layout of one application row with actions
    │   │   ├── ApplicationTable.jsx # Desktop table of applications with actions
    │   │   ├── ApplyForm.jsx        # CV upload + submit application form (Job Details panel)
    │   │   └── FileUpload.jsx       # PDF picker with file name/size and remove button
    │   ├── common/
    │   │   ├── Footer.jsx        # Public footer with quick links and admin login link
    │   │   ├── FormInput.jsx     # Label + input/select/textarea + hint/error field
    │   │   ├── Loader.jsx        # Spinner + status text
    │   │   ├── Modal.jsx         # Accessible dialog (Escape/backdrop close, scroll lock)
    │   │   ├── Navbar.jsx        # Public top navigation (auth-aware) with mobile menu
    │   │   └── StatusBadge.jsx   # Coloured application status pill
    │   ├── jobs/
    │   │   ├── JobCard.jsx       # Vacancy summary card with optional actions
    │   │   ├── JobForm.jsx       # Shared create/edit job form with validation
    │   │   ├── JobList.jsx       # Responsive grid of JobCard
    │   │   └── SearchBar.jsx     # Title search + department filter + clear button
    │   └── routes/
    │       ├── AdminRoute.jsx    # Guards admin routes; redirects to /admin/login
    │       └── ProtectedRoute.jsx # Guards applicant routes; redirects to /login or /admin
    ├── context/
    │   └── AuthContext.jsx       # Auth state, role/profile detection, register/login/loginAdmin/logout
    ├── firebase/
    │   └── config.js             # initializeApp, getAuth, getFirestore(app, 'default')
    ├── hooks/
    │   └── useAuth.js            # useContext(AuthContext) with provider guard
    ├── layouts/
    │   ├── AdminLayout.jsx       # Admin shell: sidebar, topbar, flash, Outlet; phone sidebar state
    │   └── PublicLayout.jsx      # Public shell: Navbar, flash, Outlet, Footer; scroll-to-top
    ├── pages/
    │   ├── admin/
    │   │   ├── AdminLogin.jsx    # Standalone admin login page
    │   │   ├── Applications.jsx  # Shortlisting panel, filters, table/cards, status modal, CV download
    │   │   ├── Dashboard.jsx     # Six stat cards, quick actions / empty state
    │   │   ├── Interviews.jsx    # Awaiting list, scheduled list, schedule/reschedule modal (?application=)
    │   │   ├── ManageJobs.jsx    # All jobs grid with Edit/Close, close confirmation modal
    │   │   ├── PostJob.jsx       # Create (/admin/jobs/new) and edit (/admin/jobs/:id/edit) job page
    │   │   └── Reports.jsx       # Report document, three tables, Print Report button
    │   └── applicant/
    │       ├── Home.jsx          # Hero, How it works, Latest Open Vacancies
    │       ├── JobDetails.jsx    # Vacancy details + state-aware application panel
    │       ├── Login.jsx         # Applicant login form
    │       ├── MyApplications.jsx # Applicant's application cards + interview invitation box
    │       ├── Register.jsx      # Applicant registration form
    │       └── Vacancies.jsx     # Open jobs list with search/filter
    ├── services/
    │   ├── applicationService.js # Apply, list, status updates, CV download, shortlisting, applicant queries
    │   ├── authService.js        # Register, login, admin login, logout, friendly auth error messages
    │   ├── interviewService.js   # List interviews, schedule/reschedule interview atomically
    │   ├── jobService.js         # Open/all jobs, get by id, create, update, close, isJobOpen
    │   └── reportService.js      # Dashboard stats, pure report builder, report fetch
    ├── styles/
    │   ├── global.css            # Tokens, reset, layouts, buttons, cards, alerts, badges, navbar, footer, hero, loader, modal, jobs, applications, global print
    │   ├── forms.css             # Form cards, fields, inputs, validation states, grids, file upload
    │   └── admin.css             # Admin shell, sidebar, topbar, panels, filters, stat cards, tables, reports, applications/interviews specifics, admin print
    └── utils/
        ├── constants.js          # Qualification levels, statuses, transitions, action labels, JOB_STATUS, CV limit
        ├── shortlist.js          # isQualified, isPastDeadline, getShortlistResult, splitIntoGroups
        └── validators.js         # Field validators, date/time helpers, formatters, CV validation
```

Folders present locally but excluded from version control: `node_modules/`, `dist/`, `.firebase/` (created by the Firebase CLI if used). `.env` and optional `.env.seed` are ignored by `.gitignore`.

## 2. File-by-File Map

### 2.1 Root Files

| File | Purpose |
| --- | --- |
| `index.html` | HTML shell: `lang="en"`, viewport, theme colour `#0B6B3A`, meta description, favicon `/logo.png`, Google Fonts Inter (400–800), title `NIMCOS \| Staff Recruitment System`, `<div id="root">`, module script `/src/main.jsx`. |
| `vite.config.js` | Registers `@vitejs/plugin-react`. No aliases, proxies, environment prefixes or build customisation. |
| `package.json` | Name `nimcos-recruitment`, `private: true`, `version: 1.0.0`, `type: module`, scripts, dependencies, devDependencies and `overrides`. |
| `package-lock.json` | Exact dependency resolutions used for reproducible installs. |
| `firebase.json` | Hosting: public `dist`, predeploy `npm run build`, ignore list, rewrite `**` → `/index.html`. Firestore (array form): database `default`, rules `firestore.rules`. |
| `.firebaserc` | Maps the `default` Firebase project alias to `nimcos-recruitment`. |
| `firestore.rules` | Security rules for `admins`, `applicants`, `jobs`, `applications`, `cvs`, `interviews` plus helper functions `signedIn`, `isOwner`, `isAdmin`, `jobOpen`, `matchesProfile`. |
| `.env.example` | Template with the five `VITE_FIREBASE_*` variables and commented `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` instructions. |
| `.env` | Local values for the five `VITE_FIREBASE_*` variables (not committed). |
| `.gitignore` | Ignores dependencies, build output, local env files (`.env`, `.env.local`, `.env.*.local`, `.env.seed`), Firebase CLI artifacts, editor/OS files and logs. |
| `scripts/seedJobs.mjs` | Node script that loads env, validates config and admin credentials, signs in as admin, checks `admins/{uid}`, then creates missing sample jobs; exits non-zero with instructions on failure. |
| `public/logo.png` | Static logo served at `/logo.png`. |

### 2.2 Source Files

See the annotated tree in section 1. Every source file is listed with a one-line purpose.

### 2.3 Documentation Files (repository root)

| File | Focus |
| --- | --- |
| `README.md` | Entry point, quick start, scripts, routes, status flow, documentation index. |
| `PROJECT_OVERVIEW.md` | Purpose, scope, roles, business rules, architecture. |
| `TECH_STACK.md` | Technologies and versions. |
| `FOLDER_STRUCTURE.md` | This file. |
| `FRONTEND_ARCHITECTURE.md` | Component tree, data flow patterns, state, styling architecture. |
| `COMPONENT_DOCUMENTATION.md` | Props/state/hooks reference for every component, layout and page. |
| `PAGES_AND_ROUTES.md` | Route map, guards, redirects, page details. |
| `DATABASE_DOCUMENTATION.md` | Firestore collections, fields, ERD, rules summary. |
| `API_DOCUMENTATION.md` | Service-layer function reference. |
| `FEATURES_AND_FUNCTIONALITIES.md` | Feature catalogue. |
| `AUTHENTICATION_AND_SECURITY.md` | Auth flows, roles, rules, security analysis. |
| `DATA_FLOW_AND_WORKFLOWS.md` | Sequence diagrams and workflows. |
| `UI_UX_DOCUMENTATION.md` | Design system, responsiveness, accessibility, print. |
| `TESTING_DOCUMENTATION.md` | Test status, manual test plan, future automation. |
| `DEPLOYMENT_GUIDE.md` | Firebase setup and deployment. |
| `DEVELOPER_GUIDE.md` | Development conventions and extension guide. |
| `TECHNICAL_AUDIT.md` | Assessment and recommendations. |
| `ENVIRONMENT_CONFIGURATION.md` | Environment variables and configuration files. |

## 3. Layering and Import Direction

```mermaid
flowchart TD
    MAIN["main.jsx"] --> APP["App.jsx"]
    APP --> PAGES["pages/**"]
    APP --> LAYOUTS["layouts/**"]
    APP --> ROUTES["components/routes/**"]
    PAGES --> COMPONENTS["components/{common,jobs,applications,admin}/**"]
    LAYOUTS --> COMPONENTS
    PAGES --> HOOKS["hooks/useAuth.js"]
    LAYOUTS --> HOOKS
    HOOKS --> CONTEXT["context/AuthContext.jsx"]
    PAGES --> SERVICES["services/**"]
    COMPONENTS --> SERVICES["services/** (ApplyForm only)"]
    CONTEXT --> SERVICES
    CONTEXT --> FIREBASE["firebase/config.js"]
    SERVICES --> FIREBASE
    PAGES --> UTILS["utils/**"]
    COMPONENTS --> UTILS
    SERVICES --> UTILS
    CONTEXT --> UTILS
```

Rules of thumb visible in the code:

- **Pages and components never import Firebase SDK modules directly.** The only exceptions are `src/context/AuthContext.jsx` (uses `onAuthStateChanged`, `doc`, `getDoc` for role/profile resolution) and `src/firebase/config.js` itself. All Auth/Firestore operations otherwise go through `src/services/*`.
- **Services import `db`/`auth` from `firebase/config.js`** and pure helpers/constants from `utils/`.
- **Utilities are pure** (no React, no Firebase imports) except that `shortlist.js` imports from `constants.js` and `validators.js`.
- **Components receive data and callbacks via props**; they only reach into services when the operation is intrinsic to the component (`ApplyForm` calls `applyForJob`).
- **`AuthContext` is the only React context.** There is no other provider.

## 4. Organisation and Naming Conventions

| Kind | Convention | Example |
| --- | --- | --- |
| React component file | `PascalCase.jsx`, one default-exported function component per file | `ApplicationTable.jsx` |
| Page component | `PascalCase.jsx` under `pages/applicant/` or `pages/admin/` | `pages/admin/ManageJobs.jsx` |
| Layout | `PascalCase.jsx` under `layouts/` | `AdminLayout.jsx` |
| Hook | `camelCase.js` starting with `use` | `useAuth.js` |
| Service | `camelCase.js` ending with `Service` | `applicationService.js` |
| Utility | `camelCase.js` | `validators.js`, `shortlist.js`, `constants.js` |
| Exported constants | `UPPER_SNAKE_CASE` | `APPLICATION_STATUS`, `MAX_CV_SIZE_BYTES` |
| Exported functions | `camelCase`; validators start with `validate`, getters with `get`, converters with `to…`/`…To…`, formatters with `format…` | `validateCvFile`, `getShortlistResult`, `toDate`, `inputValueToDeadline`, `formatDate` |
| Component props | `camelCase`; callbacks prefixed `on` (`onChange`, `onStatusChange`, `onApplied`); booleans like `isOpen`, `isEdit`, `disabled`, `loading` | `JobForm({ initialData, onSubmit, submitLabel, cancelTo, isEdit })` |
| Event handlers inside components | `handleXxx` (`handleSubmit`, `handleBlur`, `handleConfirmClose`) | `Applications.jsx` |
| CSS classes | kebab-case, block/variant pattern | `job-card-footer`, `btn btn-outline btn-sm`, `status-badge status-employed` |
| Firestore collection names | lowercase plural | `jobs`, `applications`, `interviews` |
| Firestore document IDs | Auto-ID for jobs and applicant/admin docs; deterministic `uid_jobId` for applications, CVs and interviews | `applications/{uid}_{jobId}` |
| Static assets | `public/` referenced by absolute path | `/logo.png` |

### 4.1 Feature Folder Grouping

`src/components/` is grouped by domain rather than by type:

- `common/` — generic UI used across public and admin areas (form field, modal, loader, badge, navbar, footer).
- `jobs/` — vacancy display and job form (used by public pages and admin job pages).
- `applications/` — application submission and admin application listing.
- `admin/` — admin-only widgets (sidebar, interview form, stat card, report table).
- `routes/` — route guards.

`src/pages/` is grouped by audience: `applicant/` contains all public-facing pages (the folder also holds `Home`, `Register`, `Login`, `Vacancies`, `JobDetails`, `MyApplications`), and `admin/` contains the admin pages.

## 5. Where to Put New Code

| If you are adding… | Put it in… | Then wire it up in… |
| --- | --- | --- |
| A new page | `src/pages/applicant/` or `src/pages/admin/` | `src/App.jsx` (route), `Navbar.jsx` or `AdminSidebar.jsx` (navigation link) if needed. |
| A domain widget | `src/components/<domain>/` | The consuming page. |
| A generic reusable UI element | `src/components/common/` | Consuming components. |
| A new Firestore/Auth operation | A service in `src/services/` (existing or new `xxxService.js`) | The consuming page/component. |
| A new collection or rule change | `firestore.rules`, plus a service and `DATABASE_DOCUMENTATION.md` | Deploy rules with the Firebase CLI. |
| A constant, enum or status helper | `src/utils/constants.js` | Importing modules. |
| A validation or formatting helper | `src/utils/validators.js` | Forms/services. |
| Pure business logic | `src/utils/` (new module like `shortlist.js`) | Services/pages; keep it free of Firebase calls so it stays testable. |
| A script (seed/maintenance) | `scripts/` as `.mjs` | Add an npm script in `package.json` if it should be easy to run. |
| A style block | The matching stylesheet (`global.css`, `forms.css`, `admin.css`) | Already imported in `App.jsx`; no extra import needed. |
| A doc update | The relevant root `*.md` | Cross-link from `README.md` index if new. |

## 6. Ignored and Generated Paths

| Path | Status | Notes |
| --- | --- | --- |
| `node_modules/` | Installed, ignored | Recreate with `npm install`. |
| `dist/` | Generated, ignored | Output of `npm run build`; served by Firebase Hosting. |
| `.firebase/` | Generated, ignored | Firebase CLI deploy cache when it exists. |
| `.env`, `.env.local`, `.env.*.local`, `.env.seed` | Local, ignored | Never commit; see [ENVIRONMENT_CONFIGURATION.md](./ENVIRONMENT_CONFIGURATION.md). |
| `firebase-debug.log*`, `firestore-debug.log`, `npm-debug.log*` | Generated, ignored | CLI/npm logs. |
| `.vscode/`, `.idea/`, `.DS_Store`, `Thumbs.db` | Editor/OS, ignored | Local tooling files. |
