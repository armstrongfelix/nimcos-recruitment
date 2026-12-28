# Database Documentation

This document describes the Cloud Firestore data model used by the NIMCOS Staff Recruitment System: databases and collections, document identifiers, fields and types, relationships, the write patterns used by the application, and the security-rule implications that shape how data is read and written.

## 1. Database Platform and Connection

| Item | Value |
| --- | --- |
| Product | Cloud Firestore (Firebase modular SDK `firebase/firestore` 10.14.1, web SDK v10) |
| Firebase project | `nimcos-recruitment` (project number `753434957881`, `.firebaserc` / `.env`) |
| Database ID | `default` — a custom-named database, **not** the built-in `(default)` database |
| Edition / mode | Firestore Native (Enterprise edition per project setup); standard Firestore API |
| Access pattern | Client SDK directly from the browser; no backend server, Cloud Functions, or REST proxy |
| Security | `firestore.rules` (rules_version 2), deployed with `npx firebase-tools deploy --only firestore --project nimcos-recruitment` |
| Billing plan | Spark (free tier); no billing account, no Cloud Storage, no Cloud Functions |

Because the database is named `default` and not `(default)`, every entry point must pass the database ID explicitly:

| Location | Code |
| --- | --- |
| `src/firebase/config.js` | `export const db = getFirestore(app, 'default')` |
| `scripts/seedJobs.mjs` | `const db = getFirestore(app, 'default')` |
| `firebase.json` | `"firestore": [{ "database": "default", "rules": "firestore.rules" }]` |

Calling `getFirestore(app)` without the ID would target the non-existent `(default)` database and requests would fail. This is the single most important configuration detail when adding new Firebase tooling or scripts.

There is no ORM, no schema definition file, and no migrations. "Schema" is implicit: it lives in the service functions (`src/services/`), the validation helpers (`src/utils/validators.js`), the rules file, and this documentation.

## 2. Collections at a Glance

All data lives in six top-level collections. There are no subcollections, no collection groups, and no server-side aggregated documents.

| Collection | Document ID | Created / written by | Read by | Purpose |
| --- | --- | --- | --- | --- |
| `admins` | Firebase Auth UID | Firebase Console only (rules deny all writes) | `authService.loginAdmin`, `AuthContext.fetchUserProfile` | Marks a login account as an administrator. Existence is the role flag; data fields are optional and only used for display names. |
| `applicants` | Firebase Auth UID | `authService.registerApplicant` (owner, at signup); owner updates allowed by rules but no update UI exists | `AuthContext.fetchUserProfile`, `reportService.getDashboardStats` (admin count) | Applicant profile: contact details, qualification level and years of experience. |
| `jobs` | Auto-generated (`addDoc`) | `jobService.createJob`, `updateJob`, `closeJob`, and `scripts/seedJobs.mjs` (admin only) | `jobService` functions, `reportService` | Vacancies with requirements, deadline and Open/Closed status. |
| `applications` | Deterministic: `<uid>_<jobId>` | `applicationService.applyForJob` (batch with CV), `updateApplicationStatus`, `runShortlisting`, `interviewService.scheduleInterview` (status update in batch) | `applicationService`, `interviewService`, `reportService` | One application per applicant per job, with a status snapshot and denormalised names. |
| `cvs` | Same as application: `<uid>_<jobId>` | `applicationService.applyForJob` (same batch as the application) | `applicationService.downloadCv` (admin only) | The applicant's CV PDF stored as Firestore `Bytes`, plus a display file name. |
| `interviews` | Same as application: `<uid>_<jobId>` | `interviewService.scheduleInterview` (batch with the status update) | `interviewService.getAllInterviews`, `applicationService.getApplicantInterviews`, `reportService.getRecruitmentReport` | Interview date, time and venue for a shortlisted/invited application. |

## 3. Entity–Relationship Diagram

```mermaid
erDiagram
    AUTH_USERS ||--o| ADMINS : "document id = uid"
    AUTH_USERS ||--o| APPLICANTS : "document id = uid"
    APPLICANTS ||--o{ APPLICATIONS : "applicantId"
    JOBS ||--o{ APPLICATIONS : "jobId"
    APPLICATIONS ||--|| CVS : "same id uid_jobId"
    APPLICATIONS ||--o| INTERVIEWS : "same id uid_jobId"

    AUTH_USERS {
        string uid PK "Firebase Authentication"
        string email
    }
    ADMINS {
        string id PK "= uid"
    }
    APPLICANTS {
        string id PK "= uid"
        string fullname
        string email
        string phone
        number qualification "1-4"
        number experience "0-50"
        timestamp createdAt
    }
    JOBS {
        string id PK "auto"
        string title
        string department
        string description
        number qualificationRequired "1-4"
        number minExperience "0-50"
        timestamp deadline
        string status "Open | Closed"
        timestamp postedDate
    }
    APPLICATIONS {
        string id PK "uid_jobId"
        string applicantId FK
        string jobId FK
        string applicantName "snapshot"
        string jobTitle "snapshot"
        number qualificationAtApply "snapshot"
        number experienceAtApply "snapshot"
        string status "Pending | Shortlisted | Invited for Interview | Employed | Not Selected"
        timestamp dateApplied
    }
    CVS {
        string id PK "= application id"
        string applicantId FK
        string fileName
        bytes file "PDF <= 700 KB"
    }
    INTERVIEWS {
        string id PK "= application id"
        string applicantId FK
        timestamp date
        string time "HH:MM 24h"
        string venue
    }
```

Firebase Authentication (`AUTH_USERS`) is a separate service; the `admins` and `applicants` documents are keyed by the Auth UID and are not automatically created by Firebase — the application (or an administrator in the console) creates them.

## 4. Collection Reference

Type notation: `string`, `number`, `boolean`, `timestamp` (Firestore `Timestamp`), `bytes` (Firestore `Bytes`), `null`.

### 4.1 `admins/{uid}`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| (document existence) | — | Yes | The only thing the application checks. Any field set is returned in `profile` from `AuthContext` and may be used for display (`profile.fullname`, `profile.name`). No specific fields are read by services or rules. |

- **ID:** Firebase Auth UID of the administrator.
- **Created by:** manual action in the Firebase Console (no UI or script creates admin documents). See [AUTHENTICATION_AND_SECURITY.md](./AUTHENTICATION_AND_SECURITY.md#admin-bootstrap).
- **Typical fields (optional, for display):** `fullname` or `name` (string) — used by `AdminLayout` / `Navbar` display-name fallback chain.
- **Rules:** `read` only by the owner (`admins/{uid}` where `request.auth.uid == uid`); all writes denied. Admin management is console-only.

### 4.2 `applicants/{uid}`

| Field | Type | Required | Constraints (client validation) | Notes |
| --- | --- | --- | --- | --- |
| `fullname` | string | Yes | Trimmed; at least 3 characters | Stored trimmed. Displayed in admin tables; copied into `applications.applicantName`. |
| `email` | string | Yes | Valid email format | Lower-cased and trimmed before saving. Also used as the Auth email. |
| `phone` | string | Yes | 7–15 digits after removing spaces, brackets, dashes; optional leading `+` | Stored trimmed as entered. |
| `qualification` | number | Yes | One of `1` SSCE, `2` OND/NCE, `3` HND/B.Sc, `4` Postgraduate | Converted with `Number()` before saving. Copied to `applications.qualificationAtApply` at apply time. |
| `experience` | number | Yes | Integer 0–50 | Converted with `Number()`. Copied to `applications.experienceAtApply` at apply time. |
| `createdAt` | timestamp | Yes (written at signup) | Server timestamp (`serverTimestamp()`) | Not displayed in the current UI. |

- **ID:** Firebase Auth UID of the applicant.
- **Created by:** `registerApplicant` via `setDoc(doc(db, 'applicants', uid), …)` immediately after `createUserWithEmailAndPassword`. If the profile write fails, the Auth account is deleted (or signed out if deletion fails) so the email can be reused.
- **Rules:** `read` if owner or admin; `create, update` if owner (`request.auth.uid == uid`). No delete rule. Rules do **not** validate field types or values for writes; they rely on the client validators.
- **Update path in the UI:** none. The rules technically allow the owner to update the document; the app has no edit-profile screen.

### 4.3 `jobs/{jobId}`

| Field | Type | Required | Constraints (client validation) | Notes |
| --- | --- | --- | --- | --- |
| `title` | string | Yes | 3–100 characters, trimmed | Used for "duplicate title" checks in the seed script only. |
| `department` | string | Yes | 2–80 characters, trimmed | Shown as department label and filter option; fallback `'General'` in reports/cards. |
| `description` | string | Yes | 20–5000 characters, trimmed | Free text including line breaks and dashed lists. |
| `qualificationRequired` | number | Yes | 1–4 (same scale as applicant qualification) | Requirement for shortlisting. |
| `minExperience` | number | Yes | Integer 0–50 | Requirement for shortlisting. |
| `deadline` | timestamp | Yes | Must be a valid date; create mode forbids dates before today; edit mode allows past dates | Applications close at the end of the deadline day: stored as a local `Date` at `23:59:59.999`, converted with `Timestamp.fromDate`. |
| `status` | string | Yes | Exactly `'Open'` or `'Closed'` | Anything other than `'Closed'` is normalised to `'Open'` on save. Open also requires `now < deadline` to accept applications. |
| `postedDate` | timestamp | Yes (written on create) | Server timestamp (`serverTimestamp()`) in app-created jobs | Used for "newest first" sorting and "Posted …" display. `updateJob` does not modify it. Seed-created jobs use an explicit client `Timestamp` (see section 7.2). |

- **ID:** Firestore auto-ID from `addDoc(collection(db, 'jobs'), …)`.
- **Created by:** `createJob` (admin UI) or `scripts/seedJobs.mjs` (signs in as an admin). **Updated by:** `updateJob(id, payload)` (rewrites the seven editable fields above, preserving `postedDate`) and `closeJob(id)` (writes only `{ status: 'Closed' }`). Reopening is an edit that sets `status: 'Open'`.
- **Rules:** `read` public (`allow read: if true`); `create, update` admin only. No delete rule, no field validation on write. Any signed-in admin can craft arbitrary job documents directly through the SDK; rules do not check the shape.
- **Derived state:** "accepting applications" is not stored; it is computed by `jobService.isJobOpen(job)` (status `Open` and `deadline > now`). "Past deadline" is `isPastDeadline(job)` (`now >= deadline`).

### 4.4 `applications/{appId}`

| Field | Type | Required | Written by | Notes |
| --- | --- | --- | --- | --- |
| `applicantId` | string | Yes | `applyForJob` | Must equal the signed-in user's UID on create (rules). Used for applicant-scoped queries and ownership checks. |
| `jobId` | string | Yes | `applyForJob` | The job document ID. Combined with the UID to form the document ID and drives the `jobOpen()` rule check. |
| `applicantName` | string | Yes | `applyForJob` | `profile.fullname || 'Applicant'` at apply time — a denormalised snapshot used in admin tables, interviews and reports. |
| `jobTitle` | string | Yes | `applyForJob` | `job.title || 'Untitled vacancy'` at apply time — denormalised snapshot. |
| `qualificationAtApply` | number | Yes | `applyForJob` | `Number(profile.qualification)` at apply time. Must equal the current `applicants/{uid}.qualification` when created (rules `matchesProfile`). Used by automatic shortlisting. |
| `experienceAtApply` | number | Yes | `applyForJob` | `Number(profile.experience)` at apply time. Must equal the current `applicants/{uid}.experience` when created (rules `matchesProfile`). Used by automatic shortlisting. |
| `status` | string | Yes | `applyForJob` sets `'Pending'`; later `updateDoc`/batches | One of `Pending`, `Shortlisted`, `Invited for Interview`, `Employed`, `Not Selected`. Rules require `'Pending'` on create; updates are admin-only with no transition constraints. |
| `dateApplied` | timestamp | Yes | `applyForJob` (`serverTimestamp()`) | Sorted newest-first client-side; formatted in cards/tables. |

- **ID convention:** `applicationId = `${uid}_${jobId}``. Because the ID embeds both keys, one application per applicant per job is enforced by the document path (a second create overwrites or fails the rule check because `existing` is checked client-side first). The rules also require `appId == request.auth.uid + '_' + request.resource.data.jobId` on create.
- **Create rule (`applyForJob`):** signed-in user; `applicantId == request.auth.uid`; ID equals `uid + '_' + jobId`; `status == 'Pending'`; job exists, is `Open` and `request.time < job.deadline`; `qualificationAtApply`/`experienceAtApply` equal the applicant's current profile values; and a CV document `cvs/{appId}` exists **after** the batch (`existsAfter`).
- **Updates:** only administrators (`allow update: if isAdmin()`), applied in three ways:
  - `updateApplicationStatus(applicationId, currentStatus, newStatus)` → `{ status: newStatus }`.
  - `runShortlisting(job, applications)` → batched `{ status: 'Shortlisted' | 'Not Selected' }` updates for that job's `Pending` applications.
  - `scheduleInterview(application, data)` → batched `{ status: 'Invited for Interview' }` update alongside the interview `set`.
- **Deletes:** none in the application; no rule allows delete.
- **Denormalisation caveat:** `applicantName`, `jobTitle`, `qualificationAtApply` and `experienceAtApply` do not follow later edits to the applicant profile or job. Renaming a job or a profile will not update existing application rows, interviews or reports (reports read `jobTitle` from applications for candidate tables and job titles from `jobs` for the per-job table).

### 4.5 `cvs/{appId}`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `applicantId` | string | Yes | Must equal the signed-in UID on create (rules). Also used for direct lookups by ID only. |
| `fileName` | string | Yes | Original file name, trimmed and truncated to 120 characters; fallback `'cv.pdf'`. Sanitised again on download. |
| `file` | bytes | Yes | PDF bytes produced by `Bytes.fromUint8Array(bytes)` from the uploaded `File`. Maximum 700 × 1024 = 716,800 bytes, enforced by both client validation and rules (`request.resource.data.file.size() <= 700 * 1024`). |

- **ID convention:** the same `uid_jobId` as the matching application document. `downloadCv(applicationId)` reads `cvs/{applicationId}` and streams it to a temporary `<a download>` link as `application/pdf`.
- **Creation:** only via the atomic batch in `applyForJob` together with the application. Both documents share the ID.
- **Rules:** `read` admin only; `create` signed-in user with `applicantId == uid`, `appId.matches(uid + '_.*')`, and the size limit; **no update, no delete**. A CV is therefore immutable and retained permanently in the current product.
- **Validation beyond rules (client):** the extension must be `.pdf`, the MIME type must be `application/pdf`, `application/x-pdf`, empty or `application/octet-stream`, the file must not be empty, the size limit must hold, and the first five bytes must be the `%PDF-` signature. The last check runs in `readCvBytes` immediately before saving.
- **Storage footprint:** Firestore's document limit is 1 MiB; 700 KB of bytes leaves room for the metadata fields. CVs are not stored in Cloud Storage (Spark plan without Storage).

### 4.6 `interviews/{appId}`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `applicantId` | string | Yes | Copied from the application. Required by the read rule and applicant queries. |
| `date` | timestamp | Yes | Local midnight of the interview day: `inputValueToDate('YYYY-MM-DD')` → `Timestamp.fromDate`. Validated to be today or later. |
| `time` | string | Yes | `'HH:MM'` 24-hour string matching `/^([01]\d|2[0-3]):[0-5]\d$/`. Displayed with `formatTime` (12-hour, e.g. `2:05 PM`). |
| `venue` | string | Yes | 3–200 characters, trimmed. |

- **ID convention:** the same `uid_jobId` as the application. `scheduleInterview` uses `batch.set(doc(db, 'interviews', application.id), interview)` followed by `batch.update(doc(db, 'applications', application.id), { status: 'Invited for Interview' })`.
- **Semantics:** `set` overwrites on reschedule, so there is exactly one interview per application. Scheduling is allowed only from `Shortlisted` (first schedule) or `Invited for Interview` (reschedule). Rescheduling keeps the status at `Invited for Interview`.
- **Rules:** `read` admin or the applicant who owns the document (`signedIn() && resource.data.applicantId == request.auth.uid`); `write` admin only. No delete rule.
- **Lifecycle caveat:** an interview document is **not** removed when the application later moves to `Employed` or `Not Selected`. The document remains in Firestore; the UI hides it because My Applications only shows the interview box for `Invited for Interview`, the admin Interviews "Scheduled" panel filters by `Invited for Interview`, and the report's interview schedule includes only applications currently in `Invited for Interview`.
- **Note on read rules:** because ownership uses `resource.data.applicantId`, an applicant query must include `where('applicantId', '==', uid)`; `getApplicantInterviews` does exactly that.

## 5. Document Identifiers

| Pattern | Example (placeholder) | Where used |
| --- | --- | --- |
| Auth UID | `<uid>` | `admins/{uid}`, `applicants/{uid}` |
| Auto-ID | `<jobId>` | `jobs/{jobId}` |
| Composite `uid_jobId` | `<uid>_<jobId>` | `applications/{appId}`, `cvs/{appId}`, `interviews/{appId}` |

Why composite IDs:

1. **Uniqueness:** enforces "one application per applicant per job" at the document path level.
2. **Security:** rules can compare `appId` to `request.auth.uid + '_' + jobId` and `request.auth.uid + '_.*'` without extra reads.
3. **Atomic pairing:** application and CV share one ID and are written in one batch (`existsAfter` verifies the CV in the same commit); interview and application share one ID so the `set` can target the exact application.
4. **Direct lookups:** `downloadCv(applicationId)` needs no secondary query.

Caveat: UIDs and job IDs contain `_`-free alphanumeric characters in Firestore/Firebase Auth, but if an ID ever contained `_` the `uid + '_' + jobId` split is ambiguous. The code never splits IDs, so this is only a consideration for analytics or exports. The CV rule `appId.matches(request.auth.uid + '_.*')` treats the UID literally except for regex special characters; Firebase UIDs are alphanumeric so this is safe in practice.

## 6. Type and Timestamp Conventions

| Concept | Storage | Producer | Read as |
| --- | --- | --- | --- |
| Account creation time | `timestamp` (`serverTimestamp()`) | `applicants.createdAt` | Never displayed |
| Job posting time | `timestamp` | `jobs.postedDate` — `serverTimestamp()` in `createJob`; explicit `Timestamp.fromDate(...)` in seed script | `toDate()`; sorted desc; formatted `formatDate` |
| Application deadline | `timestamp` | `jobs.deadline` — local date at `23:59:59.999` on create/update; seed script uses `23:59:59` | `toDate()`; compared to `Date.now()` and `request.time` |
| Application time | `timestamp` (`serverTimestamp()`) | `applications.dateApplied` | `toDate()`; sorted desc; formatted `formatDate` |
| Interview date | `timestamp` | `interviews.date` — local midnight of the chosen day | `toDate()`; combined with `time` via `dateTimeSortValue`; formatted `formatDate` |
| Interview time | `string` (`HH:MM`) | `interviews.time` | Parsed and formatted by `formatTime` |
| CV content | `bytes` | `cvs.file` (`Bytes.fromUint8Array`) | `cv.file.toUint8Array()` → `Blob` |
| Qualification / experience | `number` | Applicants and jobs | `Number()`, compared with `>=` |

Important consequences:

- Deadlines and interview dates are constructed from **local browser time** (`new Date(year, month - 1, day, …)`), then stored as absolute UTC instants. A deadline set in Nigeria (UTC+1) is the same instant for all viewers; queries and displays convert back to the viewer's local timezone with `toDate()` and `Intl.DateTimeFormat('en-GB')`. A deadline entered as `2027-01-15` is stored as `2027-01-15T23:59:59.999+01:00` if the admin's browser is in UTC+1.
- `serverTimestamp()` fields are `null` in the local write until the server acknowledges them; pages avoid depending on them immediately after creation by navigating away and refetching (e.g. after applying, the confirmation panel shows `Applied` and a status badge without reading `dateApplied`).
- Firestore `Timestamp` values round-trip through `toDate()` in `src/utils/validators.js`, which also accepts `Date` objects and `YYYY-MM-DD` strings.

## 7. Read and Write Operations

### 7.1 Operations by Collection

| Collection | Operation | Code path | Firestore call | Role needed |
| --- | --- | --- | --- | --- |
| `admins` | Get own doc (admin login check) | `loginAdmin` | `getDoc(doc(db, 'admins', uid))` | Signed-in (own doc) |
| `admins` | Get own doc (role detection) | `AuthContext.fetchUserProfile` | `getDoc(doc(db, 'admins', uid))` in parallel with applicants | Signed-in (own doc) |
| `applicants` | Get own doc | `AuthContext.fetchUserProfile` | `getDoc(doc(db, 'applicants', uid))` | Owner or admin (rule) |
| `applicants` | Set own doc on signup | `registerApplicant` | `setDoc(...)` | Owner (just signed up) |
| `applicants` | Count all | `getDashboardStats` | `getDocs(applicantsRef)` | Admin |
| `jobs` | List all | `getAllJobs`, `getDashboardStats`, `getRecruitmentReport`, `Applications` page load | `getDocs(jobsRef)` | Any (public read) |
| `jobs` | List Open | `getOpenJobs` | `getDocs(query(jobsRef, where('status', '==', 'Open')))` then client filter | Any |
| `jobs` | Get one | `getJobById` (JobDetails, PostJob edit) | `getDoc(doc(db, 'jobs', id))` | Any |
| `jobs` | Create | `createJob`, seed script | `addDoc(jobsRef, {...})` | Admin |
| `jobs` | Update | `updateJob`, `closeJob`, seed script | `updateDoc(doc(db, 'jobs', id), {...})` | Admin |
| `applications` | Own list | `getApplicantApplications` (also `getApplicantApplicationForJob`) | `getDocs(query(applicationsRef, where('applicantId', '==', uid)))` | Owner (rule requires query filter) |
| `applications` | All list | `getAllApplications`, `getDashboardStats`, `getRecruitmentReport`, `Interviews` page load | `getDocs(applicationsRef)` | Admin |
| `applications` | Create + CV | `applyForJob` | `writeBatch` → `batch.set(applications/appId)`, `batch.set(cvs/appId)`, `batch.commit()` | Applicant (rules) |
| `applications` | Status update | `updateApplicationStatus` | `updateDoc(doc(db, 'applications', id), { status })` | Admin |
| `applications` | Bulk status updates | `runShortlisting` | `writeBatch` → `batch.update(...)` in chunks of ≤ 500 writes, `batch.commit()` per chunk | Admin |
| `applications` | Status update in batch | `scheduleInterview` | `writeBatch` → `batch.set(interviews/appId)`, `batch.update(applications/appId, { status: 'Invited for Interview' })`, `batch.commit()` | Admin |
| `cvs` | Create + download bytes | `applyForJob` (create), `downloadCv` (read) | `batch.set(cvs/appId)`, `getDoc(doc(db, 'cvs', applicationId))` | Applicant create; Admin read |
| `interviews` | Own list | `getApplicantInterviews` → `MyApplications` | `getDocs(query(interviewsRef, where('applicantId', '==', uid)))` | Owner (rule requires query filter) |
| `interviews` | All list | `getAllInterviews` (Interviews page), `getRecruitmentReport` | `getDocs(interviewsRef)` | Admin |
| `interviews` | Create/reschedule | `scheduleInterview` | `writeBatch` → `batch.set(interviews/appId, ...)` + application status update | Admin |

### 7.2 Seed Script Writes

`scripts/seedJobs.mjs`:

1. Signs in with `signInWithEmailAndPassword` using `SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD`.
2. Verifies `admins/{uid}` exists (`getDoc`); aborts otherwise.
3. Reads all `jobs` (`getDocs`) to build a lower-cased title set.
4. For each of seven `SAMPLE_JOBS` not already present by title, calls `addDoc(collection(db, 'jobs'), {...})` with `qualificationRequired`, `minExperience`, `status`, `deadline: Timestamp.fromDate(dateFromToday(deadlineDays, 23, 59, 59))`, and `postedDate: Timestamp.fromDate(dateFromToday(-postedDaysAgo, 9, 0, 0))`.
5. Signs out in `finally`.

Seed jobs use client dates instead of `serverTimestamp()` for `postedDate` so demonstration data has staggered, realistic posting dates; application-created jobs use `serverTimestamp()`. Titles are compared case-insensitively and trimmed, making the script idempotent by title. The script never creates admin or applicant documents.

### 7.3 No Deletes

No application code path deletes any Firestore document, and `firestore.rules` contains no `allow delete` rule for any collection. Cleanup of test data, orphaned CVs or interviews, and closed/old jobs must be done in the Firebase Console (or with the Admin SDK) after adjusting rules if necessary. Deleting an Auth user does not cascade-delete their `applicants/{uid}` profile, applications, CVs or interviews.

## 8. Security Rules Summary

Full explanation is in [AUTHENTICATION_AND_SECURITY.md](./AUTHENTICATION_AND_SECURITY.md). Summary of `firestore.rules`:

| Collection | Read | Create | Update | Delete |
| --- | --- | --- | --- | --- |
| `admins/{uid}` | Owner only | Denied | Denied | Denied |
| `applicants/{uid}` | Owner or admin | Owner | Owner | Denied |
| `jobs/{jobId}` | Public | Admin | Admin | Denied |
| `applications/{appId}` | Admin or owning applicant (`resource.data.applicantId == uid`) | Signed-in applicant meeting ID, `Pending`, job-open, profile-match and CV-exists checks | Admin | Denied |
| `cvs/{appId}` | Admin | Signed-in applicant, `applicantId == uid`, ID matches `uid_.*`, `file.size() <= 716800` | Denied | Denied |
| `interviews/{appId}` | Admin or owning applicant (`resource.data.applicantId == uid`) | Admin | Admin | Denied |

Helper functions: `signedIn()`, `isOwner(uid)`, `isAdmin()` (`exists(/admins/$(request.auth.uid))`), `jobOpen(jobId)` (`get(jobs/jobId)` → `status == 'Open' && request.time < deadline`), `matchesProfile(data)` (`get(applicants/$(uid))` equality on both qualification and experience).

### 8.1 Rule-Driven Application Design

- **Queries must be provably safe.** Because rules for applicants/interviews inspect `resource.data.applicantId`, applicant-side reads use `where('applicantId', '==', uid)` (never a collection-wide read followed by client filtering). Admin reads are unconstrained because `isAdmin()` is evaluated against the request, not each document.
- **`fetchUserProfile` reads both role documents in parallel.** For an applicant, reading `admins/{uid}` is permitted by `isOwner(uid)` and returns non-existent; for an admin, reading `applicants/{uid}` is permitted by `isAdmin()` and returns non-existent. An account with both documents is treated as an admin (`adminSnap.exists()` is checked first).
- **Rule reads cost document reads.** Every application create performs rules `get()` on the job and applicant, plus `existsAfter()` on the CV, plus `exists()` for `isAdmin()` where used. Each job/application read by a signed-in admin also incurs the `admins` existence check. This is normal for Firestore rules but worth knowing when estimating Spark-plan read usage.
- **Rules do not enforce business transitions on update.** `allow update: if isAdmin()` means a malicious admin client could set any application status (including skipping states or setting `Invited for Interview` without an interview). The UI and service guards (`STATUS_TRANSITIONS`, `getManualStatusOptions`, `scheduleInterview` checks) enforce the lifecycle; strengthening rules to validate `request.resource.data.status` transitions is a recommended hardening step.

## 9. Query Patterns and Indexes

### 9.1 Queries

| Query | Collection | Type | Ordering / filtering |
| --- | --- | --- | --- |
| `getDocs(collection(db, 'jobs'))` | `jobs` | Full collection | None; sorted in memory by `postedDate` desc (`sortByPostedDateDesc`) |
| `getDocs(query(jobsRef, where('status', '==', 'Open')))` | `jobs` | Equality filter | Client-side filter `isJobOpen` (deadline), then sort by `postedDate` desc |
| `getDoc(doc(db, 'jobs', id))` | `jobs` | Document read | — |
| `getDocs(applicationsRef)` | `applications` | Full collection | Admin only; sorted in memory by `dateApplied` desc |
| `getDocs(query(applicationsRef, where('applicantId', '==', uid)))` | `applications` | Equality filter | Sorted in memory by `dateApplied` desc |
| `getDocs(applicationsRef)` via `Interviews`, `Reports`, `Dashboard` | `applications` | Full collection | Aggregated or joined in memory |
| `getDocs(interviewsRef)` | `interviews` | Full collection | Converted to `{ [id]: interview }` map; admin views join with applications in memory |
| `getDocs(query(interviewsRef, where('applicantId', '==', uid)))` | `interviews` | Equality filter | Converted to a map keyed by interview ID |
| `getDoc(doc(db, 'admins', uid))` | `admins` | Document read | — |
| `getDoc(doc(db, 'applicants', uid))` | `applicants` | Document read | — |
| `getDocs(applicantsRef)` | `applicants` | Full collection | Used only for `snapshot.size` in dashboard stats |

There are **no** `orderBy`, `limit`, `startAfter`, `where` range filters, composite filters, aggregations (`count()`, `sum()`, `average()`), or collection-group queries. Filtering by job, status, search text and department is done in memory after reading full collections. Consequently:

- **Indexes:** no composite indexes are required or configured (`firestore.indexes.json` does not exist). Firestore's automatic single-field indexes cover the two equality filters (`jobs.status`, `applications.applicantId`, `interviews.applicantId`). No index deployment is part of the deploy process.
- **Scaling:** every admin page that lists data reads the entire relevant collection(s). This is acceptable for the cooperative's expected volumes on the Spark plan but will need `orderBy`/`limit`/pagination and composite indexes (for example `applications` by `jobId` + `status` + `dateApplied`) as data grows. See [TECHNICAL_AUDIT.md](./TECHNICAL_AUDIT.md).

### 9.2 Rules Document Lookups (Not Indexed Queries)

- `isAdmin()` → `exists(/databases/$(database)/documents/admins/$(request.auth.uid))`.
- `jobOpen(jobId)` → `get(/databases/$(database)/documents/jobs/$(jobId)).data`.
- `matchesProfile(data)` → `get(/databases/$(database)/documents/applicants/$(request.auth.uid)).data`.
- Application create → `existsAfter(/databases/$(database)/documents/cvs/$(appId))`.

Multiple `get()`/`exists()` calls in a single rule evaluation are billed as document reads when evaluated. Firestore allows up to 10 document access calls per single-document request and 20 per multi-document request/transaction; the current rules stay well within these limits.

## 10. Atomicity and Consistency

| Operation | Documents touched | Mechanism | Consistency property |
| --- | --- | --- | --- |
| Apply for a job | `applications/{uid_jobId}` + `cvs/{uid_jobId}` | One `writeBatch` (2 writes) | Atomic: either both exist or neither. Rule `existsAfter(cvs/{appId})` only passes when both are in the batch. |
| Schedule / reschedule interview | `interviews/{uid_jobId}` + `applications/{uid_jobId}` status | One `writeBatch` (2 writes: `set` + `update`) | Atomic: status and interview never get out of step. |
| Automatic shortlisting | Up to N `applications` status updates | Sequential `writeBatch` chunks of at most 500 writes each | Each chunk is atomic; a failure after some chunks leaves earlier chunks applied and throws an error to the admin (no rollback of committed chunks). |
| Manual status change | One `applications` document | `updateDoc` | Single-document atomic. |
| Job create/update/close | One `jobs` document | `addDoc` / `updateDoc` | Single-document atomic. |
| Registration | Auth account + `applicants/{uid}` | Two separate calls (`createUserWithEmailAndPassword`, then `setDoc`) | Not atomic across Auth/Firestore; compensated manually by `deleteUser` (or `signOut`) if the profile save fails. |

Firestore write batches allow at most 500 operations; `splitIntoGroups(updates, 500)` implements the chunking for shortlisting. Transactions are not used anywhere. All reads are one-shot `getDocs`/`getDoc`; there are no `onSnapshot` listeners, so pages do not update live when another admin makes changes (a Refresh or re-navigation is required). Cross-collection joins (for example mapping interviews to applications by ID) are performed in memory.

## 11. Sample Documents

Illustrative values only; IDs and personal data are placeholders.

```jsonc
// admins/<uid>  (created manually in the Firebase Console)
{ "fullname": "Recruitment Administrator" }

// applicants/<uid>
{
  "fullname": "Example Applicant",
  "email": "applicant@example.com",
  "phone": "+2348012345678",
  "qualification": 3,
  "experience": 2,
  "createdAt": "<server timestamp>"
}

// jobs/<jobId>
{
  "title": "Accountant",
  "department": "Finance & Accounts",
  "description": "The Accountant will keep accurate financial records for the cooperative society...",
  "qualificationRequired": 3,
  "minExperience": 3,
  "deadline": "<Timestamp: 2027-01-15T23:59:59.999+01:00>",
  "status": "Open",
  "postedDate": "<server timestamp>"
}

// applications/<uid>_<jobId>
{
  "applicantId": "<uid>",
  "jobId": "<jobId>",
  "applicantName": "Example Applicant",
  "jobTitle": "Accountant",
  "qualificationAtApply": 3,
  "experienceAtApply": 2,
  "status": "Shortlisted",
  "dateApplied": "<server timestamp>"
}

// cvs/<uid>_<jobId>
{
  "applicantId": "<uid>",
  "fileName": "example-applicant-cv.pdf",
  "file": "<Bytes, application/pdf, <= 716800 bytes>"
}

// interviews/<uid>_<jobId>
{
  "applicantId": "<uid>",
  "date": "<Timestamp: 2027-01-20T00:00:00+01:00>",
  "time": "10:30",
  "venue": "NIMCOS Secretariat, Conference Room"
}
```

Field values for `status`, `qualification` and job status must come from the constants in `src/utils/constants.js`:

| Constant | Values |
| --- | --- |
| `QUALIFICATION_LEVELS` / `QUALIFICATION_LABELS` | `1` `SSCE`, `2` `OND/NCE`, `3` `HND/B.Sc`, `4` `Postgraduate` |
| `JOB_STATUS` | `Open`, `Closed` |
| `APPLICATION_STATUS` / `APPLICATION_STATUSES` | `Pending`, `Shortlisted`, `Invited for Interview`, `Employed`, `Not Selected` |
| `STATUS_TRANSITIONS` | Pending → Shortlisted, Not Selected; Shortlisted → Invited for Interview; Invited for Interview → Employed, Not Selected; Employed and Not Selected are terminal |

## 12. Data Lifecycle, Retention and Cleanup

- **Applicant data:** created at registration and never editable or deletable through the app. Deletion requires the Firebase Console (Auth user and `applicants/{uid}`) plus manual cleanup of `applications`, `cvs` and `interviews` documents keyed by the UID.
- **Job data:** created, edited and closed but never deleted in the app. Closed jobs remain visible to admins; applicants can still open `/jobs/:id` for a closed job and see its details (public read), but cannot apply. Retention of jobs does not affect existing applications.
- **Applications and CVs:** permanent in the current design. There is no data-retention policy, archival, export, or backup configured in the project.
- **Interviews:** one per application (overwritten on reschedule). They are not deleted when an application reaches a terminal or later status, so stale interview records can remain in the collection while being hidden from every UI view except raw collection reads. Admin code that reads `getAllInterviews()` sees all documents; the Interviews page only renders those joined to `Invited for Interview` applications.
- **Dashboard counts:** `shortlisted` counts only status `Shortlisted` (not later stages); `openJobs` applies `isJobOpen` (deadline-aware); `employed` counts status `Employed`. Reports define "shortlisted candidates" as `Shortlisted` + `Invited for Interview` + `Employed`, and interview schedule entries as interviews whose application is currently `Invited for Interview`.
- **Seed data:** the `Records Officer` sample job is seeded as `Closed` with a deadline seven days in the past; the other six are `Open` with deadlines 10–28 days from the seeding date. Re-running the seed later does not refresh dates on existing jobs.

## 13. Extending the Schema

When adding a collection, field or query:

1. Update the relevant functions in `src/services/`, not components directly.
2. Add or extend client validators (`src/utils/validators.js`) and constants (`src/utils/constants.js`) so values stay in sync.
3. Update `firestore.rules` with the tightest read/write conditions, remembering that `get()`/`exists()` calls and ownership checks on `resource.data` shape the required query filters. Deploy rules with `npx firebase-tools deploy --only firestore --project nimcos-recruitment` and re-test against the deployed database `default`.
4. Decide whether new data needs a composite index; if so, add `firestore.indexes.json` and deploy indexes explicitly (none exist today).
5. Keep document sizes below 1 MiB (critical for any new binary data; prefer Cloud Storage if the project upgrades to Blaze, or keep the byte cap well under 1 MiB as done for CVs).
6. Review the documentation set (`DATABASE_DOCUMENTATION.md`, `API_DOCUMENTATION.md`, `DATA_FLOW_AND_WORKFLOWS.md`, `AUTHENTICATION_AND_SECURITY.md`) and update any sample data or seed script impacted by new required fields.
7. Be careful with document-ID conventions: any change to `applications`/`cvs`/`interviews` IDs requires matching updates in rules (`appId == uid + '_' + jobId`, `matches(uid + '_.*')`) and in every service that derives the companion document ID.
