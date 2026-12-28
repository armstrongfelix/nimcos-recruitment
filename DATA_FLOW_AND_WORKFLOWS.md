# Data Flow and Workflows

This document describes how data moves through the NIMCOS Staff Recruitment System: from user interaction through React components, services and Firebase, and back into the UI. It documents every major workflow with sequence or flow diagrams, local-state update rules and failure paths. For function-level signatures see [API_DOCUMENTATION.md](./API_DOCUMENTATION.md); for stored fields see [DATABASE_DOCUMENTATION.md](./DATABASE_DOCUMENTATION.md).

## 1. Data Flow Model

```mermaid
flowchart TD
    U["User interaction"] --> C["Page component"]
    C -->|"local UI state: forms, filters, modals"| C
    C -->|"auth actions"| CTX["AuthContext (useAuth)"]
    C -->|"data actions"| SVC["Service module"]
    CTX --> AS["authService"]
    CTX -->|"getDoc admins + applicants"| FS[("Cloud Firestore 'default'")]
    CTX --> AUTH["Firebase Authentication"]
    AS --> AUTH
    AS --> FS
    SVC -->|"getDoc / getDocs / query"| FS
    SVC -->|"addDoc / updateDoc / setDoc"| FS
    SVC -->|"writeBatch commit"| FS
    FS -->|"plain objects with id"| SVC
    SVC -->|"resolved data or thrown Error(message)"| C
    CTX -->|"user, profile, isAdmin, loading"| C
    C -->|"setState -> re-render"| C
    C -->|"flash / destination"| R["React Router navigate"]
```

Characteristics of the flow:

- **One-shot request/response.** Every read is a `getDoc` or `getDocs` triggered on page mount, an explicit Refresh/Try Again click, or after a navigation handoff. There are no `onSnapshot` listeners, so pages never update live when data changes elsewhere.
- **No client store or cache.** Each page holds what it fetched in local `useState`. Services are stateless. Only `AuthContext` is global.
- **Services own Firestore.** Components never import `firebase/firestore`; they call service functions and receive plain arrays/objects with `id` attached.
- **Errors are values in pages.** Services throw `Error` with user-safe messages; pages catch in `try/catch`, store the message in state, and render an alert with a retry path.
- **Reads are eager.** Admin list pages read full collections, then filter, join and sort in memory (see section 15 for cost and freshness implications).
- **Writes update local state on success.** After a successful mutation the initiating page patches its React state to reflect the write instead of re-reading from Firestore. The next mount/refresh reloads the authoritative data.
- **Navigation carries small amounts of state.** Success banners travel as `location.state.flash`; return paths travel as `location.state.from`; interview handoff travels as `?application=<id>`.

### 1.1 Active Data Reads per Screen

| Screen | Service calls on mount | Firestore reads |
| --- | --- | --- |
| App bootstrap (any route) | `AuthContext` via `onAuthStateChanged` + `loadProfile` when a user is restored | `getDoc admins/{uid}` and `getDoc applicants/{uid}` in parallel (if signed in) |
| Home `/` | `getOpenJobs()` | `jobs` where `status == 'Open'` |
| Vacancies `/jobs` | `getOpenJobs()` | `jobs` where `status == 'Open'` |
| Job Details `/jobs/:id` | `getJobById(id)`; if signed-in non-admin and auth not loading: `getApplicantApplicationForJob(uid, id)` | `jobs/{id}`; then applicant's applications (query `applicantId == uid`) |
| My Applications `/my-applications` | `Promise.all([getApplicantApplications(uid), getApplicantInterviews(uid).catch(...)])` | applicant's `applications` + applicant's `interviews` (queries by `applicantId`) |
| Register / Login | None on mount (only on submit) | — |
| Admin Login `/admin/login` | None on mount (only on submit) | — |
| Dashboard `/admin` | `getDashboardStats()` | full `applicants`, full `jobs`, full `applications` collection reads in parallel |
| Manage Jobs `/admin/jobs` | `getAllJobs()` | full `jobs` collection |
| Post Job (create) `/admin/jobs/new` | None on mount | — |
| Post Job (edit) `/admin/jobs/:id/edit` | `getJobById(id)` | `jobs/{id}` |
| Applications `/admin/applications` | `Promise.all([getAllJobs(), getAllApplications()])` | full `jobs` + full `applications` |
| Interviews `/admin/interviews` | `Promise.all([getAllApplications(), getAllInterviews()])` | full `applications` + full `interviews` |
| Reports `/admin/reports` | `getRecruitmentReport()` | full `jobs`, full `applications`, full `interviews` in parallel |

## 2. Application Startup and Session Restore

```mermaid
sequenceDiagram
    participant B as Browser
    participant M as main.jsx
    participant AP as AuthProvider
    participant FA as Firebase Auth
    participant FS as Firestore
    participant AR as App / Router
    participant G as ProtectedRoute / AdminRoute

    B->>M: Load index.html and bundle
    M->>AP: Mount AuthProvider with loading = true
    AP->>FA: onAuthStateChanged listener
    Note over AP: loading=true until first auth callback and profile read finish
    AR->>G: Render matched route
    G-->>B: Loader "Checking your session..." or "Checking admin access..."
    FA-->>AP: onAuthStateChanged(user or null)
    alt No restored user
        AP->>AP: user=null, profile=null, isAdmin=false, loading=false
        G-->>B: Public page, or Navigate to /login or /admin/login with state.from
    else Restored user
        AP->>AP: setUser(user), loading=true
        AP->>FS: Promise.all getDoc admins/uid and getDoc applicants/uid
        FS-->>AP: adminSnap, applicantSnap
        AP->>AP: admin wins if exists, else applicant, else profile=null
        AP->>AP: apply profile/isAdmin if requestId is still current, loading=false
        G-->>B: Applicant page, admin page, or redirect based on isAdmin
    end
```

Key points:

- `ProtectedRoute` and `AdminRoute` render a `Loader` while `loading` is `true`; this covers the brief window between first render and the `onAuthStateChanged` callback plus profile reads.
- If the profile fetch throws (network/rules), `AuthContext` logs the error and resolves with `profile=null`, `isAdmin=false`, `loading=false`; the user remains signed in at the Auth level. `AdminRoute` then redirects to `/admin/login`.
- Public routes do not wait for auth: `Home`, `Vacancies` and `JobDetails` render immediately; the navbar actions update when the session restore completes.

## 3. Registration Flow

```mermaid
sequenceDiagram
    actor A as Visitor
    participant R as Register page
    participant V as validators.js
    participant CTX as AuthContext
    participant AS as authService
    participant FA as Firebase Auth
    participant FS as Firestore
    participant RT as Router

    A->>R: Fill form and submit
    R->>V: Validate all fields (on blur, on submit, live confirm password)
    V-->>R: Error strings or empty
    alt Validation fails
        R-->>A: Inline field errors, no request sent
    else Valid
        R->>R: setSubmitting(true), button label "Creating account..."
        R->>CTX: register(formData)
        CTX->>AS: registerApplicant(formData)
        AS->>FA: createUserWithEmailAndPassword(auth, lowercased email, password)
        alt Auth creation fails
            FA-->>AS: Firebase error
            AS-->>R: Error(getAuthErrorMessage(error))
            R-->>A: Alert with friendly message, form preserved
        else Auth user created and signed in
            FA-->>AS: UserCredential (uid)
            AS->>FS: setDoc applicants/uid with profile fields and createdAt serverTimestamp
            alt Profile write fails
                FS-->>AS: Error
                AS->>FA: deleteUser(user) or signOut fallback
                AS-->>R: Error(profile not saved)
                R-->>A: Alert; email is free to reuse after compensation
            else Profile saved
                FS-->>AS: OK
                AS-->>CTX: User
                CTX->>FS: loadProfile: getDoc admins/uid and getDoc applicants/uid
                FS-->>CTX: applicants/uid exists
                CTX-->>R: { role: applicant, isAdmin: false, profile }
                R->>RT: navigate(from unless /admin*, or /jobs) with flash and replace
            end
        end
    end
```

Related side effects: `onAuthStateChanged` also fires for the new account and triggers another `loadProfile`; `requestRef` ensures only the latest profile request applies. The registration page always displays the user as signed in once navigation completes; `Navbar` shows the applicant's display name (from `profile.fullname`).

## 4. Sign-In Flows

### 4.1 Applicant Sign-In on `/login`

```mermaid
sequenceDiagram
    actor A as User
    participant L as Login page
    participant CTX as AuthContext
    participant AS as authService
    participant FA as Firebase Auth
    participant FS as Firestore
    participant RT as Router

    A->>L: Enter email and password, submit
    L->>L: validateEmail and validatePassword
    L->>CTX: login(email, password)
    CTX->>AS: loginUser(email, password)
    AS->>FA: signInWithEmailAndPassword
    FA-->>AS: User or error
    AS-->>CTX: User or Error(mapped message)
    CTX->>FS: loadProfile(user): getDoc admins/uid and getDoc applicants/uid in parallel
    FS-->>CTX: adminSnap, applicantSnap
    CTX-->>L: { role, isAdmin, profile } or null on profile failure
    alt result.isAdmin is true
        L->>RT: navigate("/admin", replace) with flash "Admin login successful."
    else Applicant or unclassified
        L->>RT: navigate(location.state?.from?.pathname || "/jobs", replace) with flash "Logged in successfully."
    end
```

- `onAuthStateChanged` fires on sign-in as well; both the direct `loadProfile` call and the auth listener increment `requestRef`, and only the newest request writes state. Both read the same documents, so the result is consistent.
- If `getDoc(admins/uid)` fails for an applicant (for example rules not deployed), `loadProfile` returns `null`; the page still navigates, but `isAdmin` stays `false`/`profile` stays `null` and the user is treated as unclassified until a successful profile read.

### 4.2 Admin Sign-In on `/admin/login`

```mermaid
sequenceDiagram
    actor A as Admin
    participant AL as AdminLogin page
    participant CTX as AuthContext
    participant AS as authService
    participant FA as Firebase Auth
    participant FS as Firestore
    participant RT as Router

    A->>AL: Enter admin email and password, submit
    AL->>AL: validateEmail and validatePassword
    AL->>CTX: loginAdmin(email, password)
    CTX->>AS: loginAdmin(email, password)
    AS->>FA: signInWithEmailAndPassword
    FA-->>AS: User or error (mapped message)
    AS->>FS: getDoc doc admins/uid
    alt admins/uid exists
        FS-->>AS: exists
        AS-->>CTX: User
        CTX->>FS: loadProfile(user): admins/uid exists so role admin
        CTX-->>AL: { role: admin, isAdmin: true, profile: adminDoc }
        AL->>RT: navigate(state.from if /admin* and not /admin/login, else /admin, replace) with flash "Admin login successful."
    else admins/uid missing
        FS-->>AS: not exists
        AS->>FA: signOut(auth)
        AS-->>CTX: Error("Access denied. This account is not an administrator.")
        CTX-->>AL: rejects
        AL-->>A: Error alert, user remains signed out
    else Firestore read fails
        FS-->>AS: Error
        AS->>FA: signOut(auth)
        AS-->>CTX: Error(getAuthErrorMessage)
        AL-->>A: Error alert
    end
```

### 4.3 Logout

1. The user clicks Logout in the navbar or admin top bar.
2. The handler `await logout()` → `logoutUser()` → `signOut(auth)`.
3. `AuthContext.logout` then increments `requestRef` and resets `user`, `profile`, `isAdmin` and `loading`.
4. `onAuthStateChanged` also fires with `null` and runs `loadProfile(null)` (idempotent reset).
5. Navigation: public navbar → `/`, admin layout → `/admin/login` (`replace: true`). Errors from `signOut` are logged but navigation still happens.

## 5. Public Vacancy Discovery

```mermaid
flowchart LR
    HOME["Home /"] -->|"getOpenJobs() on mount"| FS[("Firestore jobs")]
    VAC["Vacancies /jobs"] -->|"getOpenJobs() on mount"| FS
    FS -->|"Open jobs, client filter isJobOpen, sort postedDate desc"| LIST["OpenJob list in state"]
    LIST --> H3["Home shows first 3 JobCards"]
    LIST --> GRID["Vacancies renders SearchBar + JobList"]
    GRID -->|"searchTerm + department change"| F1["Client filter: title includes searchTerm (case-insensitive) AND department exact or all"]
    F1 --> GRID2["Filtered JobList + summary X of Y"]
    GRID2 -->|"View Details link"| JD["JobDetails /jobs/:id"]
    JD -->|"getJobById(id)"| FS
```

- `getOpenJobs()` runs one equality query (`status == 'Open'`) and then applies `isJobOpen` in memory to drop jobs whose `deadline` has passed, followed by a `postedDate` descending sort. Home further slices to the first three jobs.
- `SearchBar` is controlled by `Vacancies`; department options are derived from the loaded jobs (`Array.from(new Set(...))`). Filtering never calls Firestore again.
- `JobDetails` loads the job regardless of status so closed/expired jobs still display details, with `acceptingApplications = isJobOpen(job)` controlling badges and the application panel.

### 5.1 Job Details Application Panel Decision Flow

```mermaid
flowchart TD
    LOAD["getJobById(id)"] --> JOB{"Job loaded?"}
    JOB -->|"loading"| LD["Loader"]
    JOB -->|"error"| ERR["Error alert: Try Again / Back to Vacancies"]
    JOB -->|"null"| NF["Vacancy not found empty state"]
    JOB -->|"found"| OPEN{"isJobOpen(job)?"}
    OPEN -->|"false"| CLOSED["Show closed or deadline-passed warning only"]
    OPEN -->|"true"| AUTH{"authLoading?"}
    AUTH -->|"true"| AL["Loader: Checking your account..."]
    AUTH -->|"false"| ROLE{"User state"}
    ROLE -->|"visitor"| LINKS["Login to Apply / Create Applicant Account links carrying state.from"]
    ROLE -->|"admin"| ADM["Info alert: only applicant accounts can apply"]
    ROLE -->|"applicant without profile"| NOP["Warning: log out and sign in again"]
    ROLE -->|"applicant with profile"| CHK{"Application check status"}
    CHK -->|"loading"| CL["Loader: Checking your application..."]
    CHK -->|"error"| CE["Error alert with Try Again (increments checkAttempt)"]
    CHK -->|"done and existing application"| APPLIED["Already applied alert with date (if known), StatusBadge and View My Applications"]
    CHK -->|"done and no application"| FORM["Muted hint + ApplyForm"]
```

The application check (`getApplicantApplicationForJob`) is a separate effect keyed on `applicantUid`, `id` and `checkAttempt`, with a `cancelled` flag preventing state updates after unmount or when the id changes. For non-applicants, `applicationCheck.jobId` never matches the current `id`, so `applicationLoading` is true but the check result is never rendered because the role branches above it take precedence.

## 6. Applying for a Job

### 6.1 Happy Path

```mermaid
sequenceDiagram
    actor A as Applicant
    participant AF as ApplyForm
    participant JD as JobDetails
    participant SVC as applicationService
    participant FS as Firestore
    participant RULES as Security Rules
    participant DB as Database "default"

    A->>AF: Select PDF CV (<= 700 KB) and submit
    AF->>AF: validateCvFile + read %PDF- signature and byte size
    alt Client validation fails
        AF-->>A: Inline or form alert, no write
    else Valid
        AF->>SVC: applyForJob({ uid, profile, job, file })
        SVC->>FS: getDocs query applications where applicantId == uid
        FS-->>SVC: existing applications
        SVC->>SVC: duplicate check for jobId
        SVC->>FS: writeBatch: set applications/uid_jobId + set cvs/uid_jobId
        FS->>RULES: Evaluate batch
        RULES->>DB: get jobs/jobId (Open, now < deadline)
        RULES->>DB: get applicants/uid (qualification and experience equal snapshots)
        RULES->>DB: existsAfter cvs/uid_jobId and validate applicantId, id pattern, file size
        DB-->>RULES: checks pass
        RULES-->>FS: commit accepted atomically
        FS-->>SVC: batch resolved
        SVC-->>AF: applicationId (uid_jobId)
        AF->>JD: onApplied()
        JD->>JD: set applicationCheck to done with local application {status: Pending, dateApplied: null}
        JD-->>A: Info alert "You have already applied" + Pending badge + View My Applications
    end
```

Notes:

- On success the form is replaced by the confirmation panel (`onApplied`), not by a navigation. The locally created application object has `dateApplied: null` until the page is reloaded, so the confirmation omits the "on <date>" part. `status` is `Pending`.
- `applyForJob` re-checks everything the form did: signed-in applicant, valid job, open state, CV rules (including `%PDF-` signature and actual byte size), complete numeric profile and duplicate application.

### 6.2 Failure Paths

| Failure point | Detection | User feedback |
| --- | --- | --- |
| CV missing / wrong type / empty / too large (client) | `validateCvFile` in form and service | Inline/file field or form alert (`Only PDF files are accepted…`, `Your CV must not be larger than 700 KB.`, …) |
| File cannot be read | `file.arrayBuffer()` rejects in `readCvBytes` | Form alert: `The selected CV file could not be read. Please choose the file again.` |
| Not a real PDF | `%PDF-` signature check | Form alert: `The selected file is not a valid PDF document.` |
| Duplicate lookup fails | `getApplicantApplicationForJob` throws | Form alert: `We could not confirm whether you have already applied. Check your connection and try again.` |
| Already applied | Duplicate found client-side | Form alert: `You have already applied for this vacancy.` |
| Job closed/expired between page load and submit | `applyForJob` `isJobOpen` check and rules `jobOpen()` | `This vacancy is no longer accepting applications.` or the permission-denied batch message |
| Profile outdated/tampered (snapshots differ) | Rules `matchesProfile` → commit rejected | Batch `permission-denied` message asking to refresh |
| Rules/network error on commit | `batch.commit()` rejects | Mapped message (`permission-denied` custom text, network message, or `Your application could not be submitted. Please try again.`) |
| User signed out mid-form | `applyForJob` input check or rules | `Sign in with an applicant account to apply.` / permission error |

Because the batch is atomic, a rejected commit leaves neither `applications/{uid_jobId}` nor `cvs/{uidJobId}` written.

## 7. Applicant Tracks Applications

```mermaid
sequenceDiagram
    actor A as Applicant
    participant M as MyApplications page
    participant SVC as applicationService
    participant FS as Firestore

    M->>M: Load when uid available (useEffect on loadApplications)
    M->>SVC: getApplicantApplications(uid)
    M->>SVC: getApplicantInterviews(uid) with catch returning {}
    par Parallel requests
        SVC->>FS: getDocs applications where applicantId == uid
        FS-->>SVC: applications (sorted dateApplied desc)
        SVC-->>M: applications
    and
        SVC->>FS: getDocs interviews where applicantId == uid
        FS-->>SVC: interviews map keyed by id
        SVC-->>M: interviews or {} on failure (logged)
    end
    M->>M: For each application find interviews[application.id]
    M-->>A: Cards with status badge, meta, interview box only when status == Invited for Interview and interview exists
```

- Interview lookup failure does not prevent applications from displaying (non-fatal `.catch`); applications failure shows an error alert and clears both lists.
- If `uid` is missing (should not happen inside `ProtectedRoute`), `loadApplications` returns early leaving `loading` as initial `true`; the guarded route makes this unreachable in practice.
- No pagination, filtering or sorting controls; cards are ordered newest application first as returned by the service.

## 8. Admin Job Management Workflows

### 8.1 Create a Job (`/admin/jobs/new`)

1. `PostJob` mounts in create mode with empty defaults (`status: 'Open'`); no Firestore read.
2. `JobForm` validates each field on blur/submit using the job validators; `deadline` must not be in the past.
3. Submit converts qualification/experience to numbers, the `YYYY-MM-DD` deadline via `inputValueToDeadline` (end of day) and calls `createJob(payload)`.
4. Service normalises via `buildJobPayload` (deadline → `Timestamp`, status fallback `Open`) and calls `addDoc` with `postedDate: serverTimestamp()`.
5. On success, `PostJob` navigates to `/admin/jobs` with flash "Job posted successfully."; the Manage Jobs page then loads all jobs from Firestore. On error, the form stays filled and displays the message in its form-level alert.

### 8.2 Edit a Job (`/admin/jobs/:id/edit`)

1. `PostJob` loads `getJobById(id)` → `Loader`, then error alert with "Back to Manage Jobs", or the form prefilled from the job (experience/qualification as strings, deadline via `dateToInputValue`, status normalised to `Open`/`Closed`).
2. `JobForm` runs in edit mode (`isEdit` passed to `validateDeadline`, allowing past deadlines).
3. Submit calls `updateJob(id, payload)` → `buildJobPayload` + `updateDoc` for title, department, description, qualificationRequired, minExperience, deadline and status. `postedDate` is preserved.
4. Success → `/admin/jobs` with flash "Job updated successfully."; errors stay in the form alert.

### 8.3 Close a Job (`/admin/jobs`)

```mermaid
sequenceDiagram
    actor AD as Admin
    participant MJ as ManageJobs
    participant MD as Modal
    participant JS as jobService
    participant FS as Firestore

    AD->>MJ: Click Close on an Open job
    MJ->>MD: Open confirmation "Close this job?"
    AD->>MD: Click "Yes, Close Job"
    MD->>MD: closing=true, both buttons disabled, label "Closing..."
    MD->>JS: closeJob(job.id)
    JS->>FS: updateDoc jobs/jobId { status: "Closed" }
    alt Success
        FS-->>JS: OK
        JS-->>MJ: resolved
        MJ->>MJ: Replace that job in state with status Closed
        MJ->>MJ: Close modal, set success message "title has been closed..."
    else Failure
        JS-->>MJ: Error(mapped)
        MJ->>MD: closeError shown inside modal
    end
```

- Closing only changes `status`; `deadline` is untouched. The badge on the job card changes to Closed, the Close button disappears, and the job can be reopened later through Edit Job by setting status back to Open.
- Refreshing the page reloads all jobs from `getAllJobs()`.

## 9. Admin Reviews Applications

```mermaid
sequenceDiagram
    actor AD as Admin
    participant AP as Applications page
    participant JS as jobService
    participant AS as applicationService
    participant FS as Firestore

    AP->>JS: getAllJobs()
    AP->>AS: getAllApplications()
    par Parallel loads
        JS->>FS: getDocs jobs
        FS-->>JS: jobs sorted postedDate desc
        AS->>FS: getDocs applications
        FS-->>AS: applications sorted dateApplied desc
    end
    JS-->>AP: jobs -> jobOptions and shortlist selector
    AS-->>AP: applications -> table/cards and local mutation target
    AD->>AP: Select job filter, status filter, or type search (in memory)
    AP-->>AD: filteredApplications table/cards, count
```

The page never issues filtered or paginated Firestore queries for the list; `filteredApplications` is a `useMemo` over the loaded arrays. Shortlisting readiness (`shortlistInfo`) is also computed in memory from `jobs`, `applications`, `isPastDeadline(job)` and pending counts for the selected job.

### 9.1 Download a CV

1. Admin clicks **Download CV** on a row/card. `downloadingId` is set to that application id (button shows a busy state).
2. `downloadCv(application.id)` reads `cvs/{applicationId}` (admin rule), builds a PDF `Blob` from `cv.file.toUint8Array()`, sanitises the file name and triggers a temporary `<a download>` click; the object URL is revoked after 5 seconds.
3. Success sets the page message `CV downloaded: <fileName>`; failure sets `actionError` (for example `The CV for this application could not be found.` if the CV document is missing); `downloadingId` is cleared in `finally`.

### 9.2 Manual Status Change

```mermaid
flowchart TD
    BTN["Admin clicks Shortlist / Not Selected / Mark Employed button"] --> OPEN["openStatusModal(application, newStatus)"]
    OPEN --> MODAL["Confirmation modal: applicant, job, current -> new status, terminal warning for Not Selected"]
    MODAL -->|"Cancel"| CLOSE["Close modal (blocked while updating)"]
    MODAL -->|"Yes, Change Status"| CHECK{"getManualStatusOptions(current).includes(newStatus)?"}
    CHECK -->|"no"| ERR1["statusError: cannot be changed"]
    CHECK -->|"yes"| CALL["updateApplicationStatus(id, current, newStatus)"]
    CALL -->|"success"| LOCAL["setApplications map this row to newStatus; close modal; message: status changed from X to Y"]
    CALL -->|"error"| ERR2["statusError inside modal; modal stays open"]
```

- The modal re-checks the transition list before calling the service; the service checks it again and rejects `Invited for Interview` (which is only set by interview scheduling).
- Available buttons come from `getManualStatusOptions(application.status)`: `Pending` → Shortlist / Not Selected; `Invited for Interview` → Mark Employed / Not Selected; `Shortlisted`, `Employed`, `Not Selected` → no manual buttons (Shortlisted rows instead show the **Schedule Interview** link).
- After success no refetch occurs; the row's badge and the visible action buttons update because they derive from `application.status`. Filters and counts recompute from the same state.

### 9.3 Automatic Shortlisting

```mermaid
sequenceDiagram
    actor AD as Admin
    participant AP as Applications page
    participant SL as shortlist.js
    participant AS as applicationService
    participant FS as Firestore

    AD->>AP: Select a job in Automatic Shortlisting panel
    AP->>AP: shortlistInfo = pendingCount, isPastDeadline(job), message
    alt Not past deadline or no Pending applications
        AP-->>AD: Run Shortlisting button disabled with reason
    else Ready
        AD->>AP: Click Run Shortlisting -> confirmation modal (job, requirements, deadline passed, pending count)
        AD->>AP: Click Yes, Run Shortlisting
        AP->>AP: shortlisting=true
        AP->>AS: runShortlisting(job, applications)
        AS->>SL: getShortlistResult(applications, job)
        SL-->>AS: shortlisted[], notSelected[] (Pending only, both requirements)
        loop Chunks of <= 500 updates
            AS->>FS: writeBatch updates status Shortlisted or Not Selected; commit
            FS->>FS: Rules allow update if isAdmin()
            FS-->>AS: chunk committed
        end
        AS-->>AP: { shortlistedCount, notSelectedCount }
        AP->>AP: Patch each Pending application of this job in state via isQualified; close modal; success message with counts
    end
```

- The confirmation modal previews the requirements and pending count and notes that only Pending applications change.
- Local patching of rows after success uses `isQualified(application, job)` — the same rule the service applied — so the UI and database stay aligned without refetching.
- If a chunk fails, the service throws; already committed chunks remain changed in Firestore while the page state is not patched. The modal shows the error and the admin should refresh to see the true state.

## 10. Interview Scheduling and Rescheduling

```mermaid
sequenceDiagram
    actor AD as Admin
    participant SRC as Applications or Interviews page
    participant INT as Interviews page
    participant IF as InterviewForm
    participant IS as interviewService
    participant FS as Firestore

    alt From Applications: Schedule Interview link
        AD->>SRC: Click Schedule Interview on Shortlisted row
        SRC->>INT: navigate /admin/interviews?application=id
        INT->>INT: After loadData, find application and interview (if any)
        INT->>INT: Open schedule modal if Shortlisted, or reschedule modal if Invited with interview
        INT->>INT: setSearchParams({}, replace: true)
    else From Interviews page
        AD->>INT: Click Schedule Interview (Shortlisted table) or Reschedule (Scheduled table)
    end
    INT->>IF: Render modal-wide InterviewForm keyed by application.id + mode
    AD->>IF: Enter date, time, venue; submit
    IF->>IF: validateInterviewDate / Time / Venue
    IF->>INT: onSubmit(interviewData) via handleSaveInterview
    INT->>IS: scheduleInterview(application, interviewData)
    IS->>IS: Check application.id/applicantId, status Shortlisted or Invited, validators, definitive date parse
    IS->>FS: writeBatch: set interviews/application.id + update applications/application.id status "Invited for Interview"; commit
    alt Success
        FS-->>IS: OK
        IS-->>INT: savedInterview with id, applicantId, Timestamp date, time, venue
        INT->>INT: setInterviews add/replace entry; setApplications status to Invited for Interview; close modal
        INT->>INT: message "Interview scheduled/rescheduled for name: date at time, venue"
    else Error
        IS-->>IF: Error thrown
        IF-->>AD: Form-level alert inside modal, input preserved
    end
```

- **Applications list effect:** after saving, the Interviews page patches its local arrays; when the admin later returns to `/admin/applications`, that page reloads data on mount and shows the application as `Invited for Interview`, with no "Schedule Interview" manual button (the handoff link is only rendered for Shortlisted rows).
- **Applicant visibility:** the interview becomes visible on My Applications only when the application status is `Invited for Interview` and an interview document exists for that application ID. The date is displayed from the stored `Timestamp` and the time is reformatted to 12-hour text.
- **Reschedule:** uses `set` on the same interview document and rewrites status `Invited for Interview` in the same batch. The previous values are overwritten.
- If the handoff query parameter points to an application that is not Shortlisted, or is Invited without an interview document, no modal opens; the parameter is still removed.
- The admin Interviews page only lists applications; interviews for applications that left `Invited for Interview` (for example marked Employed or Not Selected) drop out of the Scheduled table even though the interview document still exists.

## 11. Reports and Print

```mermaid
flowchart LR
    RP["Reports page mount or Refresh"] --> RS["reportService.getRecruitmentReport()"]
    RS --> P1["Promise.all: getDocs jobs, getDocs applications, getDocs interviews"]
    P1 --> BR["buildRecruitmentReport(jobs, applications, interviews) pure in-memory"]
    BR --> T1["Table 1: jobStatusCounts (per job x status + total)"]
    BR --> T2["Table 2: shortlistedCandidates (Shortlisted + Invited + Employed)"]
    BR --> T3["Table 3: interviewSchedule (interviews joined to applications with status Invited)"]
    BR --> META["totals + generatedAt = current Date"]
    T1 --> UI["Reports page tables via ReportTable"]
    T2 --> UI
    T3 --> UI
    META --> UI
    UI -->|"Print Report button (no-print)"| WP["window.print() using @media print CSS"]
```

- `generatedAt` is generated in the browser at build time, so the report is a snapshot of the three collections read at that moment; printing does not re-query.
- Table 1 includes every job including closed ones; counts only include statuses that exist in `APPLICATION_STATUSES`; `total` counts all applications with that `jobId`.
- Table 2 and Table 3 use denormalised `applicantName`/`jobTitle` snapshots from applications (not current applicant/job documents). Table 3 drops interviews whose application is no longer `Invited for Interview`.
- `getRecruitmentReport()` does not read `applicants` or `cvs`.
- Dashboard stats (`getDashboardStats`) are a separate, lighter read (applicants, jobs, applications) — it counts `shortlisted` as `Shortlisted` only (unlike the report's "shortlisted candidates" trio), and `openJobs` via deadline-aware `isJobOpen`.

## 12. Seed Script Workflow

```mermaid
flowchart TD
    START["npm run seed"] --> LOADENV["node --env-file=.env scripts/seedJobs.mjs; optional .env.seed via process.loadEnvFile"]
    LOADENV --> CFG{"All five VITE_FIREBASE_* present?"}
    CFG -->|"no"| EXIT1["Print missing keys and exit 1"]
    CFG -->|"yes"| CRED{"SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD present?"}
    CRED -->|"no"| EXIT2["Print instructions for env vars or .env.seed and exit 1"]
    CRED -->|"yes"| SIGNIN["initializeApp, getFirestore(app, 'default'); signInWithEmailAndPassword"]
    SIGNIN --> ADMCHK{"getDoc admins/uid exists?"}
    ADMCHK -->|"no"| FAIL["Throw not-an-administrator error; finally signOut; exit code 1"]
    ADMCHK -->|"yes"| READ["getDocs jobs; build set of lower-cased trimmed titles"]
    READ --> LOOP["For each SAMPLE_JOB"]
    LOOP --> SKIP{"Title already exists (case-insensitive)?"}
    SKIP -->|"yes"| SKIPPED["Log Skipped; continue"]
    SKIP -->|"no"| ADD["addDoc jobs with title, department, description, qualificationRequired, minExperience, status, deadline 23:59:59 local, postedDate 09:00 local"]
    ADD --> LOOP
    SKIPPED --> LOOP
    LOOP -->|"done"| OUT["Log created/skipped counts, signOut, exit 0"]
```

The script authenticates as a real admin because rules require admin privileges to create jobs. It makes no writes to any collection other than `jobs`, and it never creates admin or applicant documents.

## 13. End-to-End Recruitment Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Open: Admin posts job (createJob)
    Open --> Closed: Admin closes job (closeJob)
    Closed --> Open: Admin edits status back to Open
    Open --> DeadlinePassed: deadline passes (time-based, no write)
    DeadlinePassed --> Open: Admin extends deadline in an edit (if still Open)
    Closed --> DeadlinePassed: deadline passes while Closed

    state "Application lifecycle" as AppLifecycle {
        [*] --> Pending: Applicant applies (applyForJob batch)
        Pending --> Shortlisted: Manual Shortlist OR automatic shortlisting after deadline
        Pending --> NotSelected: Manual Not Selected OR automatic shortlisting after deadline
        Shortlisted --> Invited: Admin schedules interview (scheduleInterview batch)
        Invited --> Invited: Reschedule interview (overwrites interview doc)
        Invited --> Employed: Manual Mark Employed
        Invited --> NotSelected: Manual Not Selected
        Employed --> [*]
        NotSelected --> [*]
    }
```

Notes:

- An application can be created **only** while the job is Open and before its deadline (client check plus rules `jobOpen`). After the deadline the job may still show `Open` to admins (status unchanged), but `isJobOpen` is `false` and no new applications are accepted.
- **Automatic shortlisting** is available only after the deadline has passed (`isPastDeadline`) and affects only `Pending` applications of the selected job. It uses both job requirements; failing either requirement moves the application directly to `Not Selected`.
- **Manual shortlisting** from the Pending row action applies no qualification check; the admin decides. Manual `Not Selected` is terminal. `Shortlisted` has no manual forward button — progression to invited requires scheduling an interview.
- When an interview is scheduled or rescheduled, the application moves to (or stays at) `Invited for Interview`; when the applicant is later marked `Employed` or `Not Selected`, the interview document is retained in Firestore but hidden from all views that require the `Invited for Interview` status.
- Closing/editing a job never changes existing applications or interviews.

## 14. State Synchronisation After Mutations

| Action | Firestore writes | Local UI update in initiating page | What a refresh/revisit does |
| --- | --- | --- | --- |
| Register | Auth user + `applicants/{uid}` | AuthContext state set via `loadProfile`; redirect | Role restored from docs |
| Apply | Batch: `applications/{uid_jobId}` + `cvs/{uidJobId}` | `JobDetails` sets local `applicationCheck` to `done` with new `Pending` application (`dateApplied: null`) | Job Details would query and show stored application with real date |
| Close job | `jobs/{id}.status = Closed` | `ManageJobs` updates job in state; modal closes | Reloads all jobs |
| Create/edit job | Job doc create/update | Redirect to `/admin/jobs`; page loads all jobs fresh | Loads all jobs fresh |
| Manual status change | `applications/{id}.status` | `Applications` patches that row; modal closes | Reloads all jobs + applications |
| Auto shortlisting | Batched status updates | `Applications` patches each Pending row for that job via `isQualified`; modal closes | Reloads from Firestore; may differ if a chunk failed mid-way |
| Schedule/reschedule interview | Batch: `interviews/{id}` set + `applications/{id}.status = Invited for Interview` | `Interviews` updates `interviews` map and application status; modal closes | Reloads applications + interviews; Applications page on next visit sees new status |
| CV download | None (read + browser download) | `Applications` sets message/error and clears busy id | No state change |
| Logout | Auth sign-out | AuthContext resets; navigate `/` or `/admin/login` | Guards redirect as visitor |
| Seed script (Node) | Multiple `jobs` docs | None (separate process) | Admin pages read new jobs on next load/refresh |

## 15. Consistency, Freshness and Concurrency

- **No real-time updates.** Every screen shows data as of its last mount/Refresh. If another admin posts a job, changes a status, shortlists, or schedules an interview, other open sessions keep stale data until reloaded. Status badges the applicant sees are refreshed only when they reopen/navigate to My Applications.
- **Last write wins.** Firestore writes are whole-document field updates performed sequentially when triggered by UI; there is no optimistic-concurrency version check. Two admins editing the same job at once will overwrite each other field-by-field for the fields in `updateJob`; two status changes on the same application overwrite each other.
- **Stale reads can cause business edge cases.** For example, an admin's Applications page holds an old application list; if an applicant applies afterwards and automatic shortlisting runs from the stale page, the new application is not in the passed `applications` array and remains `Pending` until the page is refreshed and shortlisting run again. `runShortlisting` computes its updates client-side from the passed list and writes only those IDs.
- **Batch atomicity vs multi-chunk partiality.** Application creation and interview scheduling are single atomic batches. Shortlisting of more than 500 Pending applications is split into sequential batches; later failure leaves earlier chunks committed.
- **Server timestamps.** `dateApplied`, `postedDate` (app-created jobs) and `createdAt` are written with `serverTimestamp()` and resolve on the server; sorting happens after a subsequent read (the sort functions treat missing/`null` dates as 0).
- **Time zones.** Deadline and interview dates are built from local browser date inputs and stored as absolute instants; `isJobOpen`, `isPastDeadline`, `validateDeadline` and rules `request.time < job.deadline` are timezone-agnostic instants. Display formatting uses the viewer's local timezone.
- **Denormalised snapshots.** `applicantName`, `jobTitle`, `qualificationAtApply` and `experienceAtApply` are frozen at apply time. Changing an applicant profile or job title later does not propagate to existing applications, interviews, tables or reports. Automatic shortlisting compares `qualificationAtApply`/`experienceAtApply` against the **current** job requirements (`job.qualificationRequired`, `job.minExperience`), so editing job requirements after the deadline affects a later shortlisting run but not previously saved snapshots of candidate scores.
- **Stale interview records.** Moving an `Invited for Interview` application to `Employed` or `Not Selected` leaves the interview document in place; it is invisible in all joined views but remains readable by admins via raw collection reads.
- **Seed idempotency.** Titles are compared case-insensitively; re-running does not update existing jobs (so "Open" vs "Closed" status changes and deadlines are preserved, not reset).

## 16. Error and Recovery Flows

| Where | Handler | Recovery offered |
| --- | --- | --- |
| Session/profile load | `AuthContext` logs and sets `profile=null`, `isAdmin=false`; guards redirect | Reload/re-login; `JobDetails` and `MyApplications` handle a missing profile |
| Page data load (Home, Vacancies, JobDetails, My Applications, Dashboard, Manage Jobs, PostJob edit, Applications, Interviews, Reports) | `try/catch` in `load...` callbacks → `error` state | Error alert with **Try Again** (and Back links on JobDetails/PostJob); Refresh button where present |
| Form submit (Register, Login, AdminLogin, PostJob, ApplyForm, InterviewForm) | Service throws → form-level alert; submitting flag cleared in `finally` | Fix input or retry; form values preserved |
| Modal action (close job, manual status, shortlisting) | Error captured in modal-specific state (`closeError`, `statusError`, `shortlistError`) | Buttons re-enabled; modal stays open so the admin can retry or cancel |
| CV download | `actionError` banner on Applications page | Re-click Download CV |
| Non-fatal interview data (My Applications, Job Details application check) | Logged and treated as `{}` or error state with its own Try Again | Applications remain visible; interview box simply omitted or the application check can be retried |
| Print | Browser print dialog; CSS `@media print` controls output | Print/Save as PDF from browser |
