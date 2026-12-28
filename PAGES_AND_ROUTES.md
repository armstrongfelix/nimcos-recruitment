# Pages and Routes

The route table is defined in `src/App.jsx` with React Router 6 (`BrowserRouter`, `<Routes>`, nested `<Route>` elements, `<Outlet />`). This document lists every route, the guards and redirects that protect it, and the UI, data and actions of each page.

## 1. Route Configuration

### 1.1 Route Table

| Path | Page component | File | Layout | Guard | Access |
| --- | --- | --- | --- | --- | --- |
| `/` | `Home` | `src/pages/applicant/Home.jsx` | `PublicLayout` | — | Public |
| `/register` | `Register` | `src/pages/applicant/Register.jsx` | `PublicLayout` | — | Public |
| `/login` | `Login` | `src/pages/applicant/Login.jsx` | `PublicLayout` | — | Public |
| `/jobs` | `Vacancies` | `src/pages/applicant/Vacancies.jsx` | `PublicLayout` | — | Public |
| `/jobs/:id` | `JobDetails` | `src/pages/applicant/JobDetails.jsx` | `PublicLayout` | — | Public (applying requires an applicant account) |
| `/my-applications` | `MyApplications` | `src/pages/applicant/MyApplications.jsx` | `PublicLayout` | `ProtectedRoute` | Signed-in non-admin user |
| `*` (unmatched) | `NotFound` (inline in `App.jsx`) | `src/App.jsx` | `PublicLayout` | — | Public |
| `/admin/login` | `AdminLogin` | `src/pages/admin/AdminLogin.jsx` | None (standalone) | — | Public |
| `/admin` | `Dashboard` | `src/pages/admin/Dashboard.jsx` | `AdminLayout` | `AdminRoute` | Admin only |
| `/admin/jobs` | `ManageJobs` | `src/pages/admin/ManageJobs.jsx` | `AdminLayout` | `AdminRoute` | Admin only |
| `/admin/jobs/new` | `PostJob` (create mode) | `src/pages/admin/PostJob.jsx` | `AdminLayout` | `AdminRoute` | Admin only |
| `/admin/jobs/:id/edit` | `PostJob` (edit mode) | `src/pages/admin/PostJob.jsx` | `AdminLayout` | `AdminRoute` | Admin only |
| `/admin/applications` | `Applications` | `src/pages/admin/Applications.jsx` | `AdminLayout` | `AdminRoute` | Admin only |
| `/admin/interviews` | `Interviews` | `src/pages/admin/Interviews.jsx` | `AdminLayout` | `AdminRoute` | Admin only |
| `/admin/reports` | `Reports` | `src/pages/admin/Reports.jsx` | `AdminLayout` | `AdminRoute` | Admin only |

### 1.2 Route Hierarchy

```text
BrowserRouter
└── Routes
    ├── Route (element: PublicLayout)
    │   ├── Route path="/"                element: Home
    │   ├── Route path="/register"        element: Register
    │   ├── Route path="/login"           element: Login
    │   ├── Route path="/jobs"            element: Vacancies
    │   ├── Route path="/jobs/:id"        element: JobDetails
    │   ├── Route (element: ProtectedRoute)
    │   │   └── Route path="/my-applications" element: MyApplications
    │   └── Route path="*"                element: NotFound
    ├── Route path="/admin/login"         element: AdminLogin
    └── Route (element: AdminRoute)
        └── Route (element: AdminLayout)
            ├── Route path="/admin"              element: Dashboard
            ├── Route path="/admin/jobs"         element: ManageJobs
            ├── Route path="/admin/jobs/new"     element: PostJob
            ├── Route path="/admin/jobs/:id/edit" element: PostJob
            ├── Route path="/admin/applications" element: Applications
            ├── Route path="/admin/interviews"   element: Interviews
            └── Route path="/admin/reports"      element: Reports
```

| URL Path | Layout | Guard |
| --- | --- | --- |
| `/`, `/register`, `/login`, `/jobs`, `/jobs/:id`, `/my-applications`, `*` | Public (Navbar + Footer, flash region) | None, except `/my-applications` → `ProtectedRoute` |
| `/admin/login` | None | None |
| `/admin`, `/admin/jobs`, `/admin/jobs/new`, `/admin/jobs/:id/edit`, `/admin/applications`, `/admin/interviews`, `/admin/reports` | Admin (sidebar + top bar + flash region) | `AdminRoute` |

### 1.3 URL Parameters, Query Parameters and Location State

| Location | Parameter / state | Used by | Purpose |
| --- | --- | --- | --- |
| `/jobs/:id`, `/admin/jobs/:id/edit` | `:id` (`useParams`) | `JobDetails`, `PostJob` | Job document ID. |
| `/admin/interviews` | `?application=<applicationId>` (`useSearchParams`) | `Interviews` | Opens the schedule modal for a `Shortlisted` application or the reschedule modal for an `Invited for Interview` application that has an interview; the parameter is then removed with `replace: true`. |
| Login, register, admin login links | `location.state.from` (React Router location object) | `Login`, `Register`, `AdminLogin`, guards, `JobDetails` | Return path after authentication. |
| Any redirect with `state.flash` | `location.state.flash` (string) | `PublicLayout`, `AdminLayout` | One-time success banner rendered above the page content. |

## 2. Layout Routes

### 2.1 `PublicLayout` (`src/layouts/PublicLayout.jsx`)

- Renders `Navbar` → `<main>` with optional flash alert + `<Outlet />` → `Footer`.
- Scrolls to the top (`window.scrollTo(0, 0)`) when `location.pathname` changes.
- Flash messages are displayed in a `.flash-region` container directly under the navbar.

### 2.2 `AdminLayout` (`src/layouts/AdminLayout.jsx`)

- Renders `AdminSidebar` + `.admin-main` containing:
  - `.admin-topbar`: hamburger button (toggles the phone sidebar), "Administration" title, admin display name, `Logout` button.
  - `.admin-content`: optional flash alert (`location.state.flash`) then `<Outlet />`.
- Admin display name priority: `profile.fullname` → `profile.name` → `user.email` → `'Administrator'`.
- Logout signs out through `useAuth().logout()` and navigates to `/admin/login` with `replace: true`.
- On navigation the sidebar closes and the window scrolls to the top. While the sidebar is open on a phone, body scrolling is locked.
- The sidebar (`AdminSidebar`) lists: Dashboard (`/admin`, exact match), Manage Jobs, Applications, Interviews, Reports.

### 2.3 Standalone `/admin/login`

`/admin/login` is rendered outside both layouts: no public navbar/footer and no admin sidebar. It is a centered `.form-card` with its own brand header and a link back to `/`.

## 3. Guards

### 3.1 `ProtectedRoute` (`src/components/routes/ProtectedRoute.jsx`)

| Auth state (`AuthContext`) | Result |
| --- | --- |
| `loading === true` | Renders a centered `Loader` with "Checking your session...". |
| `user` is `null` | `<Navigate to="/login" replace state={{ from: location }} />`. |
| `user` exists and `isAdmin` is `true` | `<Navigate to="/admin" replace />`. |
| `user` exists and `isAdmin` is `false` | Renders the child route (`/my-applications`). |

### 3.2 `AdminRoute` (`src/components/routes/AdminRoute.jsx`)

| Auth state (`AuthContext`) | Result |
| --- | --- |
| `loading === true` | Renders a centered `Loader` with "Checking admin access...". |
| `user` is `null` or `isAdmin` is `false` | `<Navigate to="/admin/login" replace state={{ from: location }} />`. |
| `user` exists and `isAdmin` is `true` | Renders `AdminLayout` and the child admin route. |

A signed-in applicant trying to open `/admin` is redirected to `/admin/login`. If they submit applicant credentials there, `loginAdmin` throws "Access denied. This account is not an administrator." and signs the account out.

## 4. Guards and Redirects

### 4.1 Redirect Rules

| Trigger | Source | Destination | State passed |
| --- | --- | --- | --- |
| Visitor opens `/my-applications` | `ProtectedRoute` | `/login` | `state.from = location` |
| Admin opens `/my-applications` | `ProtectedRoute` | `/admin` | — |
| Visitor or applicant opens any `/admin/*` route (except `/admin/login`) | `AdminRoute` | `/admin/login` | `state.from = location` |
| Applicant logs in on `/login` | `Login` | `location.state?.from?.pathname || '/jobs'` | `flash: 'Logged in successfully.'` |
| Admin logs in on `/login` (same form, admin credentials) | `Login` | `/admin` | `flash: 'Admin login successful.'` |
| Registration succeeds | `Register` | `location.state?.from?.pathname` if set and **not** starting with `/admin`; otherwise `/jobs` (falls back for missing `from`) | `flash: 'Account created successfully. Welcome to NIMCOS!'` |
| Admin logs in on `/admin/login` | `AdminLogin` | `location.state?.from?.pathname` if it starts with `/admin` and is not `/admin/login`; otherwise `/admin` | `flash: 'Admin login successful.'` |
| Admin logs out (admin layout) | `AdminLayout` | `/admin/login` | — |
| Any user logs out (public navbar) | `Navbar` | `/` | — |
| Job saved or updated | `PostJob` | `/admin/jobs` | `flash: 'Job posted successfully.'` / `'Job updated successfully.'` |
| Unmatched URL | Router | `NotFound` inside `PublicLayout` | — |

All programmatic redirects use `{ replace: true }` where noted in code, so the browser Back button does not return to a completed form or login page.

### 4.2 Example Flow: Visitor Opens a Protected Page

```mermaid
sequenceDiagram
    actor V as Visitor
    participant JD as JobDetails (/jobs/:id)
    participant PR as ProtectedRoute
    participant LG as Login (/login)
    participant APP as App (Router)

    V->>APP: Open /my-applications
    APP->>PR: Render guard
    PR-->>APP: Navigate /login with state.from = /my-applications
    V->>LG: Enter email and password
    LG->>LG: login() → loadProfile()
    LG-->>APP: Navigate to /my-applications with flash
    APP-->>V: MyApplications renders with "Logged in successfully." flash
```

For the job application flow, an unauthenticated visitor on `/jobs/:id` instead clicks **Login to Apply** or **Create Applicant Account**, which passes `state={{ from: location }}` directly, so after login/registration they return to the job detail page.

### 4.3 Notes on Guard Behaviour

- There is no "already signed in" redirect on `/login`, `/register` or `/admin/login`; a signed-in user can open them. Submitting registration while signed in creates and signs in as a new Auth user.
- A signed-in Auth user with neither an `admins/{uid}` nor an `applicants/{uid}` document is treated as a non-admin (`isAdmin === false`, `profile === null`). `ProtectedRoute` lets them into `/my-applications`, which loads an empty list; `JobDetails` shows a warning asking them to sign out and sign in again instead of the application form.
- Route guards are a UX protection only; the real access control is `firestore.rules` (see [AUTHENTICATION_AND_SECURITY.md](./AUTHENTICATION_AND_SECURITY.md)).

## 5. Access Control Matrix (UI)

| Route group | Visitor | Applicant | Admin | Signed-in, no profile |
| --- | --- | --- | --- | --- |
| Home, Register, Login, Vacancies, Job Details | Yes | Yes | Yes | Yes |
| `/my-applications` | Redirect to `/login` | Yes | Redirect to `/admin` | Yes (empty list) |
| `/admin/login` | Yes | Yes | Yes | Yes |
| `/admin`, `/admin/jobs*`, `/admin/applications`, `/admin/interviews`, `/admin/reports` | Redirect to `/admin/login` | Redirect to `/admin/login` | Yes | Redirect to `/admin/login` |

On Job Details the application panel adapts to the same roles:

| Viewer | What the panel shows (job accepting applications) |
| --- | --- |
| Visitor | "Login to Apply" and "Create Applicant Account" links (return path preserved) |
| Admin | Information alert that only applicant accounts can apply |
| Applicant without profile | Warning to log out and sign in again |
| Applicant with profile, not yet applied | CV upload form (`ApplyForm`) |
| Applicant with profile, already applied | Confirmation with applied date, current `StatusBadge` and "View My Applications" link |

## 6. Page Details — Public and Applicant Area

### 6.1 Home — `/`

- **Access:** Public. **File:** `src/pages/applicant/Home.jsx`.
- **Data:** `getOpenJobs()` (public jobService) on mount; shows the first 3 open jobs sorted newest first.
- **Sections:**
  1. **Hero:** organisation kicker, welcome heading, description, action buttons:
     - Always: `View Open Vacancies` (`/jobs`).
     - Not signed in: `Create Account` (`/register`), `Login` (`/login`).
     - Signed-in admin: `Admin Dashboard` (`/admin`).
     - Signed-in applicant: `My Applications` (`/my-applications`).
  2. **How it works:** three static cards — "Create an account", "Apply with your CV" (states PDF max 700 KB), "Track your progress".
  3. **Latest Open Vacancies:** header with `View All Vacancies` link; states: loading (`Loader`), error alert with `Try Again`, empty state, or `JobList` with up to 3 cards.

### 6.2 Register — `/register`

- **Access:** Public. **File:** `src/pages/applicant/Register.jsx`.
- **Fields:** Full Name, Email Address, Phone Number, Password (min 6, hint), Confirm Password, Highest Qualification (SSCE / OND/NCE / HND/B.Sc / Postgraduate), Years of Experience (0–50, hint "Enter 0 if you have no work experience.").
- **Validation:** all validators from `src/utils/validators.js`; errors show on blur and on submit, and clear as the user edits (with live confirm-password matching).
- **Action:** `useAuth().register(...)` → `registerApplicant` (creates the Auth account and `applicants/{uid}` document) → `loadProfile` → redirect as described in section 4.1.
- **States:** submitting disables the button and shows "Creating account..."; service errors appear in an alert above the form.
- **Links:** "Login here" → `/login` (forwards `location.state` so a return path survives switching forms).

### 6.3 Login — `/login`

- **Access:** Public. **File:** `src/pages/applicant/Login.jsx`.
- **Fields:** Email Address, Password (validated for presence and email format; password min 6).
- **Action:** `useAuth().login(email, password)` → `loginUser` → `loadProfile`. Destination depends on `result.isAdmin`: admins go to `/admin`, applicants return to `state.from.pathname` or `/jobs`.
- **States:** "Logging in..." while busy; credential/network errors shown in an alert.
- **Links:** "Create an account" (`/register`, state preserved); "Admin login" (`/admin/login`).

### 6.4 Vacancies — `/jobs`

- **Access:** Public. **File:** `src/pages/applicant/Vacancies.jsx`.
- **Data:** `getOpenJobs()` on mount (status `Open` and deadline in the future, newest posted first).
- **Controls:** `SearchBar` (title substring search, case-insensitive; department select built from the loaded jobs; `Clear filters` appears when either filter is active), summary "Showing X of Y open vacancy/vacancies.".
- **States:** loading `Loader`; error alert with `Try Again`; "No open vacancies at the moment" empty state; "No vacancies match your search" empty state with `Clear Filters`; otherwise the filtered `JobList` grid.
- **Notes:** Filtering is entirely client-side; changing filters does not re-query Firestore.

### 6.5 Job Details — `/jobs/:id`

- **Access:** Public. **File:** `src/pages/applicant/JobDetails.jsx`.
- **Data:** `getJobById(id)`; for signed-in non-admin users also `getApplicantApplicationForJob(uid, id)` (implemented as a query of the user's applications filtered by `jobId`).
- **Left column:** Description (`job.description`), Requirements list (Minimum Qualification label, Minimum Experience, Application Deadline via `formatDate`).
- **Right column (Application aside):** see the panel matrix in section 5. Warnings are shown when the job is closed or the deadline has passed; the form and warnings are inside a sticky card (`.sticky-card`).
- **States and edge cases:**
  - Loading job → `Loader`; failed load → alert with `Try Again` and `Back to Vacancies`; missing job (`null`) → "Vacancy not found" empty state.
  - Application check failure → alert with `Try Again` (repeats the check).
  - After successful submission (`onApplied`), the panel switches immediately to the "already applied" confirmation (status `Pending`, applied date unknown until reload).
  - Login and Register links from this page pass `state={{ from: location }}` so the user returns to the same job.
- **Header:** back link to `/jobs`, department, job title, posted date (or "Recently posted"), and an Open/Closed badge driven by `isJobOpen(job)`.

### 6.6 My Applications — `/my-applications`

- **Access:** Signed-in non-admin (`ProtectedRoute`). **File:** `src/pages/applicant/MyApplications.jsx`.
- **Data:** `getApplicantApplications(uid)` (query `applicantId == uid`, sorted newest applied first) and `getApplicantInterviews(uid)` (query `applicantId == uid`, returned as a map keyed by application ID). Interview load failures are non-fatal (logged and treated as `{}`).
- **Content:** header with `Browse Vacancies` button; count line; one card per application showing job title, `StatusBadge`, applied date, qualification, experience; an **Interview Invitation** box (Date, Time, Venue) when status is `Invited for Interview` and an interview document exists; `View Job Details` link (`/jobs/{jobId}`).
- **States:** loading `Loader`; error alert with `Try Again`; empty state "You have not applied for any vacancy yet" with `View Open Vacancies` button; otherwise the cards grid.
- **Limitations:** no manual refresh button (data loads on mount); no cancel/withdraw action; no CV viewing.

## 7. Page Details — Admin Area

### 7.1 Admin Login — `/admin/login`

- **Access:** Public, standalone layout. **File:** `src/pages/admin/AdminLogin.jsx`.
- **Fields:** Admin Email, Password.
- **Action:** `useAuth().loginAdmin(email, password)` → `loginAdmin` (Auth sign-in + `admins/{uid}` check) → `loadProfile`. Non-admin accounts are signed out and receive "Access denied. This account is not an administrator.". On success, redirect to the requested `/admin…` path or `/admin` with flash "Admin login successful.".
- **States:** "Signing in..." while busy; validation and service errors in an alert.
- **Links:** "Back to recruitment home" (`/`).

### 7.2 Dashboard — `/admin`

- **Access:** Admin. **File:** `src/pages/admin/Dashboard.jsx`.
- **Data:** `getDashboardStats()` — reads `applicants`, `jobs` and `applications` in parallel; counts: total applicants, total jobs, open jobs (`isJobOpen`), total applications, shortlisted (status `Shortlisted` only), employed (status `Employed` only).
- **Content:** header with `Refresh`; six `StatCard`s; then Quick Actions (Post a New Job, Review Applications, Manage Interviews, View Reports) when there is any activity, or a "No recruitment activity yet" empty state with `Post a Job` when applicants + jobs + applications total 0.
- **States:** loading `Loader`, error alert with `Try Again`.

### 7.3 Manage Jobs — `/admin/jobs`

- **Access:** Admin. **File:** `src/pages/admin/ManageJobs.jsx`.
- **Data:** `getAllJobs()` on mount (all jobs, newest posted first).
- **Content:** header with `Post New Job` button; `JobList` where each card has `Edit` (`/admin/jobs/{id}/edit`) and, for `Open` jobs, `Close` actions plus the default `View Details` link.
- **Close action:** opens a confirmation `Modal` ("Close this job?") explaining that applicants can no longer apply and that the job can be reopened by editing its status back to Open. Confirming calls `closeJob(id)` and updates the card in place to `Closed` with a success alert. Errors appear inside the modal.
- **States:** loading, load error with `Try Again`, empty state "No jobs posted yet" with `Post a Job` button, success message region.

### 7.4 PostJob — `/admin/jobs/new` and `/admin/jobs/:id/edit`

- **Access:** Admin. **File:** `src/pages/admin/PostJob.jsx`.
- **Create mode (`/admin/jobs/new`):** header "Post a New Job"; `JobForm` with empty defaults (`status: Open`), submit label "Post Job"; `createJob(payload)` adds a job with `postedDate: serverTimestamp()`; success → `/admin/jobs` with flash "Job posted successfully.".
- **Edit mode (`/admin/jobs/:id/edit`):** header "Edit Job"; loads `getJobById(id)`; while loading shows `Loader`; error shows alert + "Back to Manage Jobs"; on success `JobForm` is prefilled (`qualificationRequired`/`minExperience` converted to strings, deadline to `YYYY-MM-DD`, status normalised); `isEdit` allows keeping a past deadline; submit label "Save Changes"; `updateJob(id, payload)` rewrites title, department, description, qualificationRequired, minExperience, deadline and status; success → `/admin/jobs` with flash "Job updated successfully.".
- **Errors:** service errors thrown from `onSubmit` are displayed inside `JobForm`'s form-level alert; the form stays on screen with the user's input preserved.

### 7.5 Applications — `/admin/applications`

- **Access:** Admin. **File:** `src/pages/admin/Applications.jsx`.
- **Data:** `Promise.all([getAllJobs(), getAllApplications()])`; applications newest applied first.
- **Sections:**
  1. **Automatic Shortlisting panel:** select a job → shows whether shortlisting can run:
     - Not past deadline → disabled with the deadline date in the message.
     - Past deadline but zero `Pending` applications → disabled.
     - Otherwise enabled with the pending count. Pressing `Run Shortlisting` opens a confirmation modal listing the job's required qualification, minimum experience, deadline "(passed)" and pending count, and explaining the rule (meet BOTH → Shortlisted, others → Not Selected, non-Pending unchanged). Confirming calls `runShortlisting(job, applications)`, updates local rows for that job's pending applications, closes the modal, and shows a success message with counts. The result is chunked into batches of 500 writes for large jobs.
  2. **Filters bar** (when applications exist): filter by job, filter by status (all five statuses), `Clear Filters` when active.
  3. **List:** summary line, `ApplicationTable` (desktop) and `ApplicationCard` list (phones ≤ 760px); actions: Download CV, Schedule Interview (Shortlisted only; links to `/admin/interviews?application=<id>`), and manual status buttons per `getManualStatusOptions`: Pending → Shortlist / Not Selected; Shortlisted → nothing manual besides Schedule Interview; Invited for Interview → Mark Employed / Not Selected; Employed/Not Selected → no actions.
  4. **Modals:** shortlisting confirmation and manual status confirmation (danger button for Not Selected; warns that Not Selected is final).
- **Action feedback:** `message` success alert, `actionError` alert (e.g. CV download failures), `statusError` and `shortlistError` inside their modals.
- **States:** loading, load error with `Try Again`, no applications empty state, no filter matches empty state.
- **Behaviours:** after any successful mutation the page does not refetch; local state is updated to match what was written. Refreshing the page re-reads everything.

### 7.6 Interviews — `/admin/interviews`

- **Access:** Admin. **File:** `src/pages/admin/Interviews.jsx`.
- **Data:** `getAllApplications()` + `getAllInterviews()` in parallel. Interviews are stored as a map keyed by application ID.
- **Query handoff:** arriving with `?application=<id>` opens the schedule modal if that application is `Shortlisted`, or the reschedule modal if it is `Invited for Interview` and has an interview; then removes the query parameter.
- **Panel 1 — Shortlisted Applicants Awaiting Interview:** all `Shortlisted` applications (badge "N waiting"), table (Applicant, Job, Qualification, Experience, `Schedule Interview`).
- **Panel 2 — Scheduled Interviews:** all `Invited for Interview` applications that have an interview document (badge "N scheduled"), sorted by interview date/time ascending then applicant name; table (Applicant, Job, Date, Time, Venue, `Reschedule`). Time is shown as 12-hour (`formatTime`, e.g. "2:05 PM").
- **Schedule/Reschedule modal:** wide modal containing `InterviewForm` (date, time, venue). Submitting calls `scheduleInterview(application, data)` which writes `interviews/{uid}_{jobId}` and sets the application to `Invited for Interview` in one batch. The page then updates the interviews map and the application's status locally, closes the modal, and shows a success message with the formatted date, time and venue. Errors (validation, permission, network) are shown inside the modal form.
- **States:** loading, load error with `Try Again`, empty text in each panel when no rows, success message region, Refresh button.

### 7.7 Reports — `/admin/reports`

- **Access:** Admin. **File:** `src/pages/admin/Reports.jsx`.
- **Data:** `getRecruitmentReport()` — reads `jobs`, `applications`, `interviews` in parallel and builds the report in memory with `buildRecruitmentReport`.
- **Content:**
  - Header (`.no-print`) with `Refresh` and `Print Report` (`window.print()`).
  - Print-only header block (`.print-only.report-print-header`) with the report title and society name.
  - Report meta: generated date/time, jobs, total applications, shortlisted candidates, interviews scheduled.
  - **Table 1 — Applications by Job and Status:** one row per job (sorted newest posted first): Job, Department, Job Status, columns for Pending, Shortlisted, Invited for Interview, Employed, Not Selected, Total.
  - **Table 2 — Shortlisted Candidates:** applications in `Shortlisted`, `Invited for Interview` or `Employed`, sorted by job title then applicant name: Applicant, Job, Qualification, Experience, Status (badge).
  - **Table 3 — Interview Schedule:** interviews whose application is currently `Invited for Interview`, sorted by interview date/time then applicant name: Applicant, Job, Date, Time, Venue.
- **States:** loading `Loader`, error alert with `Try Again`, per-table empty messages. `Print Report` only appears when data is loaded.
- **Print behaviour:** sidebar, top bar, buttons and `.no-print` elements are hidden by `@media print`; tables are restyled to fit the page; details in [UI_UX_DOCUMENTATION.md](./UI_UX_DOCUMENTATION.md#print-design).

### 7.8 NotFound — `*`

- **Access:** Public (inside `PublicLayout`). **Defined in:** `src/App.jsx`.
- **Content:** a `.card` with "Page Not Found", explanation, and `Back to Home` button.
- **Note:** Unknown `/admin/...` URLs do not show this page: because `/admin` routes are matched only for the defined paths, an unknown `/admin/xyz` URL falls through to `*` inside `PublicLayout` (showing NotFound with the public navbar) rather than inside the admin layout. `/admin` itself is the Dashboard.

## 8. Navigation Map

```mermaid
flowchart LR
    HOME["Home /"] --> VAC["Vacancies /jobs"]
    HOME --> REG["Register /register"]
    HOME --> LOGIN["Login /login"]
    HOME --> MYAPP["My Applications /my-applications"]
    HOME --> ADM["Admin Dashboard /admin"]
    VAC --> JD["Job Details /jobs/:id"]
    JD --> LOGIN
    JD --> REG
    JD --> MYAPP
    LOGIN --> REG
    REG --> LOGIN
    LOGIN --> ADMLOG["Admin Login /admin/login"]
    ADMLOG --> ADM
    ADM --> MJ["Manage Jobs /admin/jobs"]
    ADM --> APPS["Applications /admin/applications"]
    ADM --> INT["Interviews /admin/interviews"]
    ADM --> REP["Reports /admin/reports"]
    MJ --> NEW["Post Job /admin/jobs/new"]
    MJ --> EDIT["Edit Job /admin/jobs/:id/edit"]
    APPS -->|"?application=<id> (Shortlisted)"| INT
    ADM --> ADMLOG
```

Every page also renders the `PublicLayout` navbar/footer (public and applicant pages) or the `AdminSidebar`/top bar (admin pages), providing persistent navigation and logout.

## 9. Hosting and Deep Links

- `firebase.json` configures a Hosting rewrite of `**` to `/index.html`; all routes above are client-side and work when opened directly on Firebase Hosting.
- Vite's dev server and `vite preview` also fall back to `index.html` for unknown paths, so deep links work locally.
- Because the app uses `BrowserRouter`, deploying `dist/` to a static host without an equivalent SPA rewrite would break deep links; use the provided `firebase.json` configuration.
