# Project Overview

## 1. Introduction

The **NIMCOS Staff Recruitment Portal** is an automated online staff recruitment system built for the **Nigeria Immigration Service Staff Multipurpose Cooperative Society Ltd (NIMCOS)**. It replaces a manual, paper-based recruitment process with a single web application where:

- **Applicants** create an account, browse open vacancies, apply by uploading a PDF CV, and track their application status and interview invitations.
- **Admin / HR staff** publish and manage vacancies, review applications, download CVs, change application statuses, run rule-based automatic shortlisting after a deadline, schedule and reschedule interviews, and print recruitment reports.

The system is delivered as a client-side single-page application (SPA) that communicates directly with Firebase services. There is no custom server, REST API or Cloud Functions layer.

| Item | Value |
| --- | --- |
| Application name | NIMCOS Staff Recruitment Portal / Automated Online Staff Recruitment System |
| Organization | Nigeria Immigration Service Staff Multipurpose Cooperative Society Ltd (NIMCOS) |
| UI title | `NIMCOS \| Staff Recruitment System` (`index.html`) |
| Version | `1.0.0` (`package.json`) |
| Architecture | React SPA + Firebase Authentication + Cloud Firestore + Firebase Hosting |
| Deployment target | Firebase Hosting project alias `nimcos-recruitment` |

## 2. Background and Problem Statement

Recruitment for a staff cooperative involves publishing vacancies, collecting applications and CVs, checking eligibility, inviting shortlisted candidates for interviews, recording outcomes and producing reports for management. When this is done manually:

- Applications and CVs are scattered across email inboxes and paper files.
- Eligibility checks (qualification and years of experience) are slow and inconsistent.
- Applicants have no reliable way to know whether they applied successfully or what stage their application has reached.
- Interview scheduling and recruitment reporting are manual and error-prone.

This application addresses those problems with one shared workflow and one source of truth (Cloud Firestore), where eligibility rules are deterministic, every status change is visible to the applicant, and every application is tied to the vacancy and the applicant's profile at the time of applying.

## 3. Objectives

1. Provide a public, mobile-friendly portal listing all vacancies that are currently open.
2. Allow applicants to register, maintain a profile (qualification and experience) and apply to a vacancy once, with a PDF CV.
3. Enforce recruitment rules automatically, including deadline enforcement, qualification and experience matching, duplicate-application prevention and a controlled status workflow.
4. Give Admin / HR staff a protected back office to manage jobs, review and download CVs, change statuses, run automatic shortlisting and manage interviews.
5. Produce dashboard statistics and a printable recruitment report (applications per job and status, shortlisted candidates, interview schedule).
6. Keep the deployment lightweight and low-cost using managed Firebase services (Spark plan) with no server to maintain.

## 4. Scope

### 4.1 In Scope (implemented)

- Applicant registration and login with email/password (Firebase Authentication).
- Applicant profile document (`applicants/{uid}`) holding full name, email, phone, highest qualification (1–4) and years of experience (0–50).
- Public vacancy listing showing only jobs with status `Open` whose deadline is in the future; search by job title and filter by department (client-side).
- Job detail page with description, requirements, deadline and an application panel that adapts to the visitor's authentication state and application history.
- Application submission with a single PDF CV (max 700 KB), stored atomically with the application. Qualification and experience are snapshotted at apply time.
- "My Applications" page listing the applicant's applications with status badges and any interview invitation.
- Admin login (separate page) restricted to Auth users that have an `admins/{uid}` document.
- Admin Dashboard with six live counts (Total Applicants, Total Jobs, Open Jobs, Total Applications, Shortlisted, Employed) and quick actions.
- Manage Jobs: list all jobs, post a job, edit a job, close a job (with confirmation), reopen by editing status back to `Open`.
- Applications management: Automatic Shortlisting panel (select a job, run after deadline), filters by job and status, responsive table/cards, CV download, confirmed manual status changes.
- Interviews: shortlisted applicants awaiting interview, scheduled interviews list, schedule and reschedule via modal form; saving an interview sets the application status to `Invited for Interview` in the same batch.
- Reports: three tables (Applications by Job and Status, Shortlisted Candidates, Interview Schedule) plus a print/PDF-friendly view.
- Firestore Security Rules enforcing roles, ownership, fixed document IDs, application status on creation, job-open check, profile snapshot match, CV-before-application rule and CV size limit.
- Sample-data seeding script (`npm run seed`).

### 4.2 Out of Scope (not implemented)

- Password reset, email verification, multi-factor authentication.
- Email/SMS notifications and any background processing (no Cloud Functions).
- Applicant profile editing after registration, uploading/replacing a CV outside an application, viewing one's own uploaded CV.
- Deleting jobs, applications, CVs, interviews or applicants from the app.
- Admin account management UI (creating/removing admins), roles beyond applicant/admin.
- Pagination, server-side sorting/filtering, realtime updates (`onSnapshot`), offline persistence.
- Online tests, scoring beyond the qualification/experience rule, interview feedback records.
- File storage in Cloud Storage (CVs are stored as Firestore `Bytes`).
- Automated tests, linting configuration and CI/CD pipelines.

## 5. Stakeholders and Roles

| Role | How it is identified | Capabilities |
| --- | --- | --- |
| Visitor | No signed-in Firebase user | View Home, Vacancies, Job Details; open Register and Login. Cannot apply or view My Applications. |
| Applicant | Signed-in Auth user with an `applicants/{uid}` document (and no `admins/{uid}` document) | Everything a visitor can do, plus submit applications, view My Applications and interview invitations. |
| Admin / HR | Signed-in Auth user with an `admins/{uid}` document (`isAdmin` is checked first, so an admin document takes precedence) | Access the entire `/admin` area (Dashboard, Manage Jobs, Post/Edit Job, Applications, Interviews, Reports). Admins cannot apply for jobs through the UI; Job Details shows an informational message instead. |
| Unclassified Auth user | Signed-in Auth user with neither document | Signed in but `profile` is `null` and `isAdmin` is `false`. Can reach `/my-applications` (empty list) but cannot apply because Job Details asks for a valid profile. |
| System owner / developer | Firebase console access | Creates the Firebase project, enables Auth and Firestore, publishes rules, creates admin accounts, optionally seeds sample jobs, deploys hosting. |

Role detection is performed in `AuthContext.fetchUserProfile` (`src/context/AuthContext.jsx`) by reading `admins/{uid}` and `applicants/{uid}` in parallel; an existing admin document wins.

## 6. Core Business Rules

| # | Rule | Where enforced |
| --- | --- | --- |
| 1 | A job accepts applications only when `status == "Open"` **and** the deadline is in the future (`deadline > now`). | `isJobOpen` (`jobService.js`), `applyForJob` (`applicationService.js`), Job Details UI, `jobOpen()` in `firestore.rules`. |
| 2 | A deadline date entered as `YYYY-MM-DD` means the end of that day (local time) — the job stays open until 23:59:59.999. | `inputValueToDeadline` (`validators.js`), `JobForm` hint, `jobService.createJob/updateJob`. |
| 3 | Qualification levels are ordered: `1 = SSCE`, `2 = OND/NCE`, `3 = HND/B.Sc`, `4 = Postgraduate`. | `QUALIFICATION_LEVELS` (`constants.js`), register and job forms. |
| 4 | An applicant can apply only once per job. The application document ID is fixed to `uid_jobId`. | `applyForJob` duplicate check, `applications` create rule (`appId == uid + '_' + jobId`). |
| 5 | Application data must snapshot the applicant's current profile: `qualificationAtApply` and `experienceAtApply` must equal `applicants/{uid}.qualification` and `.experience`. | `matchesProfile()` in `firestore.rules`; values written by `applyForJob`. |
| 6 | A new application must have status `Pending` and must be created in the same batch as its CV document `cvs/{uid}_{jobId}`, whose file is at most 700 KB. | `applications` create rule (`status == 'Pending'`, `existsAfter(cvs/appId)`, `jobOpen(jobId)`), `cvs` create rule (`appId.matches(uid + '_.*')`, `file.size() <= 700*1024`), and the `writeBatch` in `applyForJob`. |
| 7 | CVs must be PDF files (`.pdf` name, allowed MIME type, `%PDF-` signature) and not empty. The UI limit is 700 KB. | `validateCvFile` (`validators.js`), `readCvBytes` (`applicationService.js`), rules size check. |
| 8 | Status transitions follow a fixed workflow. Manual changes are limited to `getManualStatusOptions`; `Invited for Interview` can only be set by scheduling an interview. | `STATUS_TRANSITIONS` / `getManualStatusOptions` (`constants.js`), `updateApplicationStatus` and `scheduleInterview` (`applicationService.js`, `interviewService.js`), UI buttons in `ApplicationTable`/`ApplicationCard`. |
| 9 | Automatic shortlisting is allowed only after the job deadline and reviews only `Pending` applications for that job. Both requirements must be met (`qualification >= required` and `experience >= required`) to become `Shortlisted`; otherwise `Not Selected`. | `isPastDeadline`, `isQualified`, `getShortlistResult` (`shortlist.js`), `runShortlisting` (`applicationService.js`), `Applications.jsx`. |
| 10 | Scheduling an interview requires an application in `Shortlisted` (invite) or `Invited for Interview` (reschedule). Interview date cannot be in the past; time must be 24-hour `HH:MM`; venue 3–200 characters. Saving sets the application to `Invited for Interview` atomically. | `scheduleInterview` (`interviewService.js`), `validateInterviewDate/Time/Venue` (`validators.js`), `InterviewForm.jsx`. |
| 11 | An applicant sees an interview invitation only when the application status is `Invited for Interview` and an interview document exists. | `MyApplications.jsx`. |
| 12 | Reports include: every job with per-status counts; "Shortlisted Candidates" = applications in `Shortlisted`, `Invited for Interview` or `Employed`; "Interview Schedule" = interviews whose application is currently `Invited for Interview`. | `buildRecruitmentReport` (`reportService.js`). |
| 13 | Only admin documents can create/update jobs and write interviews; only owners can create/update their own applicant profile. | `firestore.rules`. |

## 7. System Architecture

### 7.1 High-Level Architecture

```mermaid
flowchart LR
    subgraph Client["Browser (React SPA)"]
        UI["Pages and Components"]
        CTX["AuthContext (auth state and role)"]
        SVC["Service layer (auth, job, application, interview, report)"]
        CFG["firebase/config.js"]
    end

    subgraph Firebase["Firebase (project: nimcos-recruitment)"]
        AUTH["Firebase Authentication<br/>Email/Password"]
        FS["Cloud Firestore<br/>database ID: default"]
        RULES["firestore.rules"]
        HOST["Firebase Hosting<br/>dist + SPA rewrite"]
    end

    UI --> CTX
    UI --> SVC
    CTX --> SVC
    CTX --> CFG
    SVC --> CFG
    CFG --> AUTH
    CFG --> FS
    RULES -. enforced by .-> FS
    HOST -. serves .-> Client
```

### 7.2 Layers

| Layer | Location | Responsibility |
| --- | --- | --- |
| Entry and routing | `src/main.jsx`, `src/App.jsx` | Mount React, wrap in `AuthProvider`, declare routes/layouts/guards, import CSS. |
| Layouts and guards | `src/layouts`, `src/components/routes` | Public chrome (Navbar/Footer/flash) and admin chrome (sidebar/topbar/flash); route protection and redirects. |
| Pages | `src/pages/applicant`, `src/pages/admin` | Page-level state, data loading, forms, modals and composition of components. |
| Components | `src/components/{common,jobs,applications,admin}` | Reusable UI and feature widgets. |
| State | `src/context/AuthContext.jsx`, `src/hooks/useAuth.js` | Global authentication state, role detection and auth actions. |
| Services | `src/services/*.js` | All Firebase Auth/Firestore reads and writes; error-code-to-message mapping; business operations. |
| Firebase | `src/firebase/config.js` | Single initialization of Firebase app, Auth and Firestore (`default` database). |
| Utilities | `src/utils/{constants,validators,shortlist}.js` | Enumerations, transitions, validation, formatting, date helpers, shortlisting rule. |
| Styles | `src/styles/{global,forms,admin}.css` | Design tokens and all visual styling, responsive rules and print styles. |
| Backend rules | `firestore.rules` | Server-side authorization and integrity checks. |
| Scripts | `scripts/seedJobs.mjs` | Admin-authenticated sample job seeding using the Firebase Web SDK in Node. |

### 7.3 Request and Data Path

A typical interaction follows this path:

```text
Component event → page handler → service function → Firebase SDK call (Auth/Firestore)
               → Security Rules evaluate on the server → result or mapped error → component state update
```

Pages own their loading, error and success states and update local lists after a successful mutation instead of re-fetching (for example, after a status change, shortlisting or interview save). See [FRONTEND_ARCHITECTURE.md](./FRONTEND_ARCHITECTURE.md) and [DATA_FLOW_AND_WORKFLOWS.md](./DATA_FLOW_AND_WORKFLOWS.md).

## 8. User Journeys

### 8.1 Applicant Journey

1. **Discover** — Visitor opens Home, sees the hero, a three-step explanation and up to three of the latest open vacancies; opens Vacancies (`/jobs`) for the full open list with search and department filter.
2. **Register** — Creates an account on `/register`: full name, email, phone, password (min 6 chars) + confirmation, highest qualification and years of experience (0–50). On success the user is signed in and redirected to the page they came from (unless it was an `/admin` path, in which case `/jobs`), with a welcome flash message.
3. **Apply** — Opens a vacancy (`/jobs/:id`). If not signed in, the application panel shows "Login to Apply" / "Create Applicant Account" links that preserve the return path. Signed-in applicants without an existing application upload a PDF CV and submit. The profile's qualification and experience are shown and snapshotted into the application.
4. **Track** — On **My Applications** (`/my-applications`), the applicant sees each application as a card with job title, status badge, applied date, qualification, experience, and, once invited, the interview date, time and venue. "View Job Details" links back to the job.
5. **Outcome** — The status badge reflects the admin's decision (`Shortlisted`, `Invited for Interview`, `Employed`, `Not Selected`).

### 8.2 Admin / HR Journey

1. **Sign in** — `/admin/login` → `loginAdmin` verifies the Auth account and requires an `admins/{uid}` document; otherwise the account is signed out and "Access denied" is shown. Success enters `/admin` with a flash message.
2. **Monitor** — Dashboard shows six counts and quick actions (or a "No recruitment activity yet" empty state when there are no applicants, jobs or applications).
3. **Publish** — Manage Jobs → Post New Job (`/admin/jobs/new`) → validated form → job appears newest first. Existing jobs can be edited (`/admin/jobs/:id/edit`) or closed from the list with a confirmation modal.
4. **Review applications** — Applications page lists applications newest first, filterable by job and status. The admin downloads CVs (stored PDF bytes saved via the browser), changes statuses manually (confirmed in a modal), or runs automatic shortlisting for a job whose deadline has passed.
5. **Invite** — For a `Shortlisted` application, "Schedule Interview" (on the Applications page or the Interviews page) opens the interview form. Saving writes the interview and sets the status to `Invited for Interview` in one batch. Existing interviews can be rescheduled.
6. **Decide** — Back on Applications, an `Invited for Interview` applicant can be marked `Employed` or `Not Selected`.
7. **Report** — Reports shows applications per job and status, shortlisted candidates and the interview schedule, and can be printed or saved as PDF via `window.print()`.

## 9. Recruitment Lifecycle

```mermaid
flowchart TD
    A["Admin posts a job (status Open, deadline future)"] --> B["Job appears on Home and Vacancies"]
    B --> C["Applicant registers / logs in"]
    C --> D["Applicant opens Job Details and submits CV"]
    D --> E{"Rules: job open, Pending status, uid_jobId, profile snapshot, CV exists <= 700KB"}
    E -- pass --> F["Application + CV saved in one batch (Pending)"]
    E -- fail --> D
    F --> G{"Deadline passed?"}
    G -- no --> H["Application remains Pending"]
    G -- yes --> I["Admin runs Automatic Shortlisting (or manual actions)"]
    I --> J{"Meets qualification AND experience?"}
    J -- yes --> K["Shortlisted"]
    J -- no --> L["Not Selected"]
    K --> M["Admin schedules interview"]
    M --> N["Invited for Interview + interview document saved atomically"]
    N --> O{"Interview reschedule or outcome"}
    O -- reschedule --> N
    O -- employed --> P["Employed"]
    O -- not selected --> L2["Not Selected"]
```

## 10. Implementation Status

| Module | Status | Notes |
| --- | --- | --- |
| Project setup and tooling | Implemented | Vite, React, Router, Firebase SDK, scripts (`dev`, `build`, `preview`, `deploy`, `seed`), `.env.example`, `.firebaserc`, `firebase.json`. |
| Styling foundation | Implemented | Global tokens, forms, admin styles, responsive breakpoints, print styles. |
| Common components | Implemented | `FormInput`, `Loader`, `Modal`, `StatusBadge`, `Navbar`, `Footer`, route guards. |
| Applicant area | Implemented | Home, Register, Login, Vacancies, JobDetails, MyApplications. |
| Admin area | Implemented | AdminLogin, Dashboard, ManageJobs, PostJob, Applications, Interviews, Reports. |
| Business services | Implemented | Auth, jobs, applications (apply, status, CV download, shortlist), interviews, reports. |
| Firestore rules | Implemented and deployed by the developer | See [AUTHENTICATION_AND_SECURITY.md](./AUTHENTICATION_AND_SECURITY.md). |
| Sample data seed | Implemented | 7 jobs, idempotent by title, requires admin credentials. |
| Hosting deployment | Configured, not performed in this codebase | `firebase.json` and `.firebaserc` are ready; `npm run deploy` performs hosting + rules deploy. |
| Automated tests / lint | Not implemented | No test framework or lint configuration in the repository. |
| Realtime updates, pagination, notifications | Not implemented | Out of current scope. |

## 11. Glossary

| Term | Meaning |
| --- | --- |
| Applicant | A registered user with an `applicants/{uid}` profile who can apply for vacancies. |
| Admin / HR | A user with an `admins/{uid}` document who can access the admin area. |
| Vacancy / Job | A document in the `jobs` collection with title, department, description, required qualification, minimum experience, deadline and status. |
| Application | A document in `applications` with ID `{uid}_{jobId}` linking an applicant to a job, with status and snapshotted qualification/experience. |
| CV | The applicant's PDF uploaded when applying, stored as `Bytes` in `cvs/{uid}_{jobId}`. |
| Interview | A document in `interviews` with ID `{uid}_{jobId}` holding date, time and venue for an invited applicant. |
| Shortlisting | Deciding which `Pending` applications meet a job's qualification and experience requirements; automatic shortlisting does this for all pending applications of a job after its deadline. |
| Firestore Security Rules | Server-side rules in `firestore.rules` that decide whether each read/write is allowed. |
| Database ID `default` | The name of the Firestore database used by this project; passed explicitly to `getFirestore(app, 'default')`. |
| Spark plan | Firebase's free pricing tier, referenced in project planning; the app relies only on Auth, Firestore and Hosting. |

## 12. Related Documents

- [README.md](./README.md) — quick start and navigation hub.
- [FRONTEND_ARCHITECTURE.md](./FRONTEND_ARCHITECTURE.md) — how the UI is structured.
- [DATABASE_DOCUMENTATION.md](./DATABASE_DOCUMENTATION.md) — data model and ERD.
- [AUTHENTICATION_AND_SECURITY.md](./AUTHENTICATION_AND_SECURITY.md) — auth and rules in depth.
- [DATA_FLOW_AND_WORKFLOWS.md](./DATA_FLOW_AND_WORKFLOWS.md) — process diagrams.
- [FEATURES_AND_FUNCTIONALITIES.md](./FEATURES_AND_FUNCTIONALITIES.md) — complete feature catalogue.
