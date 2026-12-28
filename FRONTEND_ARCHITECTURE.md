# Frontend Architecture

## 1. Overview

The frontend is a single-page application built with React 18 function components and React Router 6. There is no server-rendered layer and no client-side data cache: every page fetches what it needs from Firestore through a service module when it mounts, keeps the result in local state, and updates that state in place after successful writes.

Core characteristics:

- **JavaScript + JSX only** (no TypeScript), default exports, one public component per file.
- **Single global context** (`AuthContext`) for authentication and role; everything else is local component state.
- **Strict layering**: pages/components → services → `src/firebase/config.js` → Firebase SDK. Only `AuthContext` touches Firebase SDK functions directly outside the service layer.
- **Declarative routing** with nested `<Route>` elements, layout routes (`<Outlet />`) and guard components (`ProtectedRoute`, `AdminRoute`).
- **Hand-written CSS** split into three global stylesheets imported once in `App.jsx`.
- **No code splitting**: every page is statically imported in `App.jsx`, producing one JS bundle (plus CSS) at build time.

## 2. Bootstrap and Component Tree

### 2.1 Entry Sequence

1. `index.html` loads `/src/main.jsx` as an ES module into `<div id="root">`.
2. `src/main.jsx` renders:

   ```jsx
   <React.StrictMode>
     <AuthProvider>
       <App />
     </AuthProvider>
   </React.StrictMode>
   ```

3. `AuthProvider` subscribes to `onAuthStateChanged(auth, …)` on mount. `loading` starts as `true` and becomes `false` once Firebase reports the restored session and the profile lookup (if any) finishes.
4. `App` renders `BrowserRouter` → `Routes`. Route guards render a `<Loader />` while `AuthContext.loading` is `true`.
5. `App.jsx` imports `./styles/global.css`, `./styles/forms.css`, `./styles/admin.css` in that order, so styles are applied globally regardless of the active route.

### 2.2 Component Hierarchy

```text
main.jsx
└── React.StrictMode
    └── AuthProvider
        └── App (BrowserRouter > Routes)
            ├── PublicLayout                                   (route element, no path)
            │   ├── Navbar
            │   ├── main
            │   │   ├── flash alert (location.state.flash)
            │   │   └── Outlet
            │   │       ├── "/"                  Home           → Loader | JobList → JobCard
            │   │       ├── "/register"          Register       → FormInput
            │   │       ├── "/login"             Login          → FormInput
            │   │       ├── "/jobs"              Vacancies      → Loader | SearchBar (FormInput ×2) | JobList → JobCard
            │   │       ├── "/jobs/:id"          JobDetails     → Loader | StatusBadge | ApplyForm → FileUpload
            │   │       ├── ProtectedRoute
            │   │       │   └── "/my-applications" MyApplications → Loader | StatusBadge
            │   │       └── "*"                  NotFound (inline component in App.jsx)
            │   └── Footer
            ├── "/admin/login"                   AdminLogin     → FormInput (no layout)
            └── AdminRoute
                └── AdminLayout                                (route element, no path)
                    ├── AdminSidebar (rendered with adminName, open, onClose)
                    ├── header.admin-topbar (menu button, title, admin name, Logout)
                    └── main.admin-content
                        ├── flash alert (location.state.flash)
                        └── Outlet
                            ├── "/admin"                Dashboard    → Loader | StatCard ×6
                            ├── "/admin/jobs"           ManageJobs   → Loader | JobList → JobCard | Modal
                            ├── "/admin/jobs/new"       PostJob      → JobForm → FormInput
                            ├── "/admin/jobs/:id/edit"  PostJob      → Loader | JobForm → FormInput
                            ├── "/admin/applications"   Applications → FormInput | Loader | ApplicationTable | ApplicationCard | Modal
                            ├── "/admin/interviews"     Interviews   → Loader | Modal → InterviewForm → FormInput
                            └── "/admin/reports"        Reports      → Loader | ReportTable (StatusBadge via cell render)
```

A Mermaid view of the same hierarchy:

```mermaid
flowchart TD
    MAIN["main.jsx"] --> SP["React.StrictMode"] --> AP["AuthProvider"] --> APP["App (BrowserRouter + Routes)"]
    APP --> PL["PublicLayout"]
    APP --> AL["AdminLogin"]
    APP --> AR["AdminRoute"]
    PL --> NAV["Navbar"]
    PL --> FOOT["Footer"]
    PL --> PUB["Public pages via Outlet"]
    PUB --> HOME["Home → JobList → JobCard"]
    PUB --> REG["Register"]
    PUB --> LOGIN["Login"]
    PUB --> VAC["Vacancies → SearchBar + JobList"]
    PUB --> JD["JobDetails → ApplyForm → FileUpload"]
    PUB --> PR["ProtectedRoute → MyApplications"]
    PUB --> NF["NotFound"]
    AR --> ADL["AdminLayout"]
    ADL --> SIDE["AdminSidebar"]
    ADL --> ADM["Admin pages via Outlet"]
    ADM --> DASH["Dashboard → StatCard"]
    ADM --> MJ["ManageJobs → JobList + Modal"]
    ADM --> PJ["PostJob → JobForm"]
    ADM --> APPS["Applications → ApplicationTable + ApplicationCard + Modal"]
    ADM --> INT["Interviews → Modal → InterviewForm"]
    ADM --> REP["Reports → ReportTable"]
```

## 3. Layering and Responsibilities

| Layer | Files | Responsibility | May import |
| --- | --- | --- | --- |
| Entry | `src/main.jsx` | Mount React, wrap providers. | React, ReactDOM, `App`, `AuthProvider`. |
| Routing | `src/App.jsx` | Define every route, layout and guard; import CSS. | React Router, layouts, guards, pages, styles. |
| Layouts | `src/layouts/PublicLayout.jsx`, `AdminLayout.jsx` | Chrome around pages, flash alerts, scroll handling, admin sidebar state and logout. | React Router, `useAuth`, child components, `AdminSidebar`. |
| Guards | `src/components/routes/ProtectedRoute.jsx`, `AdminRoute.jsx` | Block render until auth is resolved, then allow or redirect with `state.from`. | `useAuth`, `Loader`, React Router. |
| Pages | `src/pages/applicant/*`, `src/pages/admin/*` | Own screen state (data, loading, errors, filters, modals), call services, compose components. | React hooks, services, utils, components, `useAuth`. |
| Feature components | `src/components/jobs/*`, `applications/*`, `admin/*`, `common/*` | Presentational and form logic; most are fully controlled via props. `ApplyForm` also calls `applyForJob`. | React, React Router, utils, services (`ApplyForm` only). |
| Auth context | `src/context/AuthContext.jsx`, `src/hooks/useAuth.js` | Authentication state, role detection, auth actions. | React, `firebase/auth` (`onAuthStateChanged`), `firebase/firestore` (`doc`, `getDoc`), `authService`, `config`. |
| Services | `src/services/*.js` | All Auth and Firestore operations (except the profile lookup in `AuthContext`), validation guards for operations, error-code-to-message translation. | `firebase/*`, `config`, `utils`. |
| Firebase config | `src/firebase/config.js` | Create the Firebase app, `auth` and `db` (`getFirestore(app, 'default')`) once. | `firebase/app`, `firebase/auth`, `firebase/firestore`. |
| Utilities | `src/utils/constants.js`, `validators.js`, `shortlist.js` | Pure constants, validators, formatters, date helpers and the shortlisting rule. | `constants` ↔ `validators`/`shortlist` only; no React or Firebase. |

**Import discipline observed in the code:**

- No page imports `firebase/*` directly. All persistence goes through `src/services/*`.
- No component imports `firebase/*` directly. `ApplyForm` is the only component that imports a service (`applyForJob`); the remaining components receive data and callbacks as props.
- `AuthContext` is the single deliberate exception to "services own Firebase access": it reads `admins/{uid}` and `applicants/{uid}` with `getDoc` and subscribes to `onAuthStateChanged` because role detection drives global state.

## 4. Routing Architecture

- `BrowserRouter` wraps the route table (`src/App.jsx`). No `HashRouter`, no data router (`createBrowserRouter`), no lazy routes.
- Layout routes have no `path`; they render chrome and an `<Outlet />` for child routes.
- Public routes (`/`, `/register`, `/login`, `/jobs`, `/jobs/:id`, `*`) render inside `PublicLayout`.
- `/my-applications` is a child of the public layout, wrapped in a pathless `<Route element={<ProtectedRoute />}>`.
- `/admin/login` is a top-level route outside any layout (custom centered card with its own brand block).
- Admin routes are nested under `<Route element={<AdminRoute />}>` → `<Route element={<AdminLayout />}>`.
- Guard redirects store the attempted location in `state.from` so login pages can return the user to where they were headed (see [PAGES_AND_ROUTES.md](./PAGES_AND_ROUTES.md#4-guards-and-redirects)).
- Full route detail is in [PAGES_AND_ROUTES.md](./PAGES_AND_ROUTES.md).

## 5. Authentication State Architecture

`AuthProvider` (`src/context/AuthContext.jsx`) exposes the context value:

```js
{ user, profile, isAdmin, loading, register, login, loginAdmin, logout }
```

| Field / action | Type | Meaning |
| --- | --- | --- |
| `user` | Firebase `User` or `null` | Signed-in Auth user. |
| `profile` | Object or `null` | Admin document (`admins/{uid}`) or applicant document (`applicants/{uid}`) with `id` added. |
| `isAdmin` | Boolean | True when `admins/{uid}` exists. |
| `loading` | Boolean | True while the session is being restored or the profile fetched. |
| `register(formData)` | `async` | Calls `registerApplicant`, then loads the new user's profile. |
| `login(email, password)` | `async` | Calls `loginUser`, then loads the profile. Returns the profile result `{ role, isAdmin, profile }` or `null`. |
| `loginAdmin(email, password)` | `async` | Calls `loginAdminRequest`, then loads the profile. |
| `logout()` | `async` | Calls `logoutUser`, invalidates in-flight profile requests, resets state. |

Key implementation details:

- **Role detection** (`fetchUserProfile`): reads `admins/{uid}` and `applicants/{uid}` in parallel with `getDoc`. If the admin document exists the user is an admin (even if an applicant document also existed); otherwise if the applicant document exists the user is an applicant; otherwise `{ role: null, isAdmin: false, profile: null }`.
- **Stale response protection**: `requestRef` holds an incrementing request number. Each `loadProfile` captures its own `requestId` and only applies state if it is still current. `logout()` also increments the counter. This prevents a slow profile fetch from overwriting a newer login/logout.
- **Session restore**: `onAuthStateChanged` calls `loadProfile(firebaseUser)` on sign-in, sign-out and token refresh; errors from the observer reset auth state and stop loading.
- **Loading semantics**: `loading` starts `true`, becomes `true` again whenever a signed-in user's profile is loading, and `false` after the profile resolves or fails, or immediately when there is no user.
- **Error semantics**: a failed profile load logs `Could not load the user profile:` and leaves `profile = null`, `isAdmin = false`; the user stays signed in. Auth action failures are thrown as `Error` with user-facing messages from `authService`.

Consumers use `useAuth()` (`src/hooks/useAuth.js`), which throws `useAuth must be used inside an AuthProvider` when called outside the provider.

## 6. State Management Strategy

| State type | Technique | Examples |
| --- | --- | --- |
| Global auth state | Context + `useState` + `useMemo` value | `user`, `profile`, `isAdmin`, `loading`. |
| Server data per page | `useState` + `useCallback` loader + `useEffect` | `jobs`, `applications`, `interviews`, `stats`, `report`. |
| Derived data | `useMemo` | `departments` and `filteredJobs` (`Vacancies.jsx`), `jobOptions`, `filteredApplications`, `shortlistJob`, `shortlistInfo` (`Applications.jsx`), `awaitingInterview`, `scheduledInterviews` (`Interviews.jsx`). |
| Form state | One `formData` object + `errors` object + `formError` + `submitting` | `Register`, `Login`, `AdminLogin`, `JobForm`, `InterviewForm`. |
| UI state | Local booleans / objects | `menuOpen` (Navbar), `sidebarOpen` (AdminLayout), `showShortlistModal`, `statusTarget`, `jobToClose`, `formTarget`. |
| Cross-page messages | Navigation `state.flash` read by layouts | Post-login, post-registration, job saved/updated, admin login. |
| In-page messages | `message` (success) and `actionError` / `error` state | Applications, Interviews, ManageJobs. |

No Redux/Zustand/Context beyond auth, no React Query/SWR, no URL-synced filters (except the `?application=` handoff described below), and no persisted UI state.

### 6.1 Standard Data-Loading Pattern

Every data-driven page follows the same shape:

```js
const [data, setData] = useState(initial)
const [loading, setLoading] = useState(true)
const [error, setError] = useState('')

const loadData = useCallback(async () => {
  setLoading(true)
  setError('')
  try {
    setData(await serviceCall())
  } catch (err) {
    setError(err?.message || 'Unable to load … Please try again.')
    setData(initial)
  } finally {
    setLoading(false)
  }
}, [])

useEffect(() => { loadData() }, [loadData])
```

Pages render in this order: loader while `loading`, an error alert with a **Try Again** button when `error` is set, an empty state when the list is empty, otherwise the content. Pages with a manual refresh button (`Dashboard`, `ManageJobs` via modal flows, `Applications`, `Interviews`, `Reports`) call the same loader again and disable the button while loading.

### 6.2 Standard Mutation Pattern

1. Set a busy flag (`submitting`, `closing`, `updatingStatus`, `shortlisting`, `downloadingId`) and clear the previous error.
2. `try`: call the service function.
3. On success: update local state to reflect the change (map/replace the affected item or merge a new map entry), close the modal, set a success `message`, and clear the busy flag in `finally`. No re-fetch occurs.
4. On error: store the error message in modal-scoped or page-scoped error state so the user can retry without losing context.

Two deliberate re-checks happen before writing:

- `Applications.handleConfirmStatusChange` re-validates the transition with `getManualStatusOptions(application.status)` before calling `updateApplicationStatus`.
- `runShortlisting` in the service re-validates deadline and rules regardless of what the page computed for display.

### 6.3 The `?application=` Handoff

`ApplicationTable` and `ApplicationCard` link a `Shortlisted` row to `/admin/interviews?application=<encoded application id>`. `Interviews.jsx` reads `useSearchParams()`, waits until applications and interviews are loaded, opens the schedule modal for a `Shortlisted` application, or the reschedule modal for an `Invited for Interview` application that already has an interview, then clears the query string with `setSearchParams({}, { replace: true })` so the modal does not reopen.

## 7. Forms and Validation Architecture

- **Controlled inputs only.** `FormInput` is a single field abstraction supporting `text`-like inputs, `select` (with a placeholder option) and `textarea`. It renders the label, required asterisk, hint or error text (mutually exclusive), and sets `aria-invalid` and `aria-describedby`.
- **Validators are pure functions** in `src/utils/validators.js`, returning an empty string when valid or a message when invalid. The same validators are reused on blur and on submit, and several are reused inside services (`validateCvFile` in `applyForJob`; `validateInterviewDate/Time/Venue` in `scheduleInterview`) so UI and service enforce the same rules.
- **Per-form error pattern**:
  - `handleChange` clears the error for the edited field; `Register` additionally re-validates `confirmPassword` when the password changes and a confirmation already exists.
  - `handleBlur` validates the blurred field.
  - `handleSubmit` validates every field, stores the full `errors` object, and returns early if any error is truthy.
  - Service failures are shown in a form-level `alert alert-error` (`formError`), while `submitting` disables buttons and changes button labels.
- **Cross-field and contextual validation**:
  - `validateConfirmPassword(password, confirmPassword)`.
  - `validateDeadline(value, allowPast)`: new jobs disallow past dates; edit mode allows keeping or setting an earlier date (`JobForm` passes `isEdit`).
  - `InterviewForm` limits the date picker with `min={getTodayInputValue()}` and re-validates in the service.
- `JobForm` converts `qualificationRequired` and `minExperience` to `Number` before calling `onSubmit`; `Register` converts `qualification` and `experience` to `Number` before calling `register`.

## 8. Error Handling Architecture

1. **Service layer translation.** Each service has an internal error mapper that inspects `error.code` and returns a friendly sentence:
   - `permission-denied` → role-specific permission message (e.g. "You do not have permission to manage interviews. Admin access is required.").
   - `not-found` → "Cloud Firestore is not set up for this project yet. Create the Firestore database in the Firebase console and publish firestore.rules, then try again."
   - `unavailable` / `deadline-exceeded` → "The server could not be reached. Check your internet connection and try again."
   - otherwise `error.message` or a function-specific fallback.
   Services wrap failures in `throw new Error(friendlyMessage)`, so pages only handle `Error` objects with user-ready messages and can always fall back with `err?.message || '…'`.
2. **Auth errors** are mapped centrally in `getAuthErrorMessage` (`authService.js`) for registration, login, admin login and logout messages (including `auth/…` codes, `permission-denied` and `not-found`).
3. **Operation-specific guards** provide precise messages, for example:
   - `applyForJob`: "This vacancy is no longer accepting applications.", "You have already applied for this vacancy.", "The selected file is not a valid PDF document.", and a dedicated `permission-denied` message explaining that the vacancy may have closed, the profile may be out of date, or the applicant may already have applied.
   - `updateApplicationStatus`: blocks setting `Invited for Interview` manually; reports the invalid transition.
   - `runShortlisting`: blocks before deadline and when there are no pending applications.
   - `scheduleInterview`: only `Shortlisted` or `Invited for Interview`; validates date/time/venue.
   - `registerApplicant`: if saving the profile fails, it deletes the just-created Auth user (falling back to sign-out) so the email can be reused.
4. **Presentation.** Errors render inside `role="alert"` containers (`alert alert-error`); success messages use `role="status"` (`alert alert-success`), and informational messages use `alert-info` / `alert-warning`. Modals keep their own error state so the dialog stays open on failure.
5. **Logging.** Non-user-facing failures are logged with `console.error` (profile load, auth state error, admin check failure, logout failure, interview details fallback, cleanup failures). There is no error reporting service and no React error boundary; a render error would blank the app.

## 9. Styling Architecture

| File | Scope | Key contents |
| --- | --- | --- |
| `src/styles/global.css` | Public site + shared components + global print | Tokens (`:root`), reset/base, layout helpers, buttons, cards/grids, alerts, badges/status badges, public navbar, footer, hero, loader/empty states, modal, job cards/search/detail, application cards/interview box, `@media print`. |
| `src/styles/forms.css` | Forms | `form-card`, `auth-brand`, `form-header`, fields/labels/hints/errors, inputs/selects/textareas and focus/error/disabled states, `form-grid-2/3`, `form-actions`, `form-footer`, file upload styles. |
| `src/styles/admin.css` | Admin shell + admin widgets | `admin-shell`, sidebar/brand/nav/overlay, topbar, content, panels, filters, `shortlist-*`, stat cards, tables, reports, applications table/cards switch, interview form target, print-only helpers and print rules. |

- **Tokens** are declared once in `global.css` and consumed everywhere (`var(--primary)`, `var(--radius)`, etc.).
- **Cascade order**: `global.css` → `forms.css` → `admin.css`. Admin overrides that rely on this order include `.form-panel` max-width, `.search-bar .form-field` etc.
- **No CSS Modules or scoped styles**; all selectors are global. Uniqueness comes from prefixed class names and page-specific parent classes (for example `.report-section .data-table th`).
- **Responsive strategy**: desktop-first `max-width` media queries at `960px`, `900px`, `800px`, `760px`, `720px`, `680px`, `640px`, `600px`, and `480px` depending on the file. Key behaviour: hamburger navigation below 960px, admin sidebar becomes an off-canvas drawer below 960px, Applications switches from `ApplicationTable` to `ApplicationCard` at ≤ 760px, form grids collapse at ≤ 720px/600px, grids collapse to one column at ≤ 680px.
- **Print strategy**: `@media print` hides navigation, buttons and `.no-print`; `admin.css` reveals `.print-only` elements (the report print header); tables are restyled for paper; `.panel` and `tr` avoid breaking inside; `.report-heading` avoids a break after it. Reports call `window.print()` to open the browser print dialog (user can print or save as PDF).
- Full design system detail is in [UI_UX_DOCUMENTATION.md](./UI_UX_DOCUMENTATION.md).

## 10. Navigation, Flash Messages and Scroll Behaviour

| Mechanism | Implementation |
| --- | --- |
| Programmatic navigation | `useNavigate()` in pages/layouts; success redirects use `{ replace: true, state: { flash: '…' } }` so the back button does not return to the submitted form. |
| Flash alerts | `PublicLayout` and `AdminLayout` read `location.state?.flash` and render it as `alert alert-success` with `role="status"` at the top of the content. There is no auto-dismiss and no clearing of history state. |
| Return-to-origin | `ProtectedRoute` → `/login` with `state.from`; `AdminRoute` → `/admin/login` with `state.from`; Job Details login/register links pass `state={{ from: location }}`; `Login` and `Register` forward `location.state` to each other. |
| Scroll reset | `PublicLayout` and `AdminLayout` call `window.scrollTo(0, 0)` when `location.pathname` changes. |
| Menu closing | `Navbar` closes the mobile menu on pathname change; `AdminLayout` closes the phone sidebar on pathname change. |
| Scroll lock | `Modal` and the open phone sidebar (`AdminLayout`) lock `document.body.style.overflow` and restore the previous value on cleanup. |
| Escape handling | `Modal` registers a `keydown` listener while open and calls `onClose` on `Escape`. |

## 11. Modal and Confirmation Pattern

`Modal` is used for four dialogs:

| Page | Modal | Content | Actions |
| --- | --- | --- | --- |
| ManageJobs | Close job confirmation | Job title, warning, note that the job can be reopened by editing, optional close error | Cancel / Yes, Close Job |
| Applications | Automatic shortlisting confirmation | Job requirements, deadline, pending count, explanation of the rule, optional error | Cancel / Yes, Run Shortlisting |
| Applications | Manual status change confirmation | Applicant, job, current → new status, terminal warning for Not Selected, optional error | Cancel / Yes, Change Status (danger style for Not Selected) |
| Interviews | Schedule / reschedule interview (`wide`) | `InterviewForm` | Form buttons (Schedule Interview / Save New Interview Details / Cancel) |

Each page tracks its target state (`jobToClose`, `showShortlistModal`, `statusTarget`, `formTarget`) and prevents closing while the write is in flight (`if (closing) return`, `disabled={closing}`, etc.). The `InterviewForm` is keyed by `${application.id}-${schedule|reschedule}` so its local state resets when the target changes.

## 12. Performance and Rendering Notes

- **Single bundle**: static imports mean no route-level code splitting; Vite still tree-shakes and minifies. Firebase is the largest dependency.
- **StrictMode**: in development, effects run twice. Loaders are idempotent; `JobDetails` uses a `cancelled` flag to ignore stale application-check results; `AuthContext` uses `requestRef` to discard stale profile results.
- **Read volume**: several screens load entire collections (`getAllJobs`, `getAllApplications`, `getAllInterviews`, dashboard/report reads). This is simple but not paginated; see [TECHNICAL_AUDIT.md](./TECHNICAL_AUDIT.md).
- **Memoisation**: `useMemo` is used for derived lists and options, `useCallback` for loaders and context actions, and the context value is memoised to avoid unnecessary consumer re-renders.
- **Inline handlers** are common in JSX (`onClick={() => …}`), which is acceptable at this scale.
- **No `React.memo`** on list item components; lists are small in the intended use case.

## 13. Accessibility Architecture (Summary)

- Semantic landmarks: `<header>`, `<nav>`, `<main>`, `<aside>`, `<footer>`.
- Form fields use `<label htmlFor>`, `aria-invalid`, `aria-describedby`, `aria-hidden` required markers, and error text with `role="alert"`.
- Mobile toggles expose `aria-expanded` and `aria-controls`/`aria-label`.
- Modal uses `role="dialog"`, `aria-modal="true"`, `aria-labelledby="modal-title"` and a labelled close button, but does not implement a focus trap or focus restore.
- Global `:focus-visible` outline (`3px solid rgba(11, 107, 58, 0.35)`).
- Status icons/badges are text labels as well as colour.
- Details and known gaps are in [UI_UX_DOCUMENTATION.md](./UI_UX_DOCUMENTATION.md#6-accessibility).

## 14. Extending the Frontend

| Task | Steps |
| --- | --- |
| Add a public page | Create `src/pages/applicant/MyPage.jsx`; add `<Route path="/my-page" element={<MyPage />} />` inside the `PublicLayout` route in `src/App.jsx`; add a link in `Navbar`/`Footer` if needed; load data through a service. |
| Add an admin page | Create `src/pages/admin/MyAdminPage.jsx`; add the route as a child of the `AdminLayout` route (it inherits `AdminRoute`); add a link object to `adminLinks` in `AdminSidebar.jsx`. |
| Add a business operation | Add an exported async function to the relevant service (or a new `xxxService.js`), validate inputs, map Firebase error codes to friendly messages, and return plain data. Call it from the page with the standard mutation pattern. |
| Add a route guard | Compose a new guard component that renders `<Loader />` while `loading`, redirects when not allowed, and renders `<Outlet />` otherwise. |
| Add styles | Append to the matching stylesheet using existing tokens and kebab-case class names; respect the import order in `App.jsx`. |
| Add a global concern | Prefer a dedicated context provider wrapped in `main.jsx` next to `AuthProvider`; avoid adding Firebase calls to components. |

## 15. Related Documents

- [COMPONENT_DOCUMENTATION.md](./COMPONENT_DOCUMENTATION.md) — every component's props, state and hooks.
- [PAGES_AND_ROUTES.md](./PAGES_AND_ROUTES.md) — routes, guards and page behaviour.
- [DATA_FLOW_AND_WORKFLOWS.md](./DATA_FLOW_AND_WORKFLOWS.md) — sequence diagrams for each process.
- [UI_UX_DOCUMENTATION.md](./UI_UX_DOCUMENTATION.md) — design tokens, responsiveness, accessibility and print.
- [DATABASE_DOCUMENTATION.md](./DATABASE_DOCUMENTATION.md) — collections touched by the services.
