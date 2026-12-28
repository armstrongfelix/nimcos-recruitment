# Tech Stack

This document records the technologies actually used by the project, the exact versions resolved in `package-lock.json`, how each technology is used, and what is deliberately not used.

## 1. Summary by Category

| Category | Technology | Version (resolved) | How it is used |
| --- | --- | --- | --- |
| UI framework | React | `18.3.1` | Function components and hooks; no class components except the error-boundary-free root render. |
| UI language | JavaScript (ES modules, JSX) | ES2020+ syntax via Vite | All source files are `.js`/`.jsx`; `"type": "module"` in `package.json`. No TypeScript. |
| DOM renderer | React DOM | `18.3.1` | `ReactDOM.createRoot` in `src/main.jsx`. |
| Routing | React Router DOM | `6.30.6` (`^6.28.0` declared) | `BrowserRouter`, nested `Routes`, `Outlet`, `NavLink`, `Link`, `Navigate`, `useParams`, `useLocation`, `useNavigate`, `useSearchParams`. |
| Styling | Plain CSS (hand-written) | — | Three global stylesheets: `src/styles/global.css` (tokens, base, public site, shared components, print), `forms.css` (form layout, inputs, validation, file upload), `admin.css` (admin shell, sidebar, tables, dashboard, reports, print). No CSS framework, CSS-in-JS, preprocessor or CSS Modules. |
| Icons | None | — | No icon library; UI uses text, CSS shapes (hamburger bars, spinner, hero decoration) and the logo image. |
| Fonts | Inter (Google Fonts) | weights 400, 500, 600, 700, 800 | Loaded via `<link>` in `index.html`; fallback stack `system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif`. |
| State management | React Context + local component state | — | `AuthContext` for authentication; `useState`/`useMemo`/`useCallback`/`useRef`/`useEffect` in pages. No Redux, Zustand, MobX or React Query. |
| Forms | Controlled HTML forms + custom validators | — | No form library (no Formik/React Hook Form). Shared `FormInput` and `FileUpload` components with `src/utils/validators.js`. |
| Build tool / dev server | Vite | `5.4.21` (`^5.4.10` declared) | `vite --open` dev server on default port 5173; `vite build` outputs `dist/`; `vite preview`. |
| React plugin | `@vitejs/plugin-react` | `4.7.0` (`^4.3.3` declared) | JSX transform and Fast Refresh (`react()` in `vite.config.js`). |
| Authentication | Firebase Authentication (modular SDK) | `firebase` `10.14.1` | Email/password registration, login, logout, session restore (`onAuthStateChanged`), account deletion on failed registration (`deleteUser`). |
| Database | Cloud Firestore (modular SDK) | `@firebase/firestore` `4.7.3` (via `firebase` `10.14.1`) | All application data: `admins`, `applicants`, `jobs`, `applications`, `cvs`, `interviews`; database ID `default`. |
| Backend as a Service | Firebase | Project alias `nimcos-recruitment` | Auth + Firestore + Hosting (Spark plan usage). No custom server. |
| Hosting | Firebase Hosting | Configured in `firebase.json` | Serves `dist/` with SPA rewrite `** → /index.html`; `predeploy` runs `npm run build`. |
| Security rules | Firestore Security Rules (rules_version 2) | `firestore.rules` | Server-side authorization and integrity checks. |
| Scripting runtime | Node.js | `v25.8.0` (tested); npm `11.7.0` | Runs Vite, the seed script (`--env-file`, `process.loadEnvFile`, `node:fs`, `node:path`) and `npx firebase-tools`. |
| Firebase CLI | `firebase-tools` via `npx` | Not pinned in `package.json` | `npm run deploy` (`npx firebase-tools deploy`) and direct rules deploys. |
| CSS post-processing | PostCSS (transitive via Vite), Rollup (transitive via Vite), esbuild (transitive via Vite) | PostCSS `8.5.6`, Rollup `4.52.5` (pinned via `overrides`), esbuild `0.21.5` | Internal build pipeline only; not used directly in source code. |
| Version control | Git | — | Repository initialized with a `.gitignore` covering dependencies, build output, `.env` and logs. |
| Testing | None | — | No test framework, no test files, no `test` script. |
| Linting / formatting | None | — | No ESLint, Prettier, Stylelint or EditorConfig files. Code style is maintained by convention. |
| CI/CD | None | — | Deployment is manual through the Firebase CLI. |

## 2. Dependencies and Versions

### 2.1 Declared in `package.json`

```json
{
  "dependencies": {
    "firebase": "^10.14.1",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-router-dom": "^6.28.0"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.3.3",
    "vite": "^5.4.10"
  },
  "overrides": {
    "postcss": "8.5.6",
    "rollup": "4.52.5"
  }
}
```

### 2.2 Resolved in `package-lock.json` (lockfileVersion 3)

| Package | Declared | Resolved |
| --- | --- | --- |
| `react` | `^18.3.1` | `18.3.1` |
| `react-dom` | `^18.3.1` | `18.3.1` |
| `react-router-dom` | `^6.28.0` | `6.30.6` |
| `react-router` (transitive) | — | `6.30.6` |
| `@remix-run/router` (transitive) | — | `1.23.4` |
| `firebase` | `^10.14.1` | `10.14.1` |
| `@firebase/app` (transitive) | — | `0.10.13` |
| `@firebase/firestore` (transitive) | — | `4.7.3` |
| `vite` | `^5.4.10` | `5.4.21` |
| `@vitejs/plugin-react` | `^4.3.3` | `4.7.0` |
| `esbuild` (transitive) | — | `0.21.5` |
| `rollup` (override) | `4.52.5` | `4.52.5` |
| `postcss` (override) | `8.5.6` | `8.5.6` |

The lockfile contains 195 package entries. `package.json` uses caret ranges for direct dependencies, so `npm install` without the lockfile could resolve newer minor/patch versions; `package-lock.json` is the source of the exact versions above.

### 2.3 Runtime Requirements

| Tool | Requirement | Evidence |
| --- | --- | --- |
| Node.js | `20.12+` recommended | `npm run seed` uses `node --env-file=.env` (Node ≥ 20.6) and the script calls `process.loadEnvFile` (Node ≥ 20.12 / 21.7). Developed and verified on `v25.8.0`. |
| npm | Any version compatible with the lockfile | Developed with npm `11.7.0`. |
| Browser | Modern evergreen browser | Uses ES modules, `import.meta.env`, optional chaining, `Intl.DateTimeFormat`, `File.arrayBuffer`, `Blob`, `URL.createObjectURL`, CSS custom properties and `clamp()`. |
| Firebase CLI | Latest via `npx firebase-tools` | Invoked through `npx` so it is not a project dependency. Requires interactive login (`npx firebase-tools login`) on a developer machine. |

## 3. Firebase Services

### 3.1 Services Used

| Service | Configuration | Where used |
| --- | --- | --- |
| Firebase Authentication | Email/Password provider | `src/firebase/config.js` (`getAuth(app)`), `src/services/authService.js`, `src/context/AuthContext.jsx` (`onAuthStateChanged`), `scripts/seedJobs.mjs` (`signInWithEmailAndPassword`, `signOut`). |
| Cloud Firestore | Database ID `default` (Enterprise edition, Firestore Native) | `src/firebase/config.js` (`getFirestore(app, 'default')`), all service files, `scripts/seedJobs.mjs` (`getFirestore(app, 'default')`). |
| Firebase Hosting | `public: "dist"`, SPA rewrite, predeploy `npm run build` | `firebase.json`, `.firebaserc`, `npm run deploy`. |

### 3.2 Services and Products Not Used

- Firebase Cloud Storage (the CV is stored as `Bytes` in Firestore instead).
- Firebase Cloud Functions (all logic is client-side + Security Rules).
- Firebase App Check.
- Firebase Analytics, Crashlytics, Performance Monitoring, Remote Config, Cloud Messaging.
- Firebase Emulator Suite (no `emulators` block in `firebase.json`).
- Firestore realtime listeners (`onSnapshot`), transactions (`runTransaction`) and offline persistence configuration.
- Firestore composite indexes (no `firestore.indexes.json`; queries use single-field equality filters).

### 3.3 Firebase SDK Imports Inventory

| SDK path | Symbols imported | Files |
| --- | --- | --- |
| `firebase/app` | `initializeApp` | `src/firebase/config.js`, `scripts/seedJobs.mjs` |
| `firebase/auth` | `getAuth`, `onAuthStateChanged`, `createUserWithEmailAndPassword`, `signInWithEmailAndPassword`, `signOut`, `deleteUser` | `config.js`, `AuthContext.jsx`, `authService.js`, `seedJobs.mjs` |
| `firebase/firestore` | `getFirestore`, `collection`, `doc`, `getDoc`, `getDocs`, `query`, `where`, `addDoc`, `setDoc`, `updateDoc`, `writeBatch`, `serverTimestamp`, `Timestamp`, `Bytes` | `config.js`, `AuthContext.jsx`, `authService.js`, `jobService.js`, `applicationService.js`, `interviewService.js`, `reportService.js`, `seedJobs.mjs` |

`deleteDoc`, `onSnapshot`, `runTransaction`, `orderBy`, `limit` and pagination helpers are not imported anywhere.

### 3.4 Browser Platform APIs Used Directly

| API | Where | Purpose |
| --- | --- | --- |
| `Intl.DateTimeFormat('en-GB', …)` | `src/utils/validators.js` | Date and date-time formatting (`formatDate`, `formatDateTime`). |
| `File.arrayBuffer()` | `src/components/applications/ApplyForm.jsx` → `FileUpload` → `applicationService.readCvBytes` | Read the selected CV for signature check and Firestore storage. |
| `Blob`, `URL.createObjectURL`, `URL.revokeObjectURL` | `src/services/applicationService.js` (`downloadCv`) | Build a temporary PDF download link from stored bytes. |
| `document.createElement('a')` + `.click()` | `downloadCv` | Trigger the browser download of the CV. |
| `window.print()` | `src/pages/admin/Reports.jsx` | Print / save the report as PDF. |
| `window.scrollTo` | `PublicLayout.jsx`, `AdminLayout.jsx` | Scroll to top on route change. |
| `document.body.style.overflow` | `Modal.jsx`, `AdminLayout.jsx` | Lock background scrolling while a modal or the phone sidebar is open. |
| `document.addEventListener('keydown')` | `Modal.jsx` | Close a modal with `Escape`. |

## 4. Styling Approach

- **Design tokens** are CSS custom properties on `:root` in `src/styles/global.css` (`--primary: #0b6b3a`, `--primary-dark: #084d2a`, `--primary-soft: #e6f2eb`, `--background: #f6f8f7`, `--surface: #ffffff`, text, borders, semantic danger/warning/info/success/grey/gold, shadows, radii and `--max-width: 1140px`).
- **Class naming** is lowercase kebab-case. Page/layout blocks are prefixed (`admin-*`, `job-*`, `application-*`, `report-*`, `form-*`, `search-*`), state or variant classes are separate words (`btn-primary`, `btn-sm`, `badge-open`, `status-shortlisted`, `has-error`, `is-active` not used).
- **Import order** is fixed in `src/App.jsx`: `global.css` → `forms.css` → `admin.css`. Later files override earlier ones where selectors overlap.
- **Responsive design** uses max-width media queries only (desktop-first): `960px`, `900px`, `800px`, `760px`, `720px`, `680px`, `640px`, `600px`, `480px` across the three files.
- **Print design** is implemented in `@media print` blocks in `global.css` and `admin.css` (see [UI_UX_DOCUMENTATION.md](./UI_UX_DOCUMENTATION.md#print-design)).

## 5. Scripting and Tooling

| Tool | How it is invoked | Notes |
| --- | --- | --- |
| Vite CLI (`vite`) | `npm run dev`, `npm run build`, `npm run preview` | `dev` uses `--open`. |
| Node.js | `node --env-file=.env scripts/seedJobs.mjs` | ES module (`.mjs`); imports Firebase SDK from `node_modules`; uses `node:fs` (`existsSync`) and `node:path` (`resolve`). |
| Firebase CLI | `npx firebase-tools deploy` / `npx --yes firebase-tools …` | Deploys Hosting and Firestore rules defined in `firebase.json` for project `nimcos-recruitment` (`.firebaserc`). |

## 6. Architectural Trade-offs

| Decision | Benefit | Cost / limitation |
| --- | --- | --- |
| Direct client-to-Firebase communication | No server to build, host or maintain; fast development; Spark plan friendly. | All business logic runs in the browser; integrity depends on Security Rules; admin reads load whole collections. |
| Firestore Security Rules as the trust boundary | Strong per-document checks (ID scheme, profile snapshot, CV size, job open). | Rules cannot easily express the full status-transition graph or validate every snapshot field; rule helper functions using `get()`/`existsAfter()` count as document reads. |
| Store CVs as Firestore `Bytes` (≤ 700 KB) | No Cloud Storage setup or billing (Spark plan); CV saved atomically with application. | 1 MiB Firestore document limit forces small files; no preview; CVs are only readable by admins. |
| Plain CSS with custom properties | Zero styling dependencies; full control; small bundle. | No utility classes or theming system; styles are global and can collide if class names are reused. |
| React Context for auth only | Simple and sufficient for a single global concern. | Every auth change re-renders consumers; non-auth state is local to pages and lost on navigation. |
| Client-side sorting and filtering | No composite Firestore indexes; flexible search. | Reads entire collections; does not scale to large data volumes. |
| No realtime listeners | Predictable reads and simple loading states. | Pages do not update automatically when data changes elsewhere; users must refresh/reopen. |
| Vite + React 18 + JavaScript | Fast dev server, mature ecosystem, wide familiarity. | No static type checking; newer major versions (React 19, Vite 6+, Firebase 11+) are available. |

## 7. Version Notes

- `react-router-dom` is declared `^6.28.0` and resolves to `6.30.6` (React Router v6 API, `createBrowserRouter` is not used; JSX `<Routes>` is used).
- `firebase` is on the v10 modular API. The project pins `postcss` and `rollup` through `overrides` to keep the Vite/Rollup toolchain on fixed versions.
- `npm run deploy` does not pin `firebase-tools`; `npx` will download the latest CLI on first use. Use `npx --yes firebase-tools@latest` or a globally installed CLI if you need a predictable version.
- Because the app's Firestore database ID is `default`, any upgrade must preserve `getFirestore(app, 'default')` in `src/firebase/config.js`, `scripts/seedJobs.mjs` and the `"database": "default"` entry in `firebase.json`.
