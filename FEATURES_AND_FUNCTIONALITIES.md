# Features and Functionalities

This document catalogues every user-facing capability of the NIMCOS Staff Recruitment System, how each feature behaves, which role can use it and what is deliberately out of scope. Route and component details are in [PAGES_AND_ROUTES.md](./PAGES_AND_ROUTES.md) and [COMPONENT_DOCUMENTATION.md](./COMPONENT_DOCUMENTATION.md); business rules are summarised in [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md).

## 1. Feature Status Matrix

Status legend: **Implemented** = complete and wired to Firestore; **Partial** = works with stated gaps; **Console/Manual** = requires Firebase Console or a script; **Not implemented** = out of scope in the current codebase.

| Area | Feature | Actor | Status |
| --- | --- | --- | --- |
| Public | Landing page with hero, how-it-works and latest vacancies | Visitor, all | Implemented |
| Public | Open vacancy listing with title search and department filter | Visitor, all | Implemented |
| Public | Job detail page with requirements, deadline and status | Visitor, all | Implemented |
| Public | 404 page for unknown routes | Visitor, all | Implemented |
| Public | Responsive mobile navigation | All | Implemented |
| Applicant | Self-registration with profile creation | Visitor | Implemented |
| Applicant | Email/password sign-in and sign-out | Applicant, admin | Implemented |
| Applicant | Password reset / change password | Applicant | Not implemented |
| Applicant | Email verification | Applicant | Not implemented |
| Applicant | Edit profile (name, phone, qualification, experience) | Applicant | Not implemented |
| Applicant | Apply to an open job with PDF CV upload | Applicant | Implemented |
| Applicant | Duplicate-application prevention (one per job) | Applicant | Implemented |
| Applicant | Application confirmation and already-applied state | Applicant | Implemented |
| Applicant | Track applications by status | Applicant | Implemented |
| Applicant | View interview invitation (date, time, venue) | Applicant | Implemented (when status Invited for Interview) |
| Applicant | Withdraw or cancel an application | Applicant | Not implemented |
| Applicant | View/download own submitted CV | Applicant | Not implemented (and denied by rules) |
| Admin | Dedicated admin login with role check | Admin | Implemented |
| Admin | Dashboard totals and quick actions | Admin | Implemented |
| Admin | Post a job | Admin | Implemented |
| Admin | Edit a job (fields and status reopen) | Admin | Implemented |
| Admin | Close a job with confirmation | Admin | Implemented |
| Admin | Delete a job | Admin | Not implemented |
| Admin | View all applications with job/status filters | Admin | Implemented |
| Admin | Responsive application cards on phones | Admin | Implemented |
| Admin | Download applicant CV as PDF | Admin | Implemented |
| Admin | Manual application status changes with transition guard | Admin | Implemented |
| Admin | Automatic shortlisting after deadline | Admin | Implemented |
| Admin | Automatic shortlisting before deadline | Admin | Not allowed by design |
| Admin | Schedule interview for Shortlisted applicant | Admin | Implemented |
| Admin | Reschedule / update interview details | Admin | Implemented |
| Admin | Cancel / delete an interview | Admin | Not implemented |
| Admin | Reports: applications by job/status, shortlisted candidates, interview schedule | Admin | Implemented |
| Admin | Print / Save-as-PDF report | Admin | Implemented (browser print) |
| Admin | CSV/Excel export | Admin | Not implemented |
| Admin | Admin account management UI (add/remove admins) | Admin | Console/Manual |
| Admin | Manage or delete applicant accounts | Admin | Console/Manual |
| System | Sample jobs seed script | Developer/Admin | Implemented |
| System | Real-time data updates (live listeners) | All | Not implemented (one-shot reads + Refresh) |
| System | Email/SMS notifications | All | Not implemented |
| System | Security-rule support for status transitions server-side | Developer | Partial (enforced client-side) |
| System | Automated tests, linting, CI | Developer | Not implemented |

## 2. Public Features

### 2.1 Landing Page (`/`)

- **Hero section:** society kicker, welcome headline and summary, with role-aware actions:
  - Everyone: **View Open Vacancies**.
  - Visitors only: **Create Account** and **Login**.
  - Signed-in applicants: **My Applications**.
  - Signed-in admins: **Admin Dashboard**.
- **How it works:** three static guidance cards — create an account, apply with a CV (states PDF and 700 KB limit), track progress.
- **Latest Open Vacancies:** the three most recently posted open jobs (as `JobCard`s) with a **View All Vacancies** link; loading, error with retry, empty and populated states.

### 2.2 Vacancy Browsing (`/jobs`)

- Lists only jobs where `status === 'Open'` and the deadline is in the future, newest `postedDate` first.
- **Search by job title:** case-insensitive substring match, applied as the user types (client-side).
- **Department filter:** dropdown built from the departments of the loaded open jobs ("All departments" default); exact match.
- **Clear filters** action appears when either filter is active; the summary line reports "Showing X of Y open vacancy/vacancies.".
- Distinct empty states: no open vacancies at all versus no vacancies matching the current filters (with a **Clear Filters** button).
- Loading spinner and error alert with **Try Again**.

### 2.3 Job Details (`/jobs/:id`)

- Displays department, title, posted date (or "Recently posted"), and a live Open/Closed badge based on `isJobOpen` (status plus deadline).
- **Job Description** card: full description text and a **Requirements** list — Minimum Qualification (label from the qualification scale), Minimum Experience (years), Application Deadline (formatted date).
- **Application panel** adapts to viewer and job state:
  - Closed job warning ("This vacancy is closed and no longer accepts applications.") or deadline-passed warning with the deadline date.
  - Visitor: **Login to Apply** and **Create Applicant Account**, both returning to this job after authentication.
  - Admin: notice that only applicant accounts can apply.
  - Applicant without a loaded profile: warning to log out and sign in again.
  - Applicant with profile: the CV upload and submit form, or the already-applied confirmation (see section 4).
  - Application check states: loading spinner, error with **Try Again**, applied or not applied.
- Missing job ID shows a **Vacancy not found** empty state with **Back to Vacancies**.

### 2.4 404 Page

- Any unmatched public path (and unmatched `/admin/...` paths, which fall through to the public catch-all route) shows **Page Not Found** with a **Back to Home** button inside the public layout.

## 3. Applicant Account Features

### 3.1 Registration (`/register`)

| Field | Control | Rules (client-side and message) |
| --- | --- | --- |
| Full Name | Text input | Required; at least 3 characters. |
| Email Address | Email input | Required; must match `name@example.com` pattern. Stored lower-cased. |
| Phone Number | Text input | Required; 7–15 digits after removing spaces, brackets, hyphens; optional leading `+`. |
| Password | Password input | Required; at least 6 characters. Hint states the minimum. |
| Confirm Password | Password input | Required; must match Password; live re-check when Password changes. |
| Highest Qualification | Select | Required; one of SSCE (1), OND/NCE (2), HND/B.Sc (3), Postgraduate (4). |
| Years of Experience | Number input | Required; integer between 0 and 50; hint "Enter 0 if you have no work experience.". |

- Field errors appear on blur and on submit, and clear as the user edits.
- Submit button shows "Creating account..." while busy; service errors appear in an alert above the form.
- On success the applicant is signed in, their profile is loaded and they are taken to the page they originally requested (unless it was an `/admin` path) or `/jobs`, with the flash "Account created successfully. Welcome to NIMCOS!".
- The Auth account and profile creation are compensated: if the profile save fails, the Auth user is deleted (or signed out) so the email can be reused.
- Link to `/login` preserves the return path.

### 3.2 Sign-In (`/login`)

- Email and Password fields; submit button shows "Logging in..." while busy.
- Works for both applicants and admins (admins are routed to `/admin`). Errors use friendly messages ("Incorrect email or password.", rate-limit, network, etc.).
- Links to **Create an account** (preserving return state) and **Admin login**.
- No "forgot password" or "remember me" control; session persistence is Firebase's default.

### 3.3 Header Session Controls

- **Visitors:** `Login` and `Register` buttons (plus role-specific link `My Applications` or `Admin Panel` for signed-in users).
- **Signed-in users:** display name (profile `fullname` or `name`, else email) and **Logout**.
- On phones all links and actions collapse into a hamburger dropdown that closes when the route changes.

## 4. Applicant Application Features

### 4.1 CV Upload and Submission (`ApplyForm` + `FileUpload`)

- The form reminds the applicant that the application uses their profile's qualification and years of experience (displayed from `profile`); there is no way to override these per application.
- **File picker:** accepts `.pdf` only (`accept="application/pdf,.pdf"`), shows the chosen file name and human-readable size (bytes / KB / MB) with a **Remove file** button.
- **Hint while no file is selected:** "Accepted format: PDF only. Maximum size: 700 KB."
- **Validation (client and re-checked in the service):**
  - A file must be selected.
  - The name must end with `.pdf` and the MIME type must be empty, `application/pdf`, `application/x-pdf`, or `application/octet-stream`.
  - The file must not be empty and must be ≤ 700 KB (716,800 bytes).
  - The file's first bytes must be the `%PDF-` signature (checked immediately before saving).
- Validation runs when a file is selected and again on submit. The submit button reads "Submit Application" and disables with "Submitting Application..." while saving. Service errors (duplicate, closed job, network, rules) appear in an alert above the form and the form becomes editable again.
- **Preconditions enforced by UI and service:** signed-in applicant with a complete numeric profile, job open and deadline not passed, no existing application for that job.
- **On success:** the application panel immediately changes to an "already applied" confirmation showing the current status badge (`Pending`) and a **View My Applications** button, without navigating away. `dateApplied` is shown only after a later reload of the page.
- **One application per job:** the duplicate check (`getApplicantApplicationForJob`) runs before the batch; a deterministic document ID (`uid_jobId`) plus Firestore rules prevent overwriting an existing application.

### 4.2 Already-Applied State on Job Details

- Shows "You have already applied for this vacancy on <date>." (date omitted when not yet known, e.g. right after submitting).
- Shows **Current status:** with a coloured `StatusBadge`.
- Provides **View My Applications**.

### 4.3 My Applications (`/my-applications`)

- Lists the signed-in applicant's applications newest first, each as a card with:
  - Job title and current `StatusBadge` (Pending, Shortlisted, Invited for Interview, Employed, Not Selected).
  - Applied date, qualification (label at apply time), years of experience (at apply time).
  - **Interview Invitation** box (Date, Time, Venue) only when the status is `Invited for Interview` and an interview document exists. Time is shown in 12-hour format (e.g. `2:05 PM`); a missing venue falls back to "Not available".
  - **View Job Details** link back to `/jobs/{jobId}` (public page).
- Summary line ("You have 1 application." / "You have N applications.").
- Empty state with **View Open Vacancies**; load error with **Try Again**; loader while fetching.
- Interview detail fetch failures are non-fatal: the applications still render without interview boxes.
- No filters, sorting, PDF/CV view, withdraw action, or manual refresh button (returning to the page re-fetches).

## 5. Admin Features

### 5.1 Admin Access and Shell

- Dedicated `/admin/login` page (not inside public or admin layouts) with Admin Email, Password and "Sign in as Admin" button.
- Non-admin credentials are rejected and signed out with "Access denied. This account is not an administrator.".
- All `/admin/*` pages sit behind `AdminRoute` and the `AdminLayout` shell: dark green sidebar (Dashboard, Manage Jobs, Applications, Interviews, Reports), sticky top bar with hamburger (phones/tablets), "Administration" title, admin name and **Logout**.
- On screens ≤ 960 px the sidebar becomes a drawer over the content with a dim overlay; body scroll is locked while open; selecting a link closes it.
- Admin login and logout, page-level guards, and one-time flash banners after redirects.

### 5.2 Dashboard (`/admin`)

- Six live stat cards computed by `getDashboardStats`:
  - **Total Applicants** — size of `applicants`.
  - **Total Jobs** — all jobs.
  - **Open Jobs** — jobs open now (`status === 'Open'` and deadline in the future).
  - **Total Applications** — all applications.
  - **Shortlisted** — applications with status `Shortlisted` only (does not include later stages).
  - **Employed** — applications with status `Employed`.
- **Quick Actions** panel (when any applicants, jobs or applications exist): Post a New Job, Review Applications, Manage Interviews, View Reports. When nothing exists, an empty state with **Post a Job**.
- **Refresh** button re-reads the three collections; loader and error with retry.

### 5.3 Job Management

#### Post a New Job (`/admin/jobs/new`)

| Field | Control | Rules / hints |
| --- | --- | --- |
| Job Title | Text | Required, 3–100 characters; placeholder "e.g. Account Officer". |
| Department | Text | Required, 2–80 characters; placeholder "e.g. Finance". |
| Job Status | Select (Open/Closed) | Defaults to Open; hint "Closed jobs no longer appear as open vacancies.". |
| Job Description | Textarea (8 rows) | Required, 20–5000 characters; hint "Write each duty on a new line for a clear list.". |
| Required Qualification | Select (SSCE, OND/NCE, HND/B.Sc, Postgraduate) | Required; hint "Applicants must have at least this qualification.". |
| Minimum Years of Experience | Number (0–50, step 1) | Required whole number 0–50; hint "Enter 0 if no experience is required.". |
| Application Deadline | Date | Required; cannot be before today in create mode; hint "Applications close at 11:59 PM on this date.". Stored as end of day. |

- Validation on blur and submit; busy button "Saving..." (submit label "Post Job"); cancel returns to `/admin/jobs`.
- On success navigates to `/admin/jobs` with flash "Job posted successfully." and the new job appears first (newest `postedDate`).

#### Edit a Job (`/admin/jobs/:id/edit`)

- Loads the job, shows a loader, or an error alert with **Back to Manage Jobs** if it cannot be loaded.
- Prefills every field; in edit mode a past deadline is allowed (so existing jobs can be saved without extending the deadline) and the date input has no minimum.
- Submit label **Save Changes**; saves title, department, description, required qualification, minimum experience, deadline and status, preserving `postedDate`.
- Setting status back to **Open** reopens a closed job (subject to the deadline being in the future to accept applications).
- Success → `/admin/jobs` with flash "Job updated successfully.".

#### Manage Jobs (`/admin/jobs`)

- Lists every job newest first as `JobCard`s with **View Details**, **Edit** and (for Open jobs) **Close**.
- **Close** opens a confirmation modal explaining that applicants can no longer apply and that the job can be reopened by editing its status back to Open. Confirming calls `closeJob`, disables buttons ("Closing..."), updates the card to Closed in place and shows a success banner (`"<title>" has been closed and no longer accepts applications.`). Close errors show inside the modal.
- Empty state **Post a Job**; load error with **Try Again**; **Post New Job** button in the header.

### 5.4 Applications Management (`/admin/applications`)

- Loads all jobs and all applications in parallel; applications newest first.
- **Automatic Shortlisting panel:**
  - Job selector listing all jobs.
  - A status line and enabled/disabled **Run Shortlisting** button:
    - No job selected → prompt to select a job.
    - Deadline not yet passed → disabled with "Shortlisting can only run after the application deadline (<date>).".
    - Deadline passed but no `Pending` applications → disabled with explanation.
    - Otherwise enabled with count of pending applications ready for review.
  - Confirmation modal lists the job title, required qualification, minimum experience, deadline marked "(passed)", pending application count, and explains the rule: applicants meeting **both** requirements become **Shortlisted**, the rest become **Not Selected**, and non-Pending applications are unchanged. Confirming runs `runShortlisting`, patches the affected rows on screen and shows "Shortlisting complete for "<title>": X shortlisted and Y not selected.".
- **Filters bar:** filter by job and/or status (all five statuses); **Clear Filters** appears when a filter is active; summary shows the filtered count.
- **Application listing:** desktop data table (`.applications-table-wrap`) and phone cards (`.applications-cards`, shown at ≤ 760 px). Each row/card shows the applicant name, job title, qualification label, years of experience, applied date, status badge and actions.
- **Row actions by status:**

| Status | Actions shown |
| --- | --- |
| Pending | Download CV, Shortlist, Not Selected |
| Shortlisted | Download CV, **Schedule Interview** (links to `/admin/interviews?application=<id>`) |
| Invited for Interview | Download CV, Mark Employed, Not Selected |
| Employed | Download CV |
| Not Selected | Download CV |

- **Download CV:** fetches `cvs/{applicationId}` as an admin and triggers a browser PDF download with a sanitised filename; shows a success message with the filename or an error banner.
- **Manual status change:** every status button opens a confirmation modal naming the applicant, job, and "from X to Y" status. **Not Selected** uses a danger button and adds a warning that the change is final. The modal re-checks the allowed manual transition before saving; errors stay in the modal. On success the row updates in place and a message reports the change.
- **Status transition rules (client-enforced):** Pending → Shortlisted or Not Selected; Invited for Interview → Employed or Not Selected; Employed and Not Selected are terminal; Invited for Interview cannot be set manually (only by scheduling an interview); Shortlisted has no manual forward action other than scheduling an interview.
- Load error with **Try Again**, loading spinner, empty states for no applications and no filter matches, **Refresh** button.

### 5.5 Interviews Management (`/admin/interviews`)

- Loads all applications and all interviews in parallel and joins them by document ID (interview ID equals application ID).
- **Shortlisted Applicants Awaiting Interview panel:** all applications with status `Shortlisted`; badge shows "<n> waiting"; table columns Applicant, Job, Qualification, Experience, **Schedule Interview**.
- **Scheduled Interviews panel:** applications with status `Invited for Interview` that have an interview document; badge "<n> scheduled"; sorted by interview date and time ascending, then applicant name; columns Applicant, Job, Date, Time (12-hour), Venue, **Reschedule**.
- **Schedule / Reschedule modal** (`InterviewForm`): applicant and job header, then:
  - **Interview Date:** date input, required, today or later ("The interview date cannot be in the past.").
  - **Interview Time:** time input, required, valid `HH:MM` ("Enter the time the applicant should arrive.").
  - **Venue:** text input, required, 3–200 characters ("The applicant will see this venue on My Applications.").
  - Submit label **Schedule Interview** or **Save New Interview Details**; busy "Saving..."; Cancel closes the modal.
- Saving calls `scheduleInterview`, which validates again and writes the interview (`set`, so rescheduling overwrites) and the application status `Invited for Interview` in one atomic batch. The page then updates local state, closes the modal and shows e.g. "Interview scheduled for <name>: 20 Jan 2027 at 10:30 AM, <venue>." (or "Interview rescheduled for …"). Errors appear in the form alert inside the modal.
- **Deep link from Applications:** `/admin/interviews?application=<id>` opens the schedule modal for a Shortlisted application, or the reschedule modal for an Invited application with an interview; the query parameter is then removed so closing the modal does not reopen it. Other statuses simply load the page.
- Refresh button, loader, error with retry. No cancel/delete interview action.

### 5.6 Reports (`/admin/reports`)

- Generated in the browser from one read each of `jobs`, `applications` and `interviews`.
- **Meta line:** Generated (date and time), Jobs, Total applications, Shortlisted candidates, Interviews scheduled.
- **1. Applications by Job and Status:** one row per job (newest posted first) with Job, Department, Job Status, one column each for Pending, Shortlisted, Invited for Interview, Employed, Not Selected, and Total. Jobs with no applications still appear with zeros.
- **2. Shortlisted Candidates:** applications in `Shortlisted`, `Invited for Interview` or `Employed` (i.e., passed shortlisting and still in the process), sorted by job title then applicant name; columns Applicant, Job, Qualification, Experience, Status. `Not Selected` candidates are excluded.
- **3. Interview Schedule:** interviews whose application is currently `Invited for Interview`, sorted by interview date/time then applicant name; columns Applicant, Job, Date, Time, Venue. Uses application display names and interview details.
- **Refresh** regenerates the report and its timestamp; loading and error/retry states; per-table empty messages.
- **Print Report** triggers `window.print()`. Print CSS hides app chrome and buttons, shows a print-only report heading ("NIMCOS Staff Recruitment Report" with the society name), restyles tables for paper and applies page-break avoidance; the browser dialog can save as PDF.

## 6. Cross-Cutting Features

- **Centralised validation library** shared by forms and services (applicant, job, interview and CV validators; date conversion and formatting helpers).
- **Automated shortlisting rule** based on both qualification and experience, with a preview before execution.
- **Consistent status vocabulary and colour-coded badges** across applicant and admin views.
- **Field-level and form-level error handling** with friendly Firebase error messages, busy states to prevent double submits, and retry actions for load failures.
- **Flash banners** after login, registration and job save; page-level success banners for local actions.
- **Responsive layout** with breakpoints for navbar, admin sidebar, card grids, forms, tables→cards and hero.
- **Accessibility basics:** semantic landmarks, labelled controls, `aria-invalid`/`aria-describedby`, live regions, focus outline, dialog roles (see [UI_UX_DOCUMENTATION.md](./UI_UX_DOCUMENTATION.md#6-accessibility) for gaps).
- **Print stylesheet** for reports only.
- **Sample data seeding** (section 7).

## 7. Sample Data Seeding

`npm run seed` (`scripts/seedJobs.mjs`) inserts up to seven realistic sample jobs when they do not already exist (case-insensitive title match):

| Title | Department | Qualification | Min. experience | Seeded status | Deadline (from run date) |
| --- | --- | --- | --- | --- | --- |
| Accountant | Finance & Accounts | HND/B.Sc | 3 | Open | +21 days |
| Administrative Officer | Administration | HND/B.Sc | 2 | Open | +18 days |
| ICT Support Officer | ICT | HND/B.Sc | 1 | Open | +14 days |
| Internal Auditor | Internal Audit | HND/B.Sc | 4 | Open | +25 days |
| Front Desk / Member Services Officer | Membership Services | OND/NCE | 1 | Open | +10 days |
| Senior Cooperative Officer | Cooperative Services | Postgraduate | 5 | Open | +28 days |
| Records Officer | Administration | OND/NCE | 1 | Closed | −7 days |

Requirements: the five `VITE_FIREBASE_*` values in `.env` and `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` in the terminal or an untracked `.env.seed` file, belonging to an existing admin. The script verifies `admins/{uid}`, skips existing titles, writes only to `jobs` and signs out in all cases. Seed jobs get explicit `postedDate` values (staggered 1–6 days ago for open roles, 30 days ago for the closed Records Officer role) and deadline times of 23:59:59 on the computed day.

## 8. Rules Summary for Features

| Rule | Where it applies |
| --- | --- |
| Visitors can browse jobs; only applicants with accounts can apply. | Public pages, Job Details panel, rules on `applications` create. |
| An applicant can hold only one application per job. | Duplicate check in `applyForJob`, document ID `uid_jobId`, rules ID check. |
| Applications snapshot profile qualification/experience and job title at apply time; they cannot be edited afterwards. | `applyForJob`, rules `matchesProfile`, immutable status for applicants. |
| Applications are accepted only while the job is `Open` and before the deadline (end of deadline day). | `isJobOpen` in UI/service, rules `jobOpen` using server time. |
| CV must be a non-empty PDF ≤ 700 KB with a `%PDF-` signature. | `validateCvFile`, `readCvBytes`, rules size limit. |
| Automatic shortlisting runs only after the deadline and only touches `Pending` applications of the selected job; a candidate is shortlisted only when qualification **and** experience both meet the job requirements. | `Applications` page + `isPastDeadline`, `getShortlistResult`, `isQualified`, `runShortlisting`. |
| `Pending` can become `Shortlisted` or `Not Selected`; `Shortlisted` can only progress by scheduling an interview; `Invited for Interview` can become `Employed` or `Not Selected`; `Employed` and `Not Selected` are terminal. | `STATUS_TRANSITIONS`, `getManualStatusOptions`, `updateApplicationStatus`, `scheduleInterview`, `Applications` UI. |
| An interview can be scheduled only for `Shortlisted` applications and rescheduled for `Invited for Interview` applications; one interview per application; scheduling makes the status `Invited for Interview` atomically. | `scheduleInterview`, `Interviews` UI. |
| Manual status changes are confirmed first; `Not Selected` is flagged as final. | `Applications` confirmation modals. |
| Only admins can manage jobs, applications, interviews and reports; only admins can read CVs. | Guards, `AdminRoute`, `firestore.rules`. |
| No record can be deleted through the application. | No delete UI or service calls; rules deny deletes. |

## 9. Limitations and Out-of-Scope Capabilities

- **Account self-service:** no password reset, email verification, password change, account deletion, or profile editing.
- **Application self-service:** no withdraw, edit, re-apply after withdrawal, or CV preview/download by the applicant.
- **Admin actions absent:** no delete job, delete/cancel interview, delete application, edit applicant data, add/remove admins, or bulk actions beyond shortlisting.
- **Communication:** no email or SMS notifications (registration, shortlisting, interview invitation or status change); applicants must return to the portal to see status and interview details.
- **Search/scale:** search exists only on Vacancies; the admin Applications list filters by job/status only (no text search); no pagination, sorting controls or exports (CSV/Excel).
- **Freshness:** data is loaded once per page visit; there are no real-time listeners, so other sessions' changes appear only after Refresh or navigation.
- **Client-enforced business rules:** status transition limits, shortlisting eligibility, and interview preconditions are enforced in the app, not in Firestore rules (admin writes are role-checked only).
- **Reporting:** reports are on-screen/print only; there is no saved report history, scheduling, charts or CSV export.
- **Internationalisation and theming:** English only, no dark mode, no customisation.
- **Quality tooling:** no automated test suite, linter, formatter configuration, TypeScript or CI pipeline.
