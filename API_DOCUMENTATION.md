# API Documentation

The NIMCOS Staff Recruitment System has **no HTTP REST API, GraphQL endpoint, or serverless functions**. All application logic runs in the browser inside a React single-page application, and persistence is accessed through the Firebase modular web SDK (Authentication and Cloud Firestore). This document is the reference for every programmatic interface the codebase exposes:

1. Firebase SDK operations used by the app.
2. Service modules (`src/services/*.js`) — the main "application API".
3. Authentication context API (`src/context/AuthContext.jsx`).
4. Utility APIs (`src/utils/validators.js`, `shortlist.js`, `constants.js`).
5. Shared object shapes, error contract and usage examples.

Security for every call is enforced by `firestore.rules` (see [DATABASE_DOCUMENTATION.md](./DATABASE_DOCUMENTATION.md#8-security-rules-summary) and [AUTHENTICATION_AND_SECURITY.md](./AUTHENTICATION_AND_SECURITY.md)).

## 1. Conventions

| Aspect | Rule |
| --- | --- |
| Language | JavaScript (ES modules, JSX in components). No TypeScript, no JSDoc type annotations, no generated API types. |
| Module location | Services in `src/services/`, Firebase initialisation in `src/firebase/config.js`, pure helpers in `src/utils/`. |
| Async style | `async`/`await` everywhere; no callbacks, no `.then()` chains, no streams or real-time subscriptions. |
| Errors | Every service function throws a standard `Error` whose `message` is safe to display to end users (already mapped from Firebase codes and prefixed with what failed). Pages catch and render `error.message`. No custom error classes, no error codes on thrown errors. |
| Return style | Plain JavaScript objects/arrays (Firestore document data spread with `id`), `null` for absent optional records, or documented primitives. No wrapper envelopes like `{ data, error }`. |
| Input style | Service functions expect already-trimmed/typed values or re-validate critical values themselves (`applyForJob`, `scheduleInterview`, `createJob`, `updateJob`). Form-level validation is done with `validators.js` before calling services. |
| Cancellation | No `AbortController` or Firestore unsubscribe for one-shot reads; stale async updates are guarded only in `AuthContext` (`requestRef`). |
| Caching | No client cache. Each call reads from Firestore; pages call services on mount. |
| Authentication | Firebase Auth session is global; services do not take a token. Admin/owner rights are derived from the session and rules. |
| Filtering/sorting | Two equality queries only; all other filtering, joining and sorting is done in memory. |

## 2. Firebase SDK Surface Used

| SDK module | Imports | Used by |
| --- | --- | --- |
| `firebase/app` | `initializeApp` | `src/firebase/config.js`, `scripts/seedJobs.mjs` |
| `firebase/auth` | `getAuth`, `onAuthStateChanged`, `createUserWithEmailAndPassword`, `deleteUser`, `signInWithEmailAndPassword`, `signOut` | `config.js`, `AuthContext.jsx`, `authService.js` |
| `firebase/firestore` | `getFirestore`, `collection`, `doc`, `getDoc`, `getDocs`, `query`, `where`, `addDoc`, `setDoc`, `updateDoc`, `serverTimestamp`, `Timestamp`, `writeBatch`, `Bytes` | `config.js`, `AuthContext.jsx`, `authService.js`, `jobService.js`, `applicationService.js`, `interviewService.js`, `reportService.js`, `seedJobs.mjs` |

Not used: `firebase/storage`, `firebase/functions`, `firebase/analytics`, `firebase/hosting`, `onSnapshot`, transactions (`runTransaction`), `orderBy`, `limit`, `startAfter`, `count`, `sum`, Firestore converters, App Check, custom claims, email verification, password reset.

### 2.1 Firebase Singleton Exports (`src/firebase/config.js`)

| Export | Value | Notes |
| --- | --- | --- |
| `default` (`app`) | `initializeApp(firebaseConfig)` | Config values read from `import.meta.env.VITE_FIREBASE_*`. |
| `auth` | `getAuth(app)` | Default Auth instance. |
| `db` | `getFirestore(app, 'default')` | **Custom Firestore database ID `default`**, not `(default)`. Every Firestore call uses this instance. |

## 3. Authentication Service (`src/services/authService.js`)

### 3.1 `getAuthErrorMessage(error)`

```js
getAuthErrorMessage(error: unknown): string
```

Pure function (no Firebase calls). Maps `error.code` to a friendly message for registration, login, admin login and profile-save failures. Returns a generic fallback for unknown inputs (`'Something went wrong. Please try again.'`). Never throws.

| Condition (`error.code`) | Returned message |
| --- | --- |
| `code.startsWith('auth/api-key')` or `auth/invalid-api-key` or `auth/configuration-not-found` | `Firebase is not configured correctly. Check the settings in your .env file and restart the app.` (for `auth/api-key*`) / `Firebase Authentication is not set up correctly. Check the Firebase console and your .env file.` (for the other two) |
| `auth/email-already-in-use` | `This email address is already registered. Please log in instead.` |
| `auth/invalid-email` | `That email address is not valid. Check it and try again.` |
| `auth/weak-password` | `Password is too weak. Use at least 6 characters.` |
| `auth/user-not-found`, `auth/wrong-password`, `auth/invalid-credential`, `auth/invalid-login-credentials` | `Incorrect email or password.` |
| `auth/too-many-requests` | `Too many failed attempts. Please wait a moment and try again.` |
| `auth/network-request-failed`, `unavailable`, `deadline-exceeded` | `Network error. Check your internet connection and try again.` |
| `auth/user-disabled` | `This account has been disabled. Please contact the administrator.` |
| `auth/operation-not-allowed` | `Email/password sign-in is not enabled for this project. Enable it in the Firebase console.` |
| `permission-denied` | `You do not have permission to perform this action.` |
| `not-found` | `Cloud Firestore is not set up for this project yet. Create the Firestore database in the Firebase console and publish firestore.rules, then try again.` |
| anything else | `Something went wrong. Please try again.` |

### 3.2 `registerApplicant(formData)`

```js
registerApplicant(formData: {
  fullname: string,
  email: string,
  phone: string,
  qualification: string | number,
  experience: string | number,
  password: string
}): Promise<User>
```

| Step | Detail |
| --- | --- |
| 1 | `createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password)`. Auth errors are re-thrown with `getAuthErrorMessage`. |
| 2 | `setDoc(doc(db, 'applicants', credential.user.uid), { fullname: trimmed, email: lower-cased and trimmed, phone: trimmed, qualification: Number(...), experience: Number(...), createdAt: serverTimestamp() })`. |
| 3 | If step 2 fails: logs `console.error('Could not save applicant profile:', error)`, then `deleteUser(credential.user)`; if deletion fails, `signOut(auth)`. Throws `Error('Your profile could not be saved because Firestore blocked the request. Check that the rules are published.')` for `permission-denied`, otherwise `Error('Your profile could not be saved. Please check your connection and try again.')`. |

| Returns | Side effects |
| --- | --- |
| Firebase `User` (newly created and signed in). | Auth account created; `applicants/{uid}` created; on failure the Auth account is removed so the email can be reused. Field validation is **not** repeated here (done by `Register.jsx` with validators). |

### 3.3 `loginUser(email, password)`

```js
loginUser(email: string, password: string): Promise<User>
```

- Calls `signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password)`.
- Returns the Firebase `User`. Does not read Firestore; role detection happens afterwards in `AuthContext`.
- Throws `Error(getAuthErrorMessage(error))` on failure.

### 3.4 `loginAdmin(email, password)`

```js
loginAdmin(email: string, password: string): Promise<User>
```

| Step | Detail |
| --- | --- |
| 1 | Sign in via `signInWithEmailAndPassword` (auth errors mapped). |
| 2 | `getDoc(doc(db, 'admins', credential.user.uid))`. |

| Outcome | Behaviour |
| --- | --- |
| `admins/{uid}` exists | Returns the Firebase `User`. |
| Document missing | `await signOut(auth)`, then throws `Error('Access denied. This account is not an administrator.')`. |
| Firestore read error | Logs `console.error('Admin check failed:', error)`, attempts `signOut(auth)`, throws `Error(getAuthErrorMessage(error))`. |

> This is the only place admin credentials are rejected at the Auth step. Signing in with valid applicant credentials on `/admin/login` ends with the account signed out.

### 3.5 `logoutUser()`

```js
logoutUser(): Promise<void>
```

- Calls `signOut(auth)`. On failure throws `Error('Could not log out. Please check your connection and try again.')`.

## 4. Authentication Context API (`src/context/AuthContext.jsx`)

The context is the app-wide auth state and action layer. Components consume it with `useAuth()` (`src/hooks/useAuth.js`), which returns the context value (and throws if used outside `AuthProvider`).

### 4.1 Context Value

| Property | Type | Description |
| --- | --- | --- |
| `user` | Firebase `User` \| `null` | Signed-in Auth user. |
| `profile` | `{ id, ...data }` \| `null` | The admin document (`admins/{uid}`) if it exists, otherwise the applicant document (`applicants/{uid}`), otherwise `null`. Admin takes precedence when both exist. |
| `isAdmin` | boolean | `true` only when `admins/{uid}` exists for the signed-in user. |
| `loading` | boolean | `true` during initial session restore and any in-flight profile/role fetch. |
| `register(formData)` | `async (formData) => Promise<{ role, isAdmin, profile } \| null>` | Calls `registerApplicant(formData)`, then `loadProfile(newUser)`. |
| `login(email, password)` | `async (email, password) => Promise<{ role, isAdmin, profile } \| null>` | Calls `loginUser`, then `loadProfile`. |
| `loginAdmin(email, password)` | `async (email, password) => Promise<{ role, isAdmin, profile } \| null>` | Calls `loginAdmin`, then `loadProfile`. |
| `logout()` | `async () => void` | Calls `logoutUser()`, increments `requestRef`, resets `user`, `profile`, `isAdmin` to null/false and `loading` to false. |

### 4.2 Internal Behaviour Contract

- **`loadProfile(firebaseUser)`** is the internal loader. It increments `requestRef.current` to get a `requestId`. With no user, it resets state and sets `loading=false`; with a user, it sets `user`, `loading=true`, calls `fetchUserProfile`, and applies `profile`/`isAdmin` only if `requestId === requestRef.current`. Errors loading the profile are logged (`'Could not load the user profile:'`) and result in `profile=null`, `isAdmin=false`. `loading` is cleared in `finally` only for the latest request.
- **`fetchUserProfile(firebaseUser)`** reads `admins/{uid}` and `applicants/{uid}` in parallel with `Promise.all([getDoc(...), getDoc(...)])` and returns `{ role: 'admin' | 'applicant' | null, isAdmin: boolean, profile: object | null }`. Admin wins if both exist.
- **Session restore:** an `onAuthStateChanged` subscription (registered in `useEffect` on mount) calls `loadProfile(user)` on sign-in/restore and on sign-out. The unsubscribe function is returned to prevent duplicate listeners under React Strict Mode. An auth-state error callback logs `'Authentication state error:'` and resets the state with `loading=false`.
- **Return values of `register`/`login`/`loginAdmin`:** they resolve to the result of `loadProfile` (or `null` if the profile could not be read). Pages use `result?.isAdmin` to pick the post-login destination.
- **Error propagation:** service errors from `register`/`login`/`loginAdmin`/`logout` reject to the caller unchanged (pages display them); profile read errors after a successful sign-in do not reject — they resolve with `isAdmin=false`, which is why pages handle a signed-in user with no usable profile.
- **Stale-response protection:** incrementing `requestRef` in `loadProfile` and `logout` ensures an older slow profile read cannot overwrite a newer login/logout/registration state.

### 4.3 Role and Profile Resolution

| `admins/{uid}` | `applicants/{uid}` | `isAdmin` | `profile` | App treatment |
| --- | --- | --- | --- | --- |
| exists | absent | `true` | admin doc | Administrator: `/admin/*` allowed; `/my-applications` redirects to `/admin`. |
| absent | exists | `false` | applicant doc | Applicant: `/my-applications` allowed; cannot apply if `qualification`/`experience` are not numeric. |
| exists | exists | `true` | admin doc | Treated as admin (admin precedence). |
| absent | absent | `false` | `null` | Signed-in but unclassified: `ProtectedRoute` allows `/my-applications` (empty); `JobDetails` asks the user to sign out and in again; `/admin/*` redirects to `/admin/login`. |

## 5. Job Service (`src/services/jobService.js`)

| Function | Signature | Firestore operations | Returns |
| --- | --- | --- | --- |
| `isJobOpen` | `(job) => boolean` (sync, exported) | None | `true` only when `job.status === 'Open'` and `toDate(job.deadline)` is valid and in the future (`> Date.now()`). |
| `getOpenJobs` | `() => Promise<Job[]>` | `getDocs(query(jobsRef, where('status', '==', 'Open')))` | Jobs filtered client-side by `isJobOpen`, sorted by `postedDate` descending. |
| `getAllJobs` | `() => Promise<Job[]>` | `getDocs(jobsRef)` | All jobs sorted by `postedDate` descending. |
| `getJobById` | `(id) => Promise<Job \| null>` | `getDoc(doc(db, 'jobs', id))` | `{ id, ...data }` or `null` when the document does not exist. |
| `createJob` | `(jobData) => Promise<string>` | `addDoc(jobsRef, { ...payload, postedDate: serverTimestamp() })` | New job document ID. |
| `updateJob` | `(id, jobData) => Promise<void>` | `updateDoc(doc(db, 'jobs', id), payload)` | `undefined`. |
| `closeJob` | `(id) => Promise<void>` | `updateDoc(doc(db, 'jobs', id), { status: 'Closed' })` | `undefined`. |

### 5.1 `jobData` / Payload Rules

`buildJobPayload(jobData)` (internal) normalises and validates input for `createJob` and `updateJob`:

| Input field | Accepted | Stored as |
| --- | --- | --- |
| `title`, `department`, `description` | any (coerced with `String(value ?? '').trim()`) | strings, trimmed |
| `qualificationRequired` | number or numeric string | `number` |
| `minExperience` | number or numeric string | `number` |
| `deadline` | a `Date` **or** a `YYYY-MM-DD` string (converted with `inputValueToDeadline` to end of day 23:59:59.999 local) | `Timestamp` |
| `status` | `'Closed'` or anything else | `'Closed'` if exactly `'Closed'`, otherwise `'Open'` |

`buildJobPayload` throws `Error('Enter a valid deadline date.')` when the deadline cannot be parsed. It does **not** validate title/department/description lengths or qualification/experience ranges; those checks are performed by `JobForm` using `validators.js` before the service is called.

### 5.2 Error Mapping (`getJobErrorMessage`)

Shared internal mapper used by all job functions; each function supplies its own fallback:

| Firebase code | Message |
| --- | --- |
| `permission-denied` | `You do not have permission to perform this action. Admin access is required.` |
| `not-found` | `Cloud Firestore is not set up for this project yet. Create the Firestore database in the Firebase console and publish firestore.rules, then try again.` |
| `unavailable`, `deadline-exceeded` | `The server could not be reached. Check your internet connection and try again.` |
| any other error with `error.message` | `error.message` verbatim |
| anything else | the per-function fallback below |

| Function | Fallback message |
| --- | --- |
| `getOpenJobs` | `Unable to load vacancies right now. Please try again.` |
| `getAllJobs` | `Unable to load jobs right now. Please try again.` |
| `getJobById` | `Unable to load this vacancy right now. Please try again.` |
| `createJob` | `The job could not be posted. Please try again.` |
| `updateJob` | `The job could not be updated. Please try again.` |
| `closeJob` | `The job could not be closed. Please try again.` |

> Note: because the mapper is shared, a `permission-denied` error during a public read (for example if rules were misconfigured) would surface the admin-access message. In normal operation public reads are allowed.

## 6. Application Service (`src/services/applicationService.js`)

### 6.1 Applicant-Facing Functions

#### `getApplicantApplications(uid)`

```js
getApplicantApplications(uid: string): Promise<Application[]>
```

- Returns `[]` immediately for falsy `uid`.
- `getDocs(query(applicationsRef, where('applicantId', '==', uid)))`; maps to `{ id, ...data }`; sorts by `dateApplied` descending (invalid/missing dates sort as 0).
- The `where('applicantId', '==', uid)` clause is mandatory for the Firestore rules to allow the read.
- Errors are mapped by `getApplicationErrorMessage` with fallback `Unable to load your applications right now. Please try again.`.

#### `getApplicantApplicationForJob(uid, jobId)`

```js
getApplicantApplicationForJob(uid: string, jobId: string): Promise<Application | null>
```

- Returns `null` for falsy `uid` or `jobId`.
- Calls `getApplicantApplications(uid)` and returns the first application whose `jobId` matches, or `null`.
- Not wrapped in its own try/catch: it rejects with the error thrown by `getApplicantApplications`. (`applyForJob` catches that and replaces the message; `JobDetails` displays it.)

#### `getApplicantInterviews(uid)`

```js
getApplicantInterviews(uid: string): Promise<Record<string, Interview>>
```

- Returns `{}` for falsy `uid`.
- `getDocs(query(interviewsRef, where('applicantId', '==', uid)))`, returning a map keyed by interview document ID (`uid_jobId`, which is also the application ID): `{ [id]: { id, ...data } }`.
- Mandatory `where('applicantId', '==', uid)` for rules. Errors mapped with fallback `Unable to load your interview details right now.`.

#### `applyForJob({ uid, profile, job, file })`

```js
applyForJob(input: {
  uid: string,
  profile: { fullname?: string, qualification: number | string, experience: number | string },
  job: Job,
  file: File
}): Promise<string>   // returns the new applicationId (uid_jobId)
```

| Stage | Check | Error thrown (message) |
| --- | --- | --- |
| Inputs | `uid` and `profile` present | `Sign in with an applicant account to apply.` |
| Inputs | `job` with `job.id` | `This vacancy could not be found.` |
| Availability | `isJobOpen(job)` | `This vacancy is no longer accepting applications.` |
| CV shape | `validateCvFile(file)` returns an error string | that validator message (see section 9.1) |
| Profile | `Number(profile.qualification)` and `Number(profile.experience)` both `Number.isFinite` | `Your applicant profile is incomplete. Please log out and sign in again.` |
| Read file | `file.arrayBuffer()` succeeds | `The selected CV file could not be read. Please choose the file again.` |
| PDF signature | first bytes are `%PDF-` (`25 50 44 46 2D`) | `The selected file is not a valid PDF document.` |
| Size (re-check on actual bytes) | `bytes.byteLength <= 700 * 1024` | `Your CV must not be larger than 700 KB.` |
| Duplicate | `getApplicantApplicationForJob(uid, job.id)` succeeds and returns `null`; if the lookup itself fails | `We could not confirm whether you have already applied. Check your connection and try again.` |
| Duplicate | existing application found | `You have already applied for this vacancy.` |

Write step (one atomic batch, two writes):

```js
const applicationId = `${uid}_${job.id}`
const fileName = String(file.name || 'cv.pdf').trim().slice(0, 120) || 'cv.pdf'

const batch = writeBatch(db)
batch.set(doc(db, 'applications', applicationId), {
  applicantId: uid,
  jobId: job.id,
  applicantName: profile.fullname || 'Applicant',
  jobTitle: job.title || 'Untitled vacancy',
  qualificationAtApply: Number(profile.qualification),
  experienceAtApply: Number(profile.experience),
  status: 'Pending',
  dateApplied: serverTimestamp(),
})
batch.set(doc(db, 'cvs', applicationId), {
  applicantId: uid,
  fileName,
  file: Bytes.fromUint8Array(bytes),
})
await batch.commit()
```

Commit errors: `permission-denied` → `Your application could not be submitted. The vacancy may have closed, your profile may be out of date, or you may have already applied for it. Refresh the page and try again.`; other codes via `getApplicationErrorMessage` with fallback `Your application could not be submitted. Please try again.`.

Returns the `applicationId`. The caller (`JobDetails` → `ApplyForm`) then shows the "already applied" confirmation.

### 6.2 Admin Functions

#### `getAllApplications()`

```js
getAllApplications(): Promise<Application[]>
```

- `getDocs(applicationsRef)` (admin rule required); maps `{ id, ...data }`; sorts by `dateApplied` desc.
- Error fallback: `Unable to load applications right now. Please try again.`.

#### `updateApplicationStatus(applicationId, currentStatus, newStatus)`

```js
updateApplicationStatus(applicationId: string, currentStatus: string, newStatus: string): Promise<string>
```

| Check | Error message |
| --- | --- |
| `applicationId` falsy | `This application could not be found.` |
| `newStatus === 'Invited for Interview'` | `Schedule an interview from the Interviews page to invite this applicant.` |
| `newStatus` not in `getManualStatusOptions(currentStatus)` | `An application that is "${currentStatus}" cannot be changed to "${newStatus}".` |

- Manual options: `Pending` → `Shortlisted`, `Not Selected`; `Invited for Interview` → `Employed`, `Not Selected`; `Shortlisted` → none (invite only via interview scheduling); `Employed` and `Not Selected` → none (terminal).
- Writes `updateDoc(doc(db, 'applications', applicationId), { status: newStatus })`. Returns `newStatus`.
- Error fallback: `The status could not be updated. Please try again.` (mapped by `getApplicationErrorMessage`).

#### `downloadCv(applicationId)`

```js
downloadCv(applicationId: string): Promise<string>   // returns the sanitised file name
```

| Step | Detail / error |
| --- | --- |
| Validate ID | Missing → `This application could not be found.` |
| Read | `getDoc(doc(db, 'cvs', applicationId))`; error → mapped, fallback `The CV could not be downloaded. Please try again.`. |
| Existence | `!snapshot.exists()` → `The CV for this application could not be found.` |
| Format | `cv.file.toUint8Array` missing → `The stored CV file is not in a readable format.` |
| Download | `Blob([cv.file.toUint8Array()], { type: 'application/pdf' })` → `URL.createObjectURL` → temporary `<a download rel="noopener">`, appended to `document.body`, `click()`, removed; object URL revoked after 5000 ms via `setTimeout`. |
| File name | `cv.fileName` trimmed, characters `\ / : * ? " < > |` replaced with `_`, `.pdf` appended if missing, fallback `cv.pdf`. |

This function triggers a browser download as a side effect; it does not return the Blob.

#### `runShortlisting(job, applications)`

```js
runShortlisting(job: Job, applications: Application[]): Promise<{ shortlistedCount: number, notSelectedCount: number }>
```

| Check | Error message |
| --- | --- |
| `job` / `job.id` present | `Select a job to run shortlisting.` |
| `isPastDeadline(job)` is true (`now >= deadline`) | `Shortlisting can only run after the application deadline (${formatDate(job.deadline)}).` |
| At least one candidate returned by `getShortlistResult(applications, job)` | `There are no Pending applications for this job to shortlist.` |

- Candidates are only `Pending` applications where `application.jobId === job.id`, split by `isQualified(application, job)`.
- Updates are grouped into chunks of at most 500 (`splitIntoGroups(updates, 500)`); each group is committed with its own `writeBatch` of `batch.update(doc(db, 'applications', id), { status })` calls. Chunks are sequential; if a later chunk fails, earlier chunks remain applied.
- Error handling: mapped by `getApplicationErrorMessage` with fallback `Shortlisting could not be completed. Please try again.`.
- Returns counts: `{ shortlistedCount, notSelectedCount }`.

### 6.3 Error Mapping (`getApplicationErrorMessage`)

| Firebase code | Message |
| --- | --- |
| `unavailable`, `deadline-exceeded` | `The server could not be reached. Check your internet connection and try again.` |
| `permission-denied` | `You do not have permission to access these records.` |
| `not-found` | `Cloud Firestore is not set up for this project yet. Create the Firestore database in the Firebase console and publish firestore.rules, then try again.` |
| other with `error.message` | `error.message` (this is how the service's own `throw new Error('...')` checks and the `permission-denied` commit message reach the UI) |
| otherwise | the per-function fallback |

Fallbacks: `Something went wrong. Please try again.` (default), `Unable to load your applications right now. Please try again.`, `Unable to load your interview details right now.`, `Unable to load applications right now. Please try again.`, `The status could not be updated. Please try again.`, `The CV could not be downloaded. Please try again.`, `Shortlisting could not be completed. Please try again.`, `Your application could not be submitted. Please try again.`.

## 7. Interview Service (`src/services/interviewService.js`)

### 7.1 `getAllInterviews()`

```js
getAllInterviews(): Promise<Record<string, Interview>>
```

- `getDocs(interviewsRef)`; returns a map keyed by interview document ID: `{ [id]: { id, applicantId, date, time, venue } }`.
- Errors mapped by `getInterviewErrorMessage`; fallback `Unable to load interviews right now. Please try again.`.

### 7.2 `scheduleInterview(application, interviewData)`

```js
scheduleInterview(
  application: Application,                         // needs id, applicantId, status
  interviewData: { date: string, time: string, venue: string }   // date YYYY-MM-DD, time HH:MM (24h)
): Promise<{ id: string, applicantId: string, date: Timestamp, time: string, venue: string }>
```

| Check (in order) | Error message |
| --- | --- |
| `application.id` and `application.applicantId` present | `This application could not be found.` |
| `application.status` is `Shortlisted` or `Invited for Interview` | `Only Shortlisted applications can be scheduled for an interview.` |
| `validateInterviewDate(interviewData.date)` | e.g. `Interview date is required.`, `Enter a valid interview date.`, `Interview date cannot be in the past.` |
| `validateInterviewTime(interviewData.time)` | `Interview time is required.` / `Enter a valid interview time (for example 09:30).` |
| `validateInterviewVenue(interviewData.venue)` | `Interview venue is required.` / `Venue must be at least 3 characters.` / `Venue must not exceed 200 characters.` |
| `inputValueToDate(date)` non-null | `Enter a valid interview date.` |

Write step (atomic batch):

```js
const interview = {
  applicantId: application.applicantId,
  date: Timestamp.fromDate(inputValueToDate(interviewData.date)), // local midnight
  time: interviewData.time,                                      // stored as submitted
  venue: String(interviewData.venue).trim(),
}
const batch = writeBatch(db)
batch.set(doc(db, 'interviews', application.id), interview)
batch.update(doc(db, 'applications', application.id), { status: 'Invited for Interview' })
await batch.commit()
```

- For a first schedule the application is `Shortlisted` → status becomes `Invited for Interview`; for a reschedule it is already `Invited for Interview` and the status is written with the same value again. In both cases the interview document is created or overwritten (one interview per application).
- Commit errors are mapped by `getInterviewErrorMessage` with fallback `The interview could not be saved. Please try again.`.
- Returns `{ id: application.id, ...interview }` (with `date` as a Firestore `Timestamp`).

### 7.3 Error Mapping (`getInterviewErrorMessage`)

| Firebase code | Message |
| --- | --- |
| `permission-denied` | `You do not have permission to manage interviews. Admin access is required.` |
| `unavailable`, `deadline-exceeded` | `The server could not be reached. Check your internet connection and try again.` |
| `not-found` | `Cloud Firestore is not set up for this project yet. Create the Firestore database in the Firebase console and publish firestore.rules, then try again.` |
| other with `error.message` | `error.message` |
| otherwise | the per-function fallback |

## 8. Report Service (`src/services/reportService.js`)

### 8.1 `getDashboardStats()`

```js
getDashboardStats(): Promise<{
  totalApplicants: number,
  totalJobs: number,
  openJobs: number,
  totalApplications: number,
  shortlisted: number,
  employed: number
}>
```

- Reads `applicants`, `jobs`, `applications` in parallel with `Promise.all([getDocs(...), getDocs(...), getDocs(...)])`.
- `totalApplicants` = applicants collection size.
- `totalJobs` = jobs count; `openJobs` = jobs where `isJobOpen(job)` is true.
- `totalApplications` = applications count; `shortlisted` = status exactly `Shortlisted`; `employed` = status exactly `Employed`.
- Error mapped by `getReportErrorMessage`; fallback `Unable to load the dashboard right now. Please try again.`.

### 8.2 `buildRecruitmentReport(jobs, applications, interviews)`

```js
buildRecruitmentReport(jobs: Job[], applications: Application[], interviews: Interview[]): Report
```

Pure, synchronous, no Firebase calls (accepts `null`/`undefined` as empty lists). Returns:

| Property | Type | Content / rules |
| --- | --- | --- |
| `generatedAt` | `Date` | `new Date()` at build time. |
| `jobStatusCounts` | `Array<{ key, id, title, department, jobStatus, counts, total }>` | One row per job, sorted by `postedDate` desc. `title` fallback `'Untitled vacancy'`; `department` fallback `'General'`; `jobStatus` is `'Open'` only when the job's status is exactly `'Open'`, otherwise `'Closed'` (a past deadline is not reflected here; that is a separate `isJobOpen` concept). `counts` has a numeric zero for each of the five `APPLICATION_STATUSES`; applications are counted when `application.jobId === job.id`; unknown statuses still increase `total` but not any count. |
| `shortlistedCandidates` | `Array<{ key, id, applicantName, jobTitle, qualificationAtApply, experienceAtApply, status }>` | Applications in `Shortlisted`, `Invited for Interview` or `Employed`, sorted by `jobTitle` then `applicantName` (`localeCompare`). Fallback names `'Applicant'` / `'Untitled vacancy'`. |
| `interviewSchedule` | `Array<{ key, id, applicantName, jobTitle, date, time, venue }>` | Interviews whose matching application (joined by interview ID = application ID) exists **and** currently has status `Invited for Interview`. Sorted by `dateTimeSortValue(date, time)` ascending, then applicant name. `applicantName`/`jobTitle` taken from the application; `venue` fallback `'Not available'`. Interviews for applications now `Employed` or `Not Selected` are excluded. |
| `totals` | `{ jobs, applications, shortlistedCandidates, interviews }` | `jobs` = number of job rows; `applications` = applications array length; `shortlistedCandidates` = shortlisted list length; `interviews` = interview schedule length. |

### 8.3 `getRecruitmentReport()`

```js
getRecruitmentReport(): Promise<Report>
```

- `Promise.all([getDocs(jobsRef), getDocs(applicationsRef), getDocs(interviewsRef)])`, maps each document to `{ id, ...data }` and delegates to `buildRecruitmentReport`.
- Does not read `applicants`; applicant details come from denormalised application fields.
- Errors mapped by `getReportErrorMessage`; fallback `Unable to load the report right now. Please try again.`.

### 8.4 Error Mapping (`getReportErrorMessage`)

| Firebase code | Message |
| --- | --- |
| `permission-denied` | `You do not have permission to view these reports. Admin access is required.` |
| `unavailable`, `deadline-exceeded` | `The server could not be reached. Check your internet connection and try again.` |
| `not-found` | `Cloud Firestore is not set up for this project yet. Create the Firestore database in the Firebase console and publish firestore.rules, then try again.` |
| other with `error.message` | `error.message` |
| otherwise | `Something went wrong. Please try again.` (or per-function fallback) |

## 9. Utility APIs

### 9.1 Validators (`src/utils/validators.js`)

All validators are pure and return `''` when the value is valid, or a user-facing error string otherwise.

#### Applicant and account validators

| Function | Rules | Error messages |
| --- | --- | --- |
| `validateFullName(value)` | Trimmed, non-empty, ≥ 3 characters | `Full name is required.` / `Full name must be at least 3 characters.` |
| `validateEmail(value)` | Trimmed, matches `EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/` | `Email address is required.` / `Enter a valid email address (for example name@example.com).` |
| `validatePhone(value)` | Trimmed; spaces, brackets, dashes removed; then matches `/^\+?\d{7,15}$/` | `Phone number is required.` / `Enter a valid phone number (7 to 15 digits).` |
| `validatePassword(value)` | Non-empty, ≥ 6 characters | `Password is required.` / `Password must be at least 6 characters.` |
| `validateConfirmPassword(password, confirmPassword)` | Non-empty and equal to `password` | `Please confirm your password.` / `Passwords do not match.` |
| `validateQualification(value, emptyMessage = 'Select your highest qualification.')` | Non-empty and `Number(value)` is one of `1, 2, 3, 4` | custom `emptyMessage` / `Select a valid qualification.` |
| `validateExperience(value)` | Not blank; `Number`; whole number; between 0 and 50 inclusive | `Years of experience is required.` / `Enter a valid number of years.` / `Years of experience must be a whole number.` / `Years of experience must be between 0 and 50.` |

#### Job validators

| Function | Rules | Error messages |
| --- | --- | --- |
| `validateJobTitle(value)` | Trimmed, 3–100 characters | `Job title is required.` / `Job title must be at least 3 characters.` / `Job title must not exceed 100 characters.` |
| `validateDepartment(value)` | Trimmed, 2–80 characters | `Department is required.` / `Department must be at least 2 characters.` / `Department must not exceed 80 characters.` |
| `validateJobDescription(value)` | Trimmed, 20–5000 characters | `Job description is required.` / `Job description must be at least 20 characters.` / `Job description must not exceed 5000 characters.` |
| `validateMinExperience(value)` | Not blank; `Number`; whole number; 0–50 inclusive | `Minimum years of experience is required.` / `Enter a valid number of years.` / `Minimum years of experience must be a whole number.` / `Minimum years of experience must be between 0 and 50.` |
| `validateDeadline(value, allowPast = false)` | Non-empty; valid `YYYY-MM-DD` calendar date (via `inputValueToDeadline`); if `!allowPast`, must not be lexicographically earlier than `getTodayInputValue()` | `Application deadline is required.` / `Enter a valid deadline date.` / `The deadline cannot be in the past.` |

`validateDeadline` is called with `allowPast = true` in edit mode (so existing past deadlines can be saved). Note deadline validation compares `YYYY-MM-DD` strings, making today's date allowed.

#### Interview validators

| Function | Rules | Error messages |
| --- | --- | --- |
| `validateInterviewDate(value)` | Non-empty; valid date; local date must be `>=` start of today | `Interview date is required.` / `Enter a valid interview date.` / `Interview date cannot be in the past.` |
| `validateInterviewTime(value)` | Non-empty; matches `/^([01]\d|2[0-3]):[0-5]\d$/` (`HH:MM`, 24-hour) | `Interview time is required.` / `Enter a valid interview time (for example 09:30).` |
| `validateInterviewVenue(value)` | Trimmed, 3–200 characters | `Interview venue is required.` / `Venue must be at least 3 characters.` / `Venue must not exceed 200 characters.` |

#### CV validator

| Function | Rules | Error messages |
| --- | --- | --- |
| `validateCvFile(file)` | File present; name must end with `.pdf`; MIME type must be empty, `application/pdf`, `application/x-pdf`, or `application/octet-stream`; size must be > 0 and ≤ `MAX_CV_SIZE_BYTES` (716,800 bytes) | `Select your CV file to upload.` / `Only PDF files are accepted. Select a file that ends with .pdf.` / `The selected CV file is empty.` / `Your CV must not be larger than 700 KB.` |

The `%PDF-` signature check is **not** part of `validateCvFile`; it happens in `applyForJob` via `readCvBytes`.

#### Date helpers

| Function | Signature | Behaviour |
| --- | --- | --- |
| `toDate(value)` | `(unknown) => Date \| null` | Converts a Firestore `Timestamp` (`toDate()` method), `Date`, `YYYY-MM-DD` string (parsed as **local** date), or any `new Date(value)`-compatible value into a valid `Date`; returns `null` for falsy/invalid values. |
| `getTodayInputValue()` | `() => string` | Today's local date as `YYYY-MM-DD`. |
| `dateToInputValue(value)` | `(unknown) => string` | Local date as `YYYY-MM-DD` for `<input type="date">`, or `''` when invalid. |
| `inputValueToDeadline(value)` | `(string) => Date \| null` | Strict `YYYY-MM-DD` parser; returns local `23:59:59.999` of that day; rejects impossible dates such as `2026-02-31` (returns `null`). |
| `inputValueToDate(value)` | `(string) => Date \| null` | Strict `YYYY-MM-DD` parser; returns local midnight of that day; rejects impossible dates. |
| `formatDate(value, fallback = 'Not available')` | `(unknown, string?) => string` | `Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })`, e.g. `15 Jan 2027`; returns `fallback` for invalid values. |
| `formatDateTime(value, fallback = 'Not available')` | `(unknown, string?) => string` | `en-GB` with day, short month, year, 2-digit hour and minute, `hour12: false`; returns `fallback` for invalid values. |
| `formatTime(value, fallback = 'Not available')` | `(string, string?) => string` | Parses `H:MM` or `HH:MM`; returns friendly 12-hour text such as `2:05 PM` or `12:30 AM` (`hours % 12 || 12`). Invalid format returns the trimmed input, or `fallback` if empty. Out-of-range hours/minutes return the input unchanged. |
| `dateTimeSortValue(dateValue, timeValue)` | `(unknown, string) => number` | Combines a date and `HH:MM` time into a local timestamp number for sorting; missing date → `0`, missing/non-numeric time parts default to 0. |

`EMAIL_PATTERN` is exported for callers that need raw email testing.

### 9.2 Shortlisting Utilities (`src/utils/shortlist.js`)

| Function | Signature | Behaviour |
| --- | --- | --- |
| `isQualified(application, job)` | `(Application, Job) => boolean` | Returns `true` only when `Number(application.qualificationAtApply) >= Number(job.qualificationRequired)` **and** `Number(application.experienceAtApply) >= Number(job.minExperience)`. Missing or non-finite values return `false`. |
| `isPastDeadline(job, now = Date.now())` | `(Job, number?) => boolean` | `true` when `toDate(job?.deadline)` exists and `now >= deadline.getTime()`. |
| `getShortlistResult(applications, job)` | `(Application[], Job) => { shortlisted: Application[], notSelected: Application[] }` | Filters to `status === 'Pending'` and `jobId === job?.id`, then partitions by `isQualified`. Other applications are untouched. |
| `splitIntoGroups(items, groupSize = 500)` | `(T[], number?) => T[][]` | Chunks an array; size is coerced to a positive integer (`Math.max(1, Math.floor(Number(groupSize)) || 500)`). Used for the 500-write batch limit. |

### 9.3 Constants (`src/utils/constants.js`)

| Export | Value / type |
| --- | --- |
| `QUALIFICATION_LEVELS` | `[{ value: 1, label: 'SSCE' }, { value: 2, label: 'OND/NCE' }, { value: 3, label: 'HND/B.Sc' }, { value: 4, label: 'Postgraduate' }]` |
| `QUALIFICATION_LABELS` | `{ 1: 'SSCE', 2: 'OND/NCE', 3: 'HND/B.Sc', 4: 'Postgraduate' }` |
| `getQualificationLabel(level)` | Returns the label for `Number(level)` or `'Unknown'`. |
| `APPLICATION_STATUS` | `{ PENDING: 'Pending', SHORTLISTED: 'Shortlisted', INVITED: 'Invited for Interview', EMPLOYED: 'Employed', NOT_SELECTED: 'Not Selected' }` |
| `APPLICATION_STATUSES` | Ordered array of the five status strings (filters and report columns). |
| `STATUS_TRANSITIONS` | `Pending → [Shortlisted, Not Selected]`; `Shortlisted → [Invited for Interview]`; `Invited for Interview → [Employed, Not Selected]`; `Employed → []`; `Not Selected → []`. |
| `STATUS_ACTION_LABELS` | `{ Shortlisted: 'Shortlist', Employed: 'Mark Employed', 'Not Selected': 'Not Selected' }` — button labels for manual status changes. |
| `getManualStatusOptions(status)` | Returns `STATUS_TRANSITIONS[status]` (or `[]`) **excluding** `'Invited for Interview'`. |
| `JOB_STATUS` | `{ OPEN: 'Open', CLOSED: 'Closed' }` |
| `MAX_CV_SIZE_BYTES` | `700 * 1024` = `716800` |
| `MAX_CV_SIZE_LABEL` | `'700 KB'` |

## 10. Shared Data Shapes

These are plain objects as passed around in React state; `id` is always added when documents are read. No runtime shape validation is applied to Firestore data (fields may be missing in old or manually created documents; UI components apply fallbacks).

### 10.1 `Job` (from `getJobById`, `getAllJobs`, `getOpenJobs`)

```js
{
  id: string,
  title: string,
  department: string,
  description: string,
  qualificationRequired: number,   // 1-4
  minExperience: number,          // 0-50
  deadline: Timestamp,            // read as Timestamp; use toDate()/formatDate()
  status: 'Open' | 'Closed',
  postedDate: Timestamp
}
```

### 10.2 `Application`

```js
{
  id: string,                     // uid_jobId
  applicantId: string,
  jobId: string,
  applicantName: string,
  jobTitle: string,
  qualificationAtApply: number,
  experienceAtApply: number,
  status: 'Pending' | 'Shortlisted' | 'Invited for Interview' | 'Employed' | 'Not Selected',
  dateApplied: Timestamp
}
```

### 10.3 `Interview`

```js
{
  id: string,                     // uid_jobId (same as the application)
  applicantId: string,
  date: Timestamp,                // local midnight of interview day
  time: string,                   // 'HH:MM' 24-hour
  venue: string
}
```

### 10.4 `Profile` (from `AuthContext.profile`)

- Admin: `{ id, ...fields from admins/{uid} }` — arbitrary; display uses `fullname` or `name`.
- Applicant: `{ id, fullname, email, phone, qualification, experience, createdAt }`.

### 10.5 `Report` (from `getRecruitmentReport` / `buildRecruitmentReport`)

```js
{
  generatedAt: Date,
  jobStatusCounts: [{
    key: string, id: string, title: string, department: string,
    jobStatus: 'Open' | 'Closed',
    counts: { 'Pending': number, 'Shortlisted': number, 'Invited for Interview': number, 'Employed': number, 'Not Selected': number },
    total: number
  }],
  shortlistedCandidates: [{
    key: string, id: string, applicantName: string, jobTitle: string,
    qualificationAtApply: number, experienceAtApply: number, status: string
  }],
  interviewSchedule: [{
    key: string, id: string, applicantName: string, jobTitle: string,
    date: Timestamp, time: string, venue: string
  }],
  totals: { jobs: number, applications: number, shortlistedCandidates: number, interviews: number }
}
```

## 11. Usage Examples

### 11.1 Register, Sign In and Apply

```js
import useAuth from '../hooks/useAuth'
import { applyForJob } from '../services/applicationService'
import { validateCvFile } from '../utils/validators'

// Inside a component:
const { register, user, profile, isAdmin } = useAuth()

const result = await register({
  fullname: 'Example Applicant',
  email: 'applicant@example.com',
  phone: '+2348012345678',
  qualification: 3,
  experience: 2,
  password: 'secret123',
})
// result.isAdmin === false; result.profile is the applicants/{uid} data

// Apply to a job (from JobDetails -> ApplyForm)
const error = validateCvFile(file)
if (error) throw new Error(error)

const applicationId = await applyForJob({ uid: user.uid, profile, job, file })
// applicationId === `${user.uid}_${job.id}`; both applications and cvs documents are now committed
```

### 11.2 Admin Shortlisting and Interview Scheduling

```js
import { getAllApplications, runShortlisting, updateApplicationStatus } from '../services/applicationService'
import { scheduleInterview } from '../services/interviewService'
import { isPastDeadline, getShortlistResult } from '../utils/shortlist'

const applications = await getAllApplications()
const job = /* selected job */

if (isPastDeadline(job)) {
  const preview = getShortlistResult(applications, job) // same rule the confirmation modal shows
  const { shortlistedCount, notSelectedCount } = await runShortlisting(job, applications)
}

// Manual status change (only transitions allowed by getManualStatusOptions)
await updateApplicationStatus(application.id, application.status, 'Not Selected')

// Invite a Shortlisted application (or reschedule an invited one)
const interview = await scheduleInterview(
  { ...application, status: 'Shortlisted' },
  { date: '2027-01-20', time: '10:30', venue: 'NIMCOS Secretariat, Conference Room' }
)
// interview.id === application.id; application status is now 'Invited for Interview'
```

### 11.3 Dashboard and Report

```js
import { getDashboardStats, getRecruitmentReport, buildRecruitmentReport } from '../services/reportService'

const stats = await getDashboardStats()
// { totalApplicants, totalJobs, openJobs, totalApplications, shortlisted, employed }

const report = await getRecruitmentReport()
// { generatedAt, jobStatusCounts, shortlistedCandidates, interviewSchedule, totals }

// Pure variant for unit tests with in-memory fixtures:
const sampleReport = buildRecruitmentReport(jobsFixture, applicationsFixture, interviewsFixture)
```

## 12. Versioning and Evolution

- There is no API versioning. UI components and services are changed together in the same repository; any service signature change must be propagated across its callers (see the callers listed in [FRONTEND_ARCHITECTURE.md](./FRONTEND_ARCHITECTURE.md) and [COMPONENT_DOCUMENTATION.md](./COMPONENT_DOCUMENTATION.md)).
- New endpoints/services should follow the same pattern: one file per domain under `src/services/`, internal error mapper producing user-safe messages, inputs validated either in the form or at the top of the service, all filtering/sorting explicit.
- If the project later moves logic to Cloud Functions or a REST API (for example to enforce status transitions server-side or to use Cloud Storage for CVs), this document should be split into client-service and server-API references and `AUTHENTICATION_AND_SECURITY.md` updated accordingly.
