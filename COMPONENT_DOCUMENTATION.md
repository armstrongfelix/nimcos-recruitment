# Component Documentation

Reference for every React component, layout, page and root module in `src/`. All components are **default exports** written as function components in `.jsx` files. There is no TypeScript and no `prop-types`; prop shapes below are derived from the source code.

## Conventions Used in This Document

- **Props** are listed with their default values as written in the function signature. Props shown as "required" have no default and are always passed by the project's own callers.
- **State** lists React hooks used inside the component.
- **Calls** lists service functions or utilities invoked directly.
- **Composes** lists child components rendered by the component.
- Code locations are given as `path:line` where useful. Pages have their own detailed route documentation in [PAGES_AND_ROUTES.md](./PAGES_AND_ROUTES.md); this file focuses on component internals.

---

## 1. Layouts

### 1.1 `PublicLayout`

- **File:** `src/layouts/PublicLayout.jsx`
- **Purpose:** Shared chrome for public and applicant pages: top navigation, flash message, page content and footer.
- **Props:** none.
- **Hooks:** `useLocation()` (React Router), `useEffect`.
- **State:** none.
- **Effect:** `window.scrollTo(0, 0)` whenever `location.pathname` changes.
- **Composes:** `Navbar`, `Outlet`, `Footer`.
- **Behaviour:**
  - Wraps content in `<div className="app-shell">` (flex column, min-height 100vh) with `<main>` as the flex-grow region.
  - Reads `location.state?.flash` and, when present, renders `<div className="container flash-region"><div className="alert alert-success" role="status">{flash}</div></div>` above the outlet.
  - Flash messages are not auto-cleared; they persist in history state until navigation.

### 1.2 `AdminLayout`

- **File:** `src/layouts/AdminLayout.jsx`
- **Purpose:** Shared shell for the admin area: sidebar, top bar, flash message and content.
- **Props:** none.
- **Hooks:** `useAuth()`, `useState`, `useEffect`, `useLocation()`, `useNavigate()`.
- **State:** `sidebarOpen` (boolean, default `false`) — controls the mobile sidebar drawer.
- **Derived values:** `flash = location.state?.flash`; `adminName = profile?.fullname || profile?.name || user?.email || 'Administrator'`.
- **Effects:**
  1. On `location.pathname` change: `setSidebarOpen(false)` and `window.scrollTo(0, 0)`.
  2. When `sidebarOpen` is true: stores `document.body.style.overflow`, sets it to `'hidden'`, and restores the previous value on cleanup.
- **Handlers:**
  - `handleLogout`: `await logout()` (errors logged with `console.error('Logout failed:', error)`), then `navigate('/admin/login', { replace: true })`.
- **Composes:** `AdminSidebar` (`adminName`, `open={sidebarOpen}`, `onClose={() => setSidebarOpen(false)}`), `Outlet`.
- **Markup:**
  - `div.admin-shell` → `AdminSidebar` + `div.admin-main`.
  - `header.admin-topbar`: hamburger `button.admin-menu-btn` with `aria-label="Toggle admin menu"`, `aria-expanded={sidebarOpen}`, three `<span>` bars; `span.admin-topbar-title` "Administration"; `div.admin-user` with `span.admin-user-name` (the admin name) and a `Logout` button.
  - `main.admin-content`: flash alert (`alert alert-success`, `role="status"`) then `<Outlet />`.

---

## 2. Route Guards

### 2.1 `ProtectedRoute`

- **File:** `src/components/routes/ProtectedRoute.jsx`
- **Purpose:** Allows only signed-in non-admin users (applicants) through; redirects visitors to `/login` and admins to `/admin`.
- **Props:** none.
- **Hooks:** `useAuth()` → `{ user, isAdmin, loading }`; `useLocation()`.
- **Render logic:**
  1. If `loading` → `<div className="container page"><Loader text="Checking your session..." /></div>`.
  2. If `!user` → `<Navigate to="/login" replace state={{ from: location }} />`.
  3. If `isAdmin` → `<Navigate to="/admin" replace />`.
  4. Otherwise → `<Outlet />`.
- **Notes:** A signed-in user with neither an admin nor an applicant document is treated as an applicant here (not admin, has user) and passes through; their page data will be empty.

### 2.2 `AdminRoute`

- **File:** `src/components/routes/AdminRoute.jsx`
- **Purpose:** Allows only signed-in admins through; everyone else goes to `/admin/login`.
- **Props:** none.
- **Hooks:** `useAuth()` → `{ user, isAdmin, loading }`; `useLocation()`.
- **Render logic:**
  1. If `loading` → `<Loader text="Checking admin access..." />` inside `div.container.page`.
  2. If `!user || !isAdmin` → `<Navigate to="/admin/login" replace state={{ from: location }} />`.
  3. Otherwise → `<Outlet />`.

---

## 3. Common Components

### 3.1 `Navbar`

- **File:** `src/components/common/Navbar.jsx`
- **Purpose:** Auth-aware public navigation bar with mobile hamburger menu.
- **Props:** none.
- **Hooks:** `useAuth()` → `{ user, profile, isAdmin, loading, logout }`; `useState`; `useLocation()`; `useNavigate()`; `useEffect`.
- **State:** `menuOpen` (boolean).
- **Effect:** closes the menu (`setMenuOpen(false)`) when `location.pathname` changes.
- **Derived value:** `displayName = profile?.fullname || profile?.name || user?.email || ''`.
- **Handlers:**
  - `handleLogout`: `await logout()` (logs error on failure), then `navigate('/')`. Always navigates even if logout throws.
- **Markup and links:**
  - Brand link `/` with `/logo.png`, "NIMCOS", "Staff Recruitment Portal".
  - Toggle button `.nav-toggle` with `aria-label="Toggle navigation menu"`, `aria-expanded={menuOpen}`, `aria-controls="main-nav-menu"`.
  - `#main-nav-menu.nav-menu` (class `open` when expanded):
    - `Home` (`/`, `end`), `Vacancies` (`/jobs`).
    - `My Applications` (`/my-applications`) only when `user && !isAdmin`.
    - `Admin Panel` (`/admin`) only when `user && isAdmin`.
  - Actions: while `loading`, nothing is rendered in the action area. When signed in: `span.nav-user` with `displayName` and `title={displayName}`, plus `Logout` button. Otherwise `Login` (`/login`) and `Register` (`/register`) buttons.
- **Note:** `NavLink` adds class `active` via `navLinkClass`.

### 3.2 `Footer`

- **File:** `src/components/common/Footer.jsx`
- **Purpose:** Public footer with organisation description and quick links.
- **Props:** none.
- **Hooks:** none (uses `new Date().getFullYear()`).
- **Content:**
  - Brand column: "NIMCOS", "Nigeria Immigration Service Staff Multipurpose Cooperative Society Ltd.", "Automated Online Staff Recruitment System."
  - Quick Links: Home (`/`), Vacancies (`/jobs`), Register (`/register`), Applicant Login (`/login`).
  - Staff Access: Admin / HR Login (`/admin/login`) and a note to contact the NIMCOS recruitment office for application help.
  - Bottom line: `© {year} NIMCOS. All rights reserved.`

### 3.3 `FormInput`

- **File:** `src/components/common/FormInput.jsx`
- **Purpose:** Reusable labelled field for text-like inputs, `<select>` and `<textarea>` with hint/error and ARIA wiring.
- **Props:**

  | Prop | Default | Description |
  | --- | --- | --- |
  | `label` | none | Label text; if falsy no `<label>` is rendered. |
  | `name` | none (required) | Field name used for the `name` attribute and default id. |
  | `type` | `'text'` | `'select'` renders a `<select>`; `'textarea'` renders a `<textarea>`; anything else renders `<input type={type}>`. |
  | `value` | `''` | Controlled value (`value ?? ''` is applied). |
  | `onChange` | none | Change handler. |
  | `onBlur` | none | Blur handler. |
  | `placeholder` | `''` | Placeholder; for selects it is the text of the empty-value first option (`'Select an option'` fallback). |
  | `error` | `''` | Error message; when set, renders `.field-error` with `role="alert"` and adds `has-error` to the wrapper. |
  | `hint` | `''` | Helper text rendered only when there is no error. |
  | `required` | `false` | Sets `required` and shows a red asterisk (`aria-hidden`). |
  | `disabled` | `false` | Disables the control. |
  | `autoComplete` | none | Passed to `<input>` only. |
  | `options` | `[]` | `{ value, label }` items for `select`. |
  | `rows` | `4` | Rows for `textarea`. |
  | `min`, `max`, `step` | none | Passed to `<input>` only. |
  | `inputMode` | none | Passed to `<input>` only. |
  | `id` | none | Overrides the generated id. |

- **Derived ids:** `inputId = id || 'field-' + name`, `hintId = inputId + '-hint'`, `errorId = inputId + '-error'`; `aria-describedby` points to the error id when an error exists, else to the hint id when a hint exists, else undefined.
- **Common attributes** applied to all control types: `id`, `name`, `value`, `onChange`, `onBlur`, `disabled`, `required`, `className: 'input'`, `aria-invalid={error ? 'true' : undefined}`, `aria-describedby`.
- **Notes:** `select` always includes a leading empty-value option; the field wrapper is `.form-field` (+ `has-error`); there is no `children` prop.

### 3.4 `Loader`

- **File:** `src/components/common/Loader.jsx`
- **Props:** `text = 'Loading...'`.
- **Markup:** `div.loader` with `role="status"` and `aria-live="polite"`, a `span.spinner` (`aria-hidden="true"`) and the text.
- **Used by:** guards and every data-loading page; `JobDetails` also uses it inside the application panel ("Checking your account...", "Checking your application...").

### 3.5 `Modal`

- **File:** `src/components/common/Modal.jsx`
- **Purpose:** Accessible modal dialog used for confirmations and the interview form.
- **Props:**

  | Prop | Default | Description |
  | --- | --- | --- |
  | `isOpen` | none (required) | When false the component returns `null`. |
  | `onClose` | none (required) | Called on Escape, backdrop mouse-down on itself, or the close button. |
  | `title` | none | Rendered in `<h2 id="modal-title">`. |
  | `children` | none | Body content. |
  | `footer` | none | Optional footer node (action buttons). |
  | `wide` | `false` | Adds `modal-wide` to the dialog. |

- **Hooks:** `useEffect` on `[isOpen, onClose]`:
  - When open: registers `keydown` listener that calls `onClose()` on `Escape`; saves `document.body.style.overflow`, sets it to `'hidden'`; cleanup removes listener and restores overflow.
  - When closed: no effect work.
- **Markup:** `div.modal-backdrop` (`role="presentation"`, `onMouseDown` closes only when `event.target === event.currentTarget`) → `div.modal[.modal-wide]` (`role="dialog"`, `aria-modal="true"`, `aria-labelledby="modal-title"`) → header with `h2#modal-title` and `button.modal-close` (`aria-label="Close dialog"`, content `×`), `.modal-body`, optional `.modal-footer`.
- **Limitations:** No focus trap, no initial focus management, no focus restore after close, and the same `id="modal-title"` is used by every modal instance (only one is open at a time in practice).

### 3.6 `StatusBadge`

- **File:** `src/components/common/StatusBadge.jsx`
- **Purpose:** Coloured pill showing an application status.
- **Props:** `status` (string).
- **Mapping:** `Pending → status-pending`, `Shortlisted → status-shortlisted`, `Invited for Interview → status-invited`, `Employed → status-employed`, `Not Selected → status-not-selected`; unknown values fall back to `status-pending`.
- **Label:** `status || 'Unknown'`.
- **Markup:** `<span className="status-badge {class}">{label}</span>`.
- **Used by:** `ApplicationTable`, `ApplicationCard`, `MyApplications`, `JobDetails`, and `Reports` (inside a `ReportTable` column render).

---

## 4. Job Components

### 4.1 `JobList`

- **File:** `src/components/jobs/JobList.jsx`
- **Props:**

  | Prop | Default | Description |
  | --- | --- | --- |
  | `jobs` | `[]` | Jobs to render; each must have `id`. |
  | `renderActions` | `null` | Optional `(job) => ReactNode` passed as the `actions` prop of each `JobCard`. |

- **Markup:** `div.jobs-grid` containing one `JobCard` per job (`key={job.id}`).
- **Notes:** Callers handle loading, empty and error states themselves. Used by `Home`, `Vacancies`, `ManageJobs`.

### 4.2 `JobCard`

- **File:** `src/components/jobs/JobCard.jsx`
- **Props:**

  | Prop | Default | Description |
  | --- | --- | --- |
  | `job` | none (required) | Job document with `id`, `title`, `department`, `description`, `qualificationRequired`, `minExperience`, `deadline`, `status`. |
  | `actions` | `null` | Extra action nodes rendered before "View Details" (used by `ManageJobs`). |

- **Helpers:**
  - `summarize(text)`: collapses whitespace and truncates the description to 130 characters with `...`.
  - `isOpen = job.status === JOB_STATUS.OPEN` (status only; does not check the deadline).
  - `deadline = toDate(job.deadline)`; `deadlinePassed = !deadline || deadline.getTime() <= Date.now()`.
- **Markup:**
  - `article.card.job-card` → `.job-card-top` with `.job-dept` (`job.department || 'General'`), `<h3><Link to="/jobs/:id">{title || 'Untitled vacancy'}</Link></h3>`, and a status pill (`badge badge-open` "Open" or `badge badge-closed` "Closed").
  - `.job-summary` when the summary is non-empty.
  - `.job-meta`: qualification label via `getQualificationLabel(job.qualificationRequired)`; experience `Number(job.minExperience) || 0`.
  - `.job-card-footer`: deadline text (`Deadline passed` or `Apply before {formatDate(deadline)}`) and `.job-card-actions` containing `actions` and a `View Details` link (`/jobs/:id`).
- **Note:** A job with status `Open` but an expired deadline still shows the "Open" badge, while the footer shows "Deadline passed". Public lists already exclude expired jobs via `isJobOpen`.

### 4.3 `SearchBar`

- **File:** `src/components/jobs/SearchBar.jsx`
- **Props:**

  | Prop | Default | Description |
  | --- | --- | --- |
  | `searchTerm` | none (required) | Current title search text. |
  | `onSearchChange` | none (required) | Called with the new string. |
  | `department` | none (required) | Current selected department (or empty). |
  | `onDepartmentChange` | none (required) | Called with the new department value. |
  | `departments` | `[]` | Department names for the select. |
  | `onReset` | none | Called by "Clear filters". |

- **Derived:** `hasFilters = Boolean(String(searchTerm ?? '').trim() || department)`.
- **Markup:** `<form className="search-bar" role="search" onSubmit={(e) => e.preventDefault()}>` with:
  - `FormInput` label "Search by job title", `name="jobSearch"`, `type="search"`, placeholder `e.g. Account Officer`.
  - `FormInput` label "Filter by department", `name="departmentFilter"`, `type="select"`, options mapped from `departments`, placeholder `All departments`.
  - A `Clear filters` button (`btn btn-outline`) only when `hasFilters`.
- **Notes:** Filtering is performed by the parent (`Vacancies`) in memory; `SearchBar` is fully controlled.

### 4.4 `JobForm`

- **File:** `src/components/jobs/JobForm.jsx`
- **Purpose:** Shared form for creating a new job and editing an existing one.
- **Props:**

  | Prop | Default | Description |
  | --- | --- | --- |
  | `initialData` | `null` | Existing job for edit mode; `null` for a new job. |
  | `onSubmit` | none (required) | Async callback receiving `{ title, department, description, qualificationRequired: Number, minExperience: Number, deadline, status }`. |
  | `submitLabel` | `'Save Job'` | Submit button label (mapped to "Saving..." while busy). |
  | `cancelTo` | `'/admin/jobs'` | Target of the Cancel link. |
  | `isEdit` | `false` | Enables past deadlines in validation and removes the date `min` attribute. |

- **Module constant:** `STATUS_OPTIONS` = `[{ value: 'Open', label: 'Open' }, { value: 'Closed', label: 'Closed' }]`.
- **Helpers:**
  - `buildInitialForm(initialData)` → `{ title, department, description, qualificationRequired, minExperience, deadline, status }` with all values as strings; `deadline` via `dateToInputValue`; `status` defaults to `'Open'` unless it is `'Closed'`.
  - `validateField(name, value, isEdit)` dispatch: `title → validateJobTitle`, `department → validateDepartment`, `description → validateJobDescription`, `qualificationRequired → validateQualification(value, 'Select the required qualification.')`, `minExperience → validateMinExperience`, `deadline → validateDeadline(value, isEdit)`, `status → must be 'Open' or 'Closed'`.
- **State:** `formData` (lazy-initialised), `errors`, `formError`, `submitting`.
- **Handlers:**
  - `handleChange`: updates `formData[name]`, clears `errors[name]` if present.
  - `handleBlur`: validates the single field and stores its error.
  - `handleSubmit`: prevents default; `formError` reset; validates every key of `formData`; if any error, stops; sets `submitting`; awaits `onSubmit(payload)` with numbers converted; on throw sets `formError` (`error?.message || 'The job could not be saved. Please try again.'`) and clears `submitting` (on success the component is unmounted by the parent's navigation, so `submitting` stays true).
- **Fields:**
  1. Job Title (`title`, required, placeholder "e.g. Account Officer").
  2. Row (`form-grid-2`): Department (`department`, required) and Job Status (`status`, select, hint "Closed jobs no longer appear as open vacancies.").
  3. Job Description (`description`, textarea `rows={8}`, hint "Write each duty on a new line for a clear list.").
  4. Row (`form-grid-2`): Required Qualification (`qualificationRequired`, select of `QUALIFICATION_LEVELS`, hint "Applicants must have at least this qualification.") and Minimum Years of Experience (`minExperience`, number, `min="0"`, `max="50"`, `step="1"`, `inputMode="numeric"`, hint "Enter 0 if no experience is required.").
  5. Application Deadline (`deadline`, date, `min={isEdit ? undefined : getTodayInputValue()}`, hint "Applications close at 11:59 PM on this date.").
  6. Form error alert (`alert alert-error`, `role="alert"`).
  7. `.form-actions`: submit button (label `submitting ? 'Saving...' : submitLabel`) and Cancel link (`btn btn-outline`).
- **Used by:** `PostJob`.

---

## 5. Application Components

### 5.1 `FileUpload`

- **File:** `src/components/applications/FileUpload.jsx`
- **Props:**

  | Prop | Default | Description |
  | --- | --- | --- |
  | `id` | `'cvFile'` | Input id; hint/error ids derive from it. |
  | `name` | `'cv'` | Input name. |
  | `label` | `'Upload CV'` | Label text (always shows a required asterisk). |
  | `file` | `null` | Currently selected `File` or `null`. |
  | `onChange` | none (required) | Called with the selected `File` or `null`. |
  | `error` | `''` | Validation message. |
  | `disabled` | `false` | Disables input and Remove button. |

- **State/hooks:** `useRef` → `inputRef` for the `<input type="file">`.
- **Helpers:**
  - `formatFileSize(bytes)`: `bytes` / `KB` (one decimal, or no decimal when ≥ 100 KB) / `MB` (one decimal).
  - `handleChange(event)`: reads `event.target.files[0]` or `null` and calls `onChange`.
  - `handleRemove()`: clears `inputRef.current.value = ''`, calls `onChange(null)`.
- **Markup:**
  - `div.form-field[.has-error]` → `<label htmlFor={id}>{label} *</label>` → `div.file-upload[.has-error]`.
  - `<input type="file" accept="application/pdf,.pdf">` with `aria-invalid`, `aria-describedby` = error id, or hint id when no file, or undefined.
  - When a file is selected: `p.file-upload-name` with `{file.name} ({size})` and a `Remove file` button.
  - When no file: `p.field-hint` "Accepted format: PDF only. Maximum size: 700 KB." (`MAX_CV_SIZE_LABEL`).
  - Error text `p.field-error` with `role="alert"`.

### 5.2 `ApplyForm`

- **File:** `src/components/applications/ApplyForm.jsx`
- **Purpose:** CV upload and submission form shown in the Application panel on Job Details.
- **Props:**

  | Prop | Default | Description |
  | --- | --- | --- |
  | `uid` | none (required) | Applicant Auth UID. |
  | `profile` | none (required) | Applicant profile document (`fullname`, `qualification`, `experience`). |
  | `job` | none (required) | Job document used for the application snapshot and open check. |
  | `onApplied` | none | Called after `applyForJob` resolves so the parent can switch to the "already applied" view. |

- **State:** `file` (`null`), `fileError` (`''`), `formError` (`''`), `submitting` (`false`).
- **Calls:** `applyForJob({ uid, profile, job, file })` (`applicationService`); `validateCvFile`; `getQualificationLabel`.
- **Handlers:**
  - `handleFileChange(selectedFile)`: sets `file`, clears `formError`, validates immediately (`validateCvFile`) or clears `fileError` when removed.
  - `handleSubmit`: prevents default, clears `formError`, validates the file again (returns if invalid), sets `submitting`, awaits `applyForJob`, invokes `onApplied?.()`; on throw sets `formError` and `submitting = false`.
- **Markup:** form-level error alert; `FileUpload` (`id="cvFile"`, `name="cv"`, label "Upload CV (PDF)", `disabled={submitting}`); hint text "Your application will use the details in your profile: {qualification} qualification, {experience} year(s) of experience."; `.button-stack` with a block submit button ("Submitting Application..." while busy, otherwise "Submit Application").

### 5.3 `ApplicationTable`

- **File:** `src/components/applications/ApplicationTable.jsx`
- **Purpose:** Desktop table of applications for the admin Applications page, with stage-appropriate actions.
- **Props:**

  | Prop | Default | Description |
  | --- | --- | --- |
  | `applications` | `[]` | Application rows to display. |
  | `downloadingId` | `''` | Id of the application whose CV is downloading; the matching row's button shows "Downloading..." and is disabled. |
  | `onDownloadCv` | none (required) | Called with the application. |
  | `onStatusChange` | none (required) | Called with `(application, nextStatus)`. |

- **Derived per row:** `downloading = downloadingId === application.id`; `nextStatuses = getManualStatusOptions(application.status)`.
- **Markup:** `div.table-wrap.applications-table-wrap` → `table.data-table`.
  - Headers: Applicant, Job, Qualification, Experience, Date Applied, Status, Actions.
  - Cells: `applicantName || 'Applicant'`, `jobTitle || 'Untitled vacancy'`, `getQualificationLabel(qualificationAtApply)`, `{Number(experienceAtApply) || 0} year(s)`, `formatDate(dateApplied)`, `StatusBadge`, actions.
  - Actions (`div.table-actions`):
    1. `Download CV` (`btn btn-outline btn-sm`, disabled while downloading).
    2. If status is `Shortlisted`: `Schedule Interview` link (`btn btn-secondary btn-sm`) to `/admin/interviews?application=<encodeURIComponent(id)>`.
    3. One button per status in `nextStatuses`: label from `STATUS_ACTION_LABELS[nextStatus] || nextStatus`, variant `btn-danger` for `Not Selected`, otherwise `btn-secondary`.
- **Visibility:** Hidden at ≤ 760px where `ApplicationCard` is shown instead (CSS in `admin.css`).

### 5.4 `ApplicationCard`

- **File:** `src/components/applications/ApplicationCard.jsx`
- **Purpose:** Phone-friendly card version of one application row with the same actions.
- **Props:** `application` (required), `downloading` (`false`), `onDownloadCv`, `onStatusChange`.
- **Behaviour:** identical action logic to `ApplicationTable` (`getManualStatusOptions`, `STATUS_ACTION_LABELS`, Schedule Interview link for `Shortlisted`, `Download CV`).
- **Markup:** `article.card.application-card`:
  - `.application-card-header`: `.job-dept` (job title), `<h3>` applicant name, `StatusBadge`.
  - `.application-meta`: Qualification, Experience (`year(s)`), Applied (`formatDate(dateApplied)`).
  - `.actions-row`: Download CV, optional Schedule Interview link, status buttons.

---

## 6. Admin Components

### 6.1 `AdminSidebar`

- **File:** `src/components/admin/AdminSidebar.jsx`
- **Props:** `adminName = 'Administrator'`, `open = false`, `onClose`.
- **Module constant:** `adminLinks = [ { to: '/admin', label: 'Dashboard', end: true }, { to: '/admin/jobs', label: 'Manage Jobs' }, { to: '/admin/applications', label: 'Applications' }, { to: '/admin/interviews', label: 'Interviews' }, { to: '/admin/reports', label: 'Reports' } ]`.
- **Markup:**
  - `aside.admin-sidebar[.open]` with `aria-label="Admin navigation"`.
  - Brand `Link` to `/admin` with `/logo.png`, "NIMCOS", "Admin Panel".
  - `nav.admin-nav` (`aria-label="Admin menu"`) of `NavLink`s using class `admin-nav-link` (+ `active`); `end` only on `/admin`.
  - `.admin-sidebar-footer`: `<strong>{adminName}</strong>` and "Signed in as Admin / HR".
  - When `open`: `div.admin-overlay` with `onClick={onClose}` and `aria-hidden="true"`.
- **Behaviour:** On desktop (≥ 961px) the sidebar is a sticky column; at ≤ 960px it becomes a fixed off-canvas drawer translated off-screen unless `.open` is present (see `admin.css`). `AdminLayout` owns the open state and body scroll lock.

### 6.2 `StatCard`

- **File:** `src/components/admin/StatCard.jsx`
- **Props:** `label` (required), `value` (required; rendered as `value ?? 0`), `note = ''`, `tone = ''`.
- **Markup:** `div.stat-card[.tone-<tone>]` with `span.stat-card-label`, `span.stat-card-value`, optional `span.stat-card-note`.
- **Tones used by `Dashboard`:** `''` (primary), `'grey'`, `'green'`, `'blue'`, `'amber'`.

### 6.3 `ReportTable`

- **File:** `src/components/admin/ReportTable.jsx`
- **Props:**

  | Prop | Default | Description |
  | --- | --- | --- |
  | `columns` | `[]` | `{ key, label, className?, render?(row) }` definitions. |
  | `rows` | `[]` | Row objects, each with a unique `key`. |
  | `emptyText` | `'No records to display.'` | Text shown when `rows.length === 0`. |

- **Markup:** when empty → `<p className="muted mb-0">{emptyText}</p>`. Otherwise `div.table-wrap` → `table.data-table` with header cells (column label + className) and body rows (`key={row.key}`; cell content is `column.render(row)` when `render` exists, otherwise `row[column.key]`).
- **Used by:** `Reports` for all three report tables.

### 6.4 `InterviewForm`

- **File:** `src/components/admin/InterviewForm.jsx`
- **Purpose:** Form inside the schedule/reschedule modal on the admin Interviews page.
- **Props:**

  | Prop | Default | Description |
  | --- | --- | --- |
  | `application` | none (required) | Application being scheduled; reads `applicantName`, `jobTitle`. |
  | `initialInterview` | `null` | Existing interview when rescheduling; presence switches labels to reschedule mode. |
  | `onSubmit` | none (required) | Async callback receiving `{ date, time, venue }` (venue trimmed). |
  | `onCancel` | none | Called by the Cancel button. |

- **Module constant:** `FIELD_VALIDATORS = { date: validateInterviewDate, time: validateInterviewTime, venue: validateInterviewVenue }`.
- **Helpers:** `buildInitialForm(initialInterview)` → `{ date: dateToInputValue(initialInterview?.date), time: String(time || ''), venue: String(venue || '') }`.
- **Derived:** `isReschedule = Boolean(initialInterview)`.
- **State:** `formData` (lazy initialised), `errors`, `formError`, `submitting`.
- **Handlers:**
  - `handleChange`: updates the field and clears its error.
  - `handleBlur`: validates the blurred field with `FIELD_VALIDATORS[name]`.
  - `handleSubmit`: prevents default; validates date, time and venue; sets errors and returns if any; sets `submitting`; awaits `onSubmit({ date, time, venue: venue.trim() })`; on throw sets `formError` (`error?.message || 'The interview could not be saved. Please try again.'`) and `submitting = false`.
- **Markup:**
  - `.interview-target` showing applicant name (`|| 'Applicant'`) and job title (`|| 'Untitled vacancy'`).
  - Optional `alert alert-error` (`role="alert"`).
  - Interview Date (`date`, `min={getTodayInputValue()}`, hint "The interview date cannot be in the past.").
  - Interview Time (`time`, hint "Enter the time the applicant should arrive.").
  - Venue (`venue`, placeholder "e.g. NIMCOS Conference Room, Abuja", hint "The applicant will see this venue on My Applications.").
  - `.form-actions`: submit button labelled `submitting ? 'Saving...' : isReschedule ? 'Save New Interview Details' : 'Schedule Interview'`; Cancel button (`disabled={submitting}`).

---

## 7. Pages

Each page is a default-exported function component with no props. Route wiring is in `src/App.jsx`. Full route/access descriptions are in [PAGES_AND_ROUTES.md](./PAGES_AND_ROUTES.md).

### 7.1 `Home` — `src/pages/applicant/Home.jsx`

- **Route:** `/` (public).
- **Hooks:** `useAuth()` → `{ user, isAdmin }`; `useState` ×3; `useCallback`; `useEffect`.
- **Module constants:** `steps` (3 how-it-works steps), `LATEST_JOBS_COUNT = 3`.
- **State:** `jobs`, `loading` (starts `true`), `error`.
- **Loader:** `loadJobs` → `getOpenJobs()` → keeps the first 3 jobs; on error sets message (`err?.message || 'Unable to load vacancies right now. Please try again.'`) and `[]`. Effect runs on mount.
- **Sections:**
  1. Hero: kicker with the full organisation name, `<h1>Welcome to the NIMCOS Staff Recruitment Portal</h1>`, description, actions: `View Open Vacancies` (`/jobs`); if not signed in, `Create Account` (`/register`) and `Login` (`/login`); if signed in admin, `Admin Dashboard` (`/admin`); if signed in non-admin, `My Applications` (`/my-applications`).
  2. "How it works": three cards from `steps`.
  3. "Latest Open Vacancies" with a `View All Vacancies` link: `Loader` while loading; error alert with `Try Again`; empty state "No open vacancies at the moment"; otherwise `JobList` with up to 3 jobs.
- **Composes:** `Loader`, `JobList` → `JobCard`.

### 7.2 `Register` — `src/pages/applicant/Register.jsx`

- **Route:** `/register` (public).
- **Hooks:** `useAuth()` → `{ register }`; `useNavigate`; `useLocation`; `useState` ×4.
- **State:** `formData` (`initialForm`: fullname, email, phone, password, confirmPassword, qualification, experience), `errors`, `formError`, `submitting`.
- **Validation helper:** `validateField(name, value, password)` dispatching to `validateFullName`, `validateEmail`, `validatePhone`, `validatePassword`, `validateConfirmPassword`, `validateQualification`, `validateExperience`.
- **Handlers:**
  - `handleChange`: updates form data, clears that field's error, and when `password` changes while `confirmPassword` is non-empty re-validates the confirmation.
  - `handleBlur`: validates the blurred field.
  - `handleSubmit`: validates all fields; calls `register({ fullname, email, phone, password, qualification: Number(...), experience: Number(...) })`; computes destination from `location.state?.from?.pathname` (ignored if it starts with `/admin`) or `/jobs`; navigates with `replace: true` and `state: { flash: 'Account created successfully. Welcome to NIMCOS!' }`; on error sets `formError` (`error?.message || 'Registration failed. Please try again.'`) and `submitting = false`.
- **Markup:** `div.container.page` → `.form-card` with header, optional error alert, form fields (Full Name; row: Email Address + Phone Number; row: Password + Confirm Password; row: Highest Qualification select + Years of Experience number 0–50), submit button (`btn btn-primary btn-lg`, "Creating account..." while busy), footer link to `/login` forwarding `location.state`.
- **Composes:** `FormInput`.

### 7.3 `Login` — `src/pages/applicant/Login.jsx`

- **Route:** `/login` (public).
- **Hooks:** `useAuth()` → `{ login }`; `useNavigate`; `useLocation`; `useState` ×4.
- **State:** `formData` (`{ email, password }`), `errors`, `formError`, `submitting`.
- **Handlers:** change/blur validation (`validateEmail`, `validatePassword`); `handleSubmit` → `const result = await login(email, password)`; destination = `result?.isAdmin ? '/admin' : (location.state?.from?.pathname || '/jobs')`; navigates with `replace: true` and `flash` `'Admin login successful.'` (admin) or `'Logged in successfully.'`; on error sets `formError` (`error?.message || 'Login failed. Please try again.'`) and `submitting = false`.
- **Markup:** `.form-card` with header "Applicant Login", error alert, Email Address and Password fields, `Login` button ("Logging in..." while busy), footer links to `/register` (with `state={location.state}`) and `/admin/login`.
- **Composes:** `FormInput`.

### 7.4 `Vacancies` — `src/pages/applicant/Vacancies.jsx`

- **Route:** `/jobs` (public).
- **Hooks:** `useState` ×5, `useCallback`, `useEffect`, `useMemo`.
- **State:** `jobs`, `loading` (`true`), `error`, `searchTerm` (`''`), `department` (`''`).
- **Derived:**
  - `departments`: unique non-empty `job.department` values sorted with `localeCompare`.
  - `filteredJobs`: case-insensitive title substring match and exact department match, computed in memory.
  - `resetFilters()`: clears both filters.
- **Loader:** `getOpenJobs()`; on error sets `error` and `[]`.
- **Markup:** page header ("Current Vacancies"); `Loader`; error alert with `Try Again`; empty state when there are no open jobs; otherwise `SearchBar`, a summary line "Showing X of Y open vacancy/vacancies.", and either a "No vacancies match your search" empty state (with `Clear Filters`) or `JobList`.
- **Composes:** `Loader`, `SearchBar`, `JobList` → `JobCard`.

### 7.5 `JobDetails` — `src/pages/applicant/JobDetails.jsx`

- **Route:** `/jobs/:id` (public).
- **Hooks:** `useParams` (`id`), `useLocation`, `useAuth()` → `{ user, profile, isAdmin, loading: authLoading }`, `useState` ×6 (`job`, `loading`, `error`, `applicationCheck`, `checkAttempt`), `useCallback`, `useEffect` ×2.
- **State details:**
  - `applicationCheck = { jobId, status: 'idle' | 'loading' | 'done' | 'error', application, error }`.
  - `checkAttempt` (number) is incremented by the application-check "Try Again" button.
- **Loaders/effects:**
  1. `loadJob` uses `getJobById(id)`; sets `job`, `loading`, `error` (`err?.message || 'Unable to load this vacancy right now. Please try again.'`). Runs when `loadJob` changes (`id`).
  2. Applicant application check: `applicantUid = user && !isAdmin ? user.uid : null`. When `applicantUid` and `id` exist, sets status `loading` for the job and calls `getApplicantApplicationForJob(applicantUid, id)`; uses a `cancelled` flag in cleanup; on success stores `{ jobId: id, status: 'done', application: existing, error: '' }`; on failure status `'error'` with a message (`err?.message || 'Unable to check your application status right now. Please try again.'`). Re-runs when `applicantUid`, `id` or `checkAttempt` change.
- **Derived values:** `deadline = toDate(job.deadline)`, `deadlinePassed`, `acceptingApplications = isJobOpen(job)`, `postedDate = toDate(job.postedDate)`, `applicationReady`, `applicationFailed`, `applicationLoading`.
- **Render states:**
  - Loading the job → `Loader` ("Loading vacancy details...").
  - Job load error → error alert with `Try Again` and `Back to Vacancies`.
  - Job not found (`null`) → empty state "Vacancy not found" with `Back to Vacancies`.
  - Otherwise:
    - Back link, page header (department, title, "Posted {date}" or "Recently posted", Open/Closed badge based on `acceptingApplications`).
    - `.job-detail-grid`:
      - Description card: `job.description`, `<hr>`, Requirements list (Minimum Qualification, Minimum Experience, Application Deadline).
      - Sticky Application aside:
        - Closed warning if `job.status !== 'Open'`.
        - Deadline-passed warning if status is Open but deadline passed.
        - If `acceptingApplications`:
          - `authLoading` → `Loader` "Checking your account...".
          - Not signed in → explanatory text + `Login to Apply` (`/login`) and `Create Applicant Account` (`/register`), both with `state={{ from: location }}`.
          - Admin → info alert "Only applicant accounts can apply for vacancies. Use the admin panel to manage this job."
          - Applicant:
            - No `profile` → warning "We could not load your applicant profile. Please log out and sign in again."
            - Application check loading → `Loader` "Checking your application...".
            - Failed → error alert with `Try Again` (increments `checkAttempt`).
            - Ready with existing application → info alert (`role="status"`) "You have already applied for this vacancy [on date].", "Current status: {StatusBadge}", and `View My Applications` link.
            - Ready without an application → intro sentence + `ApplyForm` (`uid`, `profile`, `job`, `onApplied` sets `applicationCheck` to a synthetic `done` record with id `${uid}_${job.id}`, `status: 'Pending'`, `dateApplied: null`).
- **Note:** `onApplied` optimistically shows the "already applied" panel without re-reading the application document, so the confirmation shows the status "Pending" and no applied date until the page is revisited.
- **Composes:** `Loader`, `StatusBadge`, `ApplyForm` → `FileUpload`.

### 7.6 `MyApplications` — `src/pages/applicant/MyApplications.jsx`

- **Route:** `/my-applications` (inside `ProtectedRoute`).
- **Hooks:** `useAuth()` → `{ user }` (`uid = user?.uid`), `useState` ×4, `useCallback`, `useEffect`.
- **State:** `applications`, `interviews` (object keyed by application id), `loading` (`true`), `error`.
- **Loader:** `loadApplications` returns early without `uid`; otherwise `Promise.all([getApplicantApplications(uid), getApplicantInterviews(uid).catch(log + return {})])` — interview failure is non-fatal. On failure of the applications load, sets `error`, `[]`, `{}`. Runs when `uid` changes.
- **Markup:**
  - Header "My Applications" with `Browse Vacancies` link.
  - `Loader` ("Loading your applications...").
  - Error alert with `Try Again` (calls `loadApplications`).
  - Empty state when there are no applications (links to `/jobs`).
  - Otherwise count line ("You have N application(s).") and a `.grid` of `.card.application-card` items:
    - Header: job title (`|| 'Untitled vacancy'`) and `StatusBadge`.
    - Meta: Applied (`formatDate(dateApplied)`), Qualification, Experience.
    - Interview box (`.interview-box`) only when `application.status === 'Invited for Interview'` and `interviews[application.id]` exists: heading "Interview Invitation", Date (`formatDate`), Time (`formatTime`), Venue (`|| 'Not available'`).
    - Action: `View Job Details` link to `/jobs/{jobId}`.
- **Composes:** `Loader`, `StatusBadge`.

### 7.7 `AdminLogin` — `src/pages/admin/AdminLogin.jsx`

- **Route:** `/admin/login` (standalone, no layout).
- **Hooks:** `useAuth()` → `{ loginAdmin }`; `useNavigate`; `useLocation`; `useState` ×4.
- **State:** `formData` (`{ email, password }`), `errors`, `formError`, `submitting`.
- **Handler `handleSubmit`:**
  - Validates email/password.
  - `const result = await loginAdmin(email, password)`.
  - If `!result` → "We could not load your admin profile. Check your connection and try again."
  - If `!result.isAdmin` → "Access denied. This account is not an administrator."
  - Destination: `location.state?.from?.pathname` when it starts with `/admin` and is not `/admin/login`, else `/admin`. Navigates with `replace: true`, `state: { flash: 'Admin login successful.' }`.
  - Errors from `loginAdmin` (including `Access denied. This account is not an administrator.` thrown after sign-out) are shown in `formError`.
- **Markup:** `.form-card` with `.auth-brand` (logo + "NIMCOS" / "Admin / HR Portal"), header "Admin Login" and description, optional error alert, form with Admin Email, Password, submit "Sign in as Admin" ("Signing in..." while busy), footer link `Back to recruitment home` (`/`).
- **Composes:** `FormInput`.

### 7.8 `Dashboard` — `src/pages/admin/Dashboard.jsx`

- **Route:** `/admin` (admin).
- **Hooks:** `useState` ×3, `useCallback`, `useEffect`.
- **Constants:** `EMPTY_STATS = { totalApplicants: 0, totalJobs: 0, openJobs: 0, totalApplications: 0, shortlisted: 0, employed: 0 }`.
- **State:** `stats`, `loading` (`true`), `error`.
- **Loader:** `loadStats` → `getDashboardStats()` (reportService); on error sets message and resets `stats` to `EMPTY_STATS`.
- **Derived:** `hasActivity = totalApplicants + totalJobs + totalApplications > 0`.
- **Cards (in order):** Total Applicants (note "Registered applicant accounts", tone grey), Total Jobs (note "All vacancies posted"), Open Jobs ("Open and before the deadline", tone green), Total Applications ("Applications received", tone blue), Shortlisted ("Waiting for an interview", tone amber), Employed ("Candidates hired", tone green).
- **Markup:** header "Dashboard" with `Refresh` button; `Loader`; error alert with `Try Again`; `.stats-grid` of `StatCard`; then either a "Quick Actions" panel (Post a New Job, Review Applications, Manage Interviews, View Reports) or an empty state "No recruitment activity yet" with a `Post a Job` button.
- **Composes:** `Loader`, `StatCard`.

### 7.9 `ManageJobs` — `src/pages/admin/ManageJobs.jsx`

- **Route:** `/admin/jobs` (admin).
- **Hooks:** `useState` ×7, `useCallback`, `useEffect`.
- **State:** `jobs`, `loading` (`true`), `error`, `message`, `jobToClose` (job or `null`), `closing`, `closeError`.
- **Loader:** `getAllJobs()`; error message fallback "Unable to load jobs right now. Please try again."
- **Handlers:**
  - `openCloseModal(job)`: clears `message`/`closeError`, sets `jobToClose`.
  - `closeModal()`: returns if `closing`; otherwise clears the target and error.
  - `handleConfirmClose()`: sets `closing`; calls `closeJob(id)`; on success updates the matching job in `jobs` to `status: 'Closed'`, sets `message` (`"title" has been closed and no longer accepts applications.`), clears `jobToClose`; on error sets `closeError`; finally `closing = false`.
- **Markup:** header "Manage Jobs" with `Post New Job` link (`/admin/jobs/new`); success alert; `Loader`; error alert with `Try Again`; empty state "No jobs posted yet" with `Post a Job`; otherwise `JobList` with `renderActions` providing `Edit` link (`/admin/jobs/{id}/edit`) and, for `Open` jobs only, a `Close` button (`btn btn-danger btn-sm`).
- **Modal:** title "Close this job?", body with confirmation text, a muted note that the job can be reopened by editing its status back to Open, and `closeError`; footer `Cancel` and `Yes, Close Job` (busy label "Closing..."), both disabled while closing.
- **Composes:** `Loader`, `Modal`, `JobList` → `JobCard`.

### 7.10 `PostJob` — `src/pages/admin/PostJob.jsx`

- **Routes:** `/admin/jobs/new` (create) and `/admin/jobs/:id/edit` (edit).
- **Hooks:** `useParams()` (`id`), `useNavigate()`, `useState` ×3, `useCallback`, `useEffect`.
- **Derived:** `isEdit = Boolean(id)`.
- **State:** `job` (`null`), `loading` (`isEdit`), `error`.
- **Loader:** `loadJob` (only when `id` exists) → `getJobById(id)`. If not found sets `error = 'This job could not be found. It may have been removed.'`; on exception uses `err?.message || 'Unable to load this job right now. Please try again.'`. Effect runs when `isEdit`/`loadJob` change.
- **Handler `handleSubmit(payload)`:** edit → `await updateJob(id, payload)` then navigate `/admin/jobs` (`replace`, flash "Job updated successfully."); create → `await createJob(payload)` then navigate `/admin/jobs` (`replace`, flash "Job posted successfully."). Errors propagate to `JobForm`, which displays them.
- **Render:** `showForm = !isEdit || (!loading && !error && Boolean(job))`.
  - Header: "Edit Job" or "Post a New Job" with mode-specific description.
  - Edit + loading → `Loader` "Loading job details...".
  - Edit + error → error alert with the message and `Back to Manage Jobs` link.
  - `showForm` → `.panel.form-panel` containing `JobForm` keyed by `job?.id || 'new'`, `initialData={job}`, `isEdit`, `onSubmit={handleSubmit}`, `submitLabel` ("Save Changes" / "Post Job"), `cancelTo="/admin/jobs"`.
- **Composes:** `Loader`, `JobForm` → `FormInput`.

### 7.11 `Applications` — `src/pages/admin/Applications.jsx`

- **Route:** `/admin/applications` (admin).
- **Hooks:** `useState` ×14 (see below), `useCallback`, `useEffect`, `useMemo` ×4.
- **Constant:** `STATUS_FILTER_OPTIONS` from `APPLICATION_STATUSES`.
- **State:** `jobs`, `applications`, `loading` (`true`), `error`, `jobFilter` (`''`), `statusFilter` (`''`), `shortlistJobId` (`''`), `showShortlistModal` (`false`), `shortlisting`, `shortlistError`, `statusTarget` (`null` or `{ application, newStatus }`), `updatingStatus`, `statusError`, `downloadingId` (`''`), `message`, `actionError`.
- **Loader:** `loadData` → `Promise.all([getAllJobs(), getAllApplications()])`; on failure sets `error`, `[]`, `[]`.
- **Derived (`useMemo`):**
  - `jobOptions`: `{ value: job.id, label: job.title || 'Untitled vacancy' }`.
  - `filteredApplications`: by job id and/or status.
  - `hasFilters`: either filter set.
  - `shortlistJob`: selected job object.
  - `shortlistInfo`: `{ canRun, pendingCount, message }`:
    - no job → "Select a job to check whether it is ready for shortlisting."
    - deadline not passed → "Shortlisting can only run after the application deadline (date)."
    - zero pending → "The deadline has passed, but there are no Pending applications for this job."
    - otherwise ready message with pending count ("N Pending application(s) … ready to be reviewed against this job's requirements.").
- **Handlers:**
  - `clearFilters`, `handleDownloadCv` (sets `message` "CV downloaded: {fileName}" or `actionError`; resets `downloadingId`).
  - `openStatusModal`, `closeStatusModal` (blocked while updating), `handleConfirmStatusChange` (re-checks `getManualStatusOptions`; `updateApplicationStatus`; updates local row; closes modal; sets message with old → new status; errors go to `statusError`).
  - `openShortlistModal`, `closeShortlistModal` (blocked while shortlisting), `handleConfirmShortlist` (`runShortlisting(job, applications)`; updates local rows for the job's `Pending` applications using `isQualified`; closes modal; message "Shortlisting complete for "title": X shortlisted and Y not selected."; errors go to `shortlistError`).
- **Render:**
  - Header "Applications" with `Refresh` button.
  - Success message and `actionError` alerts.
  - `Loader` / load-error alert with `Try Again`.
  - **Automatic Shortlisting panel:** description, job select (`FormInput` name `shortlistJob`, placeholder "Select a job", hint "Only Pending applications for this job will change."), `Run Shortlisting` button disabled unless `shortlistInfo.canRun`, and a `.shortlist-note[.ready]` explaining status. If there are no jobs, shows "Post a job first…".
  - **Filters bar** (only when applications exist): job filter, status filter, and `Clear Filters` when `hasFilters`.
  - **Empty states:** no applications; no filter matches (with `Clear Filters`).
  - **Summary:** "Showing X of Y application(s)." then `ApplicationTable` and the `applications-cards` list of `ApplicationCard` (both rendered; CSS shows one).
  - **Shortlisting confirmation modal:** title "Run automatic shortlisting?", job title, requirements list (required qualification, minimum experience, deadline marked "(passed)", pending applications), explanation that only Pending applications change, shortlist error, footer `Cancel` / `Yes, Run Shortlisting`.
  - **Status confirmation modal:** title "Change application status?", sentence with applicant, job, current and new statuses, terminal warning for `Not Selected`, status error, footer `Cancel` / `Yes, Change Status` (danger variant for Not Selected).
- **Composes:** `FormInput`, `Loader`, `Modal`, `ApplicationTable`, `ApplicationCard`.

### 7.12 `Interviews` — `src/pages/admin/Interviews.jsx`

- **Route:** `/admin/interviews` (admin); accepts `?application=<applicationId>`.
- **Hooks:** `useState` ×6, `useSearchParams`, `useCallback`, `useEffect` ×2, `useMemo` ×2.
- **State:** `applications`, `interviews` (map keyed by application id), `loading` (`true`), `error`, `message`, `formTarget` (`null` or `{ application, interview }`).
- **Query param handling:** `requestedApplicationId = searchParams.get('application')`. After loading, an effect finds the application; if it is `Shortlisted` it opens the schedule target `{ application, interview: null }`; if it is `Invited for Interview` with an interview it opens the reschedule target; then always clears the query with `setSearchParams({}, { replace: true })`.
- **Loader:** `Promise.all([getAllApplications(), getAllInterviews()])`; error fallback "Unable to load interviews right now. Please try again.".
- **Derived:**
  - `awaitingInterview`: applications with status `Shortlisted`.
  - `scheduledInterviews`: applications with status `Invited for Interview` **and** an interview document, mapped to `{ application, interview }`, sorted by `dateTimeSortValue(interview.date, interview.time)` ascending, then applicant name.
- **Handlers:** `openScheduleModal`, `openRescheduleModal`, `closeFormModal`, and `handleSaveInterview(interviewData)`:
  - Calls `scheduleInterview(application, interviewData)` (throws propagate back to `InterviewForm` for in-modal error display).
  - On success updates `interviews[application.id]` with the saved interview and sets the application's status to `Invited for Interview` locally; closes modal; sets message ("Interview scheduled for …" or "Interview rescheduled for …" with date, time and venue).
- **Render:**
  - Header "Interviews" with `Refresh`.
  - Success alert, `Loader`, error alert with `Try Again`.
  - **Panel 1 — Shortlisted Applicants Awaiting Interview:** badge "N waiting", explanation that only Shortlisted applicants can be scheduled and saving sets "Invited for Interview"; empty text if none; table columns Applicant, Job, Qualification, Experience, Action (`Schedule Interview` button).
  - **Panel 2 — Scheduled Interviews:** badge "N scheduled", note that applicants see these details on My Applications and Reschedule changes them; empty text if none; table columns Applicant, Job, Date, Time, Venue, Action (`Reschedule` button).
  - **Modal:** title "Reschedule Interview" or "Schedule Interview", `wide`; `InterviewForm` keyed `${application.id}-${reschedule|schedule}` with `application`, `initialInterview`, `onSubmit={handleSaveInterview}`, `onCancel={closeFormModal}`.
- **Composes:** `Loader`, `Modal`, `InterviewForm` → `FormInput`.

### 7.13 `Reports` — `src/pages/admin/Reports.jsx`

- **Route:** `/admin/reports` (admin).
- **Module constants:**
  - `JOB_COLUMNS`: Job, Department, Job Status, one column per status in `APPLICATION_STATUSES` (Pending, Shortlisted, Invited for Interview, Employed, Not Selected) rendering `row.counts[status] ?? 0`, Total.
  - `CANDIDATE_COLUMNS`: Applicant, Job, Qualification (label via `getQualificationLabel`), Experience (`N year(s)`), Status (`StatusBadge`).
  - `INTERVIEW_COLUMNS`: Applicant, Job, Date (`formatDate`), Time (`formatTime`), Venue.
  - `EMPTY_TOTALS = { jobs: 0, applications: 0, shortlistedCandidates: 0, interviews: 0 }`.
- **State:** `report` (`null`), `loading` (`true`), `error`.
- **Loader:** `getRecruitmentReport()`; error fallback "Unable to load the report right now. Please try again."; on error `report` is `null`.
- **Render:**
  - Header (`page-header no-print`) "Recruitment Reports" with `Refresh` and, when loaded, `Print Report` (`window.print()`).
  - `Loader`; error alert with `Try Again`.
  - `.report-document`:
    - `.print-only.report-print-header`: "NIMCOS Staff Recruitment Report" + society name.
    - `.report-meta`: Generated (`formatDateTime(report.generatedAt)`), Jobs, Total applications, Shortlisted candidates, Interviews scheduled.
    - Three `.report-section` blocks, each with `.report-heading` and a `ReportTable`:
      1. "1. Applications by Job and Status" (`jobStatusCounts`, empty "No jobs have been posted yet.").
      2. "2. Shortlisted Candidates" (`shortlistedCandidates`, empty "No candidates have been shortlisted yet.").
      3. "3. Interview Schedule" (`interviewSchedule`, empty "No interviews are currently scheduled.").
- **Composes:** `Loader`, `ReportTable`, `StatusBadge` (rendered inside a table cell).

---

## 8. Root, Context and Hook Modules

### 8.1 `src/main.jsx`

```jsx
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </React.StrictMode>
)
```

- Mounts the app into `#root`, wraps it in `AuthProvider` (so `useAuth` works everywhere) and `React.StrictMode` (double-invokes effects in development).

### 8.2 `src/App.jsx`

- **Exports:** default `App`; internal `NotFound` component.
- **NotFound:** `div.container.page` → `.card` with `<h1>Page Not Found</h1>`, "The page you are looking for does not exist or has been moved.", and a `Back to Home` link. Rendered inside `PublicLayout` for any unmatched path.
- **Route tree:** `BrowserRouter` → `Routes` with the layouts, guards and pages listed in [PAGES_AND_ROUTES.md](./PAGES_AND_ROUTES.md). It also imports the three CSS files.

### 8.3 `AuthProvider` and `AuthContext`

- **File:** `src/context/AuthContext.jsx`
- **Exports:** `AuthContext` (created with `createContext(null)`), `AuthProvider`.
- **Props:** `children`.
- **State:** `user`, `profile`, `isAdmin`, `loading` (`true` initially).
- **Ref:** `requestRef` (request counter for stale-response protection).
- **Helper:** `fetchUserProfile(firebaseUser)` reads `admins/{uid}` and `applicants/{uid}` in parallel; returns `{ role: 'admin' | 'applicant' | null, isAdmin, profile }`.
- **`loadProfile(firebaseUser)` (`useCallback`):** increments the request id; for `null` clears user/profile/admin and sets `loading=false`; otherwise sets `user`, sets `loading=true`, awaits `fetchUserProfile`, applies results only if the request is current, logs errors, and always clears `loading` if current. Returns the result object or `null`.
- **Effects:** subscribes to `onAuthStateChanged(auth, firebaseUser => loadProfile(firebaseUser), errorHandler)` on mount; returns the unsubscribe function.
- **Actions (`useCallback`):**
  - `register(formData)` → `registerApplicant` (authService) → `loadProfile(newUser)`.
  - `login(email, password)` → `loginUser` → `loadProfile(user)`.
  - `loginAdmin(email, password)` → `loginAdminRequest` → `loadProfile(adminUser)`.
  - `logout()` → `logoutUser`, increments `requestRef`, clears `user`, `profile`, `isAdmin`, sets `loading=false`.
- **Context value (`useMemo`):** `{ user, profile, isAdmin, loading, register, login, loginAdmin, logout }`.

### 8.4 `useAuth`

- **File:** `src/hooks/useAuth.js`
- **Behaviour:** `useContext(AuthContext)`; throws `new Error('useAuth must be used inside an AuthProvider')` when the context is `null`; otherwise returns the context value.

---

## 9. Component Dependency Summary

| Component | Imports components | Imports services | Imports context/hooks | Imports utils |
| --- | --- | --- | --- | --- |
| `PublicLayout` | `Navbar`, `Footer` | — | — | — |
| `AdminLayout` | `AdminSidebar` | — (logout via `useAuth`) | `useAuth` | — |
| `ProtectedRoute` | `Loader` | — | `useAuth` | — |
| `AdminRoute` | `Loader` | — | `useAuth` | — |
| `Navbar` | — | — | `useAuth` | — |
| `Footer` | — | — | — | — |
| `FormInput` | — | — | — | — |
| `Loader` | — | — | — | — |
| `Modal` | — | — | — | — |
| `StatusBadge` | — | — | — | `constants` |
| `JobList` | `JobCard` | — | — | — |
| `JobCard` | — | — | — | `constants`, `validators` |
| `SearchBar` | `FormInput` | — | — | — |
| `JobForm` | `FormInput` | — | — | `constants`, `validators` |
| `FileUpload` | — | — | — | `constants` |
| `ApplyForm` | `FileUpload` | `applicationService.applyForJob` | — | `constants`, `validators` |
| `ApplicationTable` | `StatusBadge` | — | — | `constants`, `validators` |
| `ApplicationCard` | `StatusBadge` | — | — | `constants`, `validators` |
| `AdminSidebar` | — | — | — | — |
| `StatCard` | — | — | — | — |
| `ReportTable` | — | — | — | — |
| `InterviewForm` | `FormInput` | — | — | `validators` |
| `Home` | `Loader`, `JobList` | `jobService.getOpenJobs` | `useAuth` | — |
| `Register` | `FormInput` | — (register via `useAuth`) | `useAuth` | `constants`, `validators` |
| `Login` | `FormInput` | — (login via `useAuth`) | `useAuth` | `validators` |
| `Vacancies` | `Loader`, `JobList`, `SearchBar` | `jobService.getOpenJobs` | — | — |
| `JobDetails` | `Loader`, `StatusBadge`, `ApplyForm` | `jobService`, `applicationService` | `useAuth` | `constants`, `validators` |
| `MyApplications` | `Loader`, `StatusBadge` | `applicationService` | `useAuth` | `constants`, `validators` |
| `AdminLogin` | `FormInput` | — (loginAdmin via `useAuth`) | `useAuth` | `validators` |
| `Dashboard` | `Loader`, `StatCard` | `reportService.getDashboardStats` | — | — |
| `ManageJobs` | `Loader`, `Modal`, `JobList` | `jobService.getAllJobs`, `jobService.closeJob` | — | `constants` |
| `PostJob` | `Loader`, `JobForm` | `jobService.getJobById`, `createJob`, `updateJob` | — | — |
| `Applications` | `FormInput`, `Loader`, `Modal`, `ApplicationTable`, `ApplicationCard` | `applicationService`, `jobService.getAllJobs` | — | `constants`, `shortlist`, `validators` |
| `Interviews` | `Loader`, `Modal`, `InterviewForm` | `applicationService.getAllApplications`, `interviewService` | — | `constants`, `validators` |
| `Reports` | `Loader`, `ReportTable`, `StatusBadge` | `reportService.getRecruitmentReport` | — | `constants`, `validators` |

## 10. Cross-Cutting Component Notes

- **Prop defaults keep callers terse:** list props default to `[]`, callbacks/objects that may be absent are checked with optional chaining or conditional rendering.
- **Fallback strings** are used consistently for missing denormalised data: `'Applicant'`, `'Untitled vacancy'`, `'General'`, `'Not available'`, `'Administrator'`.
- **Loading labels** are specific per context: "Checking your session...", "Checking admin access...", "Loading open vacancies...", "Loading vacancies...", "Loading vacancy details...", "Checking your account...", "Checking your application...", "Loading your applications...", "Loading dashboard...", "Loading jobs...", "Loading job details...", "Loading applications...", "Loading interviews...", "Loading report...".
- **Empty-state copy** is central to UX and describes the next action (for example, "No applications yet" with no button because applicants create them; "No jobs posted yet" with a `Post a Job` button).
- **Only `ApplyForm` calls a service directly from a component;** every other component is driven by props, which keeps `JobList`, `JobCard`, `ApplicationTable`, `ApplicationCard`, `SearchBar`, `ReportTable`, `StatCard`, `FormInput`, `FileUpload`, `Modal`, `Loader` and `StatusBadge` reusable and easy to reason about.
- **No component uses `React.memo`, `forwardRef`, `useImperativeHandle`, portals (modals render in place), `Suspense`/`lazy`, or error boundaries.**
