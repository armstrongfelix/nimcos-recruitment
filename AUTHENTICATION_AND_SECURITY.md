# Authentication and Security

This document explains how identity, roles, sessions and authorization work in the NIMCOS Staff Recruitment System, what security controls are enforced where, and which risks remain. It reflects the code currently in the repository: a client-side single-page app talking directly to Firebase Authentication and Cloud Firestore, with authorization enforced by `firestore.rules`.

## 1. Security Architecture

```mermaid
flowchart LR
    subgraph Untrusted["Untrusted zone: browser (React SPA)"]
        UI["Pages and components"]
        CTX["AuthContext / useAuth"]
        SVC["Service modules"]
        VAL["Validators and business helpers"]
        SDK["Firebase JS SDK"]
    end

    subgraph Trusted["Trusted zone: Google / Firebase (project nimcos-recruitment)"]
        AUTH["Firebase Authentication (Email/Password)"]
        RULES["Cloud Firestore Security Rules"]
        DB[("Cloud Firestore database 'default'")]
    end

    UI --> CTX --> SVC --> SDK
    UI --> VAL
    CTX --> SDK
    SDK -->|"ID token / Auth REST"| AUTH
    SDK -->|"document and query requests"| RULES
    RULES -->|"get / exists / existsAfter checks"| DB
    RULES -->|"allow or deny"| DB

    classDef warn fill:#fdecea,stroke:#b42318,color:#1f2933;
    class UI,CTX,SVC,VAL,SDK warn;
```

- Everything under `src/` runs in the user's browser and must be treated as fully untrusted: any user can read the bundle, edit JavaScript, or call Firebase directly with their own scripts.
- All real access control is enforced server-side by Firebase Authentication (who you are) and Firestore Security Rules (what you may read or write). No Admin SDK, Cloud Functions, or custom backend exists in this project.
- `scripts/seedJobs.mjs` runs locally in Node with the client SDK and an admin's credentials; it has no elevated privileges.

## 2. Identities and Roles

| Role | How it is determined | Example session |
| --- | --- | --- |
| Visitor | No Firebase Auth session (`user === null`). | Browse vacancies, view a job, open login/register. |
| Applicant | Signed in and `applicants/{uid}` exists, `admins/{uid}` does not. `isAdmin === false`. | Apply once per job, view own applications and own interview details. |
| Admin | Signed in and `admins/{uid}` exists (`isAdmin === true`). If both documents exist, admin wins. | Full `/admin/*` access: manage jobs, applications, shortlisting, interviews and reports. |
| Signed-in but unclassified | Signed in but neither document exists (for example an Auth user created manually without a profile). | Treated as non-admin; `/my-applications` loads an empty list; applying is blocked by the incomplete-profile check in `JobDetails` / `applyForJob`; `/admin/*` redirects to `/admin/login`. |

Role sources of truth:

- **Admin:** existence of the Firestore document `admins/{request.auth.uid}`. This is checked client-side by `loginAdmin` and `AuthContext.fetchUserProfile`, and server-side in rules by `isAdmin()`.
- **Applicant:** existence of `applicants/{request.auth.uid}` (client-side only; Firestore rules key applicant permissions off `request.auth.uid` and ownership fields rather than requiring an applicant document for general reads).
- **Client UI guards** (`ProtectedRoute`, `AdminRoute`) only improve user experience; they are not a security control.

## 3. Registration and Sign-In

### 3.1 Applicant Registration (`/register`)

1. `Register.jsx` validates every field with `validators.js` (name, email, phone, password ≥ 6, confirm password, qualification 1–4, experience 0–50).
2. `useAuth().register(formData)` → `registerApplicant(formData)`:
   - `createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password)` creates the Firebase Auth account and immediately signs it in.
   - `setDoc(doc(db, 'applicants', uid), { fullname, email, phone, qualification, experience, createdAt: serverTimestamp() })`.
   - If the Firestore write fails, the code attempts `deleteUser(credential.user)` (or `signOut(auth)` if deletion fails) and reports an error, so a half-created account does not hold the email hostage.
3. `AuthContext.loadProfile(newUser)` reads `admins/{uid}` and `applicants/{uid}` in parallel and sets the applicant profile.
4. `Register.jsx` navigates to `state.from.pathname` (unless it points into `/admin`) or `/jobs` with a success flash.

Notes:

- Email verification is **not** performed; any syntactically valid email can register.
- Firebase Auth enforces unique emails and its own password policy (minimum 6 characters here; `auth/weak-password` is mapped to "Password is too weak. Use at least 6 characters.").
- `auth/email-already-in-use` is surfaced as "This email address is already registered. Please log in instead.", which confirms whether an email is registered (an accepted, minor enumeration trade-off for usability).

### 3.2 Applicant Login (`/login`)

1. `Login.jsx` validates email format and non-empty password (≥ 6 characters).
2. `loginUser(email, password)` signs in with `signInWithEmailAndPassword` (lower-cased trimmed email).
3. `AuthContext.login` calls `loadProfile`: the same credentials work for admins. If the account has `admins/{uid}`, `result.isAdmin` is `true` and `Login.jsx` redirects to `/admin` with "Admin login successful."; otherwise it redirects to `state.from.pathname` or `/jobs` with "Logged in successfully.".
4. Wrong credentials return one combined message ("Incorrect email or password.") for `auth/user-not-found`, `auth/wrong-password`, `auth/invalid-credential` and `auth/invalid-login-credentials`, avoiding explicit account-existence disclosure on failed login. Repeated attempts are rate-limited by Firebase (`auth/too-many-requests` → "Too many failed attempts. Please wait a moment and try again.").

### 3.3 Admin Login (`/admin/login`)

1. `AdminLogin.jsx` calls `useAuth().loginAdmin(email, password)` → `loginAdmin`:
   - Signs in with `signInWithEmailAndPassword`.
   - Reads `admins/{uid}`.
   - If the document is missing: signs out immediately and throws `Access denied. This account is not an administrator.`.
   - If the Firestore read fails: logs the error, signs out, and throws the mapped Auth/Firestore message.
2. On success `loadProfile` runs and the page navigates to the requested `/admin…` path (`state.from`) or `/admin` with "Admin login successful.".

Consequences:

- An admin can also sign in through the public `/login` page (then redirected to `/admin`). There is no separate credential store; "admin" is purely the presence of the Firestore document.
- A non-admin who tries `/admin/login` with valid applicant credentials is signed out by the failed admin check and sees the access-denied message.
- `/admin/login` has no "already signed in" redirect; visiting it while signed in simply shows the form.

### 3.4 Sign-Out

- **Public layout (`Navbar`):** `handleLogout` calls `useAuth().logout()`, logs errors with `console.error('Logout failed:', error)`, and always navigates to `/` (even if the network sign-out fails).
- **Admin layout:** `AdminLayout.handleLogout` does the same and navigates to `/admin/login` with `replace: true`.
- `AuthContext.logout` waits for `logoutUser()` (`signOut(auth)`), increments `requestRef`, and resets `user`, `profile`, `isAdmin` and `loading`.

## 4. Session Management

| Aspect | Behaviour |
| --- | --- |
| Restore on load | `AuthProvider` subscribes to `onAuthStateChanged(auth, …)` in a `useEffect`; on restore it calls `loadProfile(user)`. Until that finishes, `loading` is `true` and the route guards render a "Checking your session..." / "Checking admin access..." loader. |
| Persistence | Managed entirely by the Firebase JS SDK (default local persistence in the browser); the application does not read or write tokens, cookies or `localStorage` directly. |
| Token refresh | Handled transparently by the Firebase SDK. No custom token code exists. |
| Role refresh | `profile` and `isAdmin` are re-read from Firestore on every page load/session restore, every login/registration, and whenever `onAuthStateChanged` fires. There is no real-time listener on `admins/{uid}` or `applicants/{uid}`; a role change applies on the next reload or re-login. |
| Stale response protection | `requestRef` (incrementing counter) ensures a slower `loadProfile` response cannot overwrite newer state after a fast login, logout or registration. |
| Error states | If the profile fetch fails (network/permission), `AuthContext` logs `'Could not load the user profile:'` and resolves with `profile=null`, `isAdmin=false`, `loading=false`. The user stays authenticated at the Auth level. Pages handle this: admins are redirected away from `/admin/*`; a signed-in user without a profile sees guidance on `JobDetails` and an empty `/my-applications`. |
| Tab synchronisation | Not customized; relies on Firebase Auth's own behaviour across tabs. |
| Session expiry / revocation | Firebase ID tokens expire automatically and refresh; deleting a user or removing `admins/{uid}` takes effect as soon as rules re-evaluate with the current token (IdP-side token revocation is handled by Firebase per its defaults). |

## 5. Client-Side Route Protection

| Guard | Location | Rule | Failure action |
| --- | --- | --- | --- |
| `ProtectedRoute` | `src/components/routes/ProtectedRoute.jsx` | Requires a signed-in, non-admin user; admins are sent to `/admin`. | Visitor → `/login` with `state.from`; admin → `/admin`. |
| `AdminRoute` | `src/components/routes/AdminRoute.jsx` | Requires `user` and `isAdmin === true`. | Anyone else → `/admin/login` with `state.from`. |

These guards are convenience only. Every Firestore request is re-checked by the rules regardless of which page initiated it, and an attacker can bypass the React app entirely.

## 6. Authorization: Firestore Security Rules

The full rules (`firestore.rules`, `rules_version = '2'`):

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function signedIn() { return request.auth != null; }
    function isOwner(uid) { return signedIn() && request.auth.uid == uid; }
    function isAdmin() {
      return signedIn() && exists(/databases/$(database)/documents/admins/$(request.auth.uid));
    }
    function jobOpen(jobId) {
      let job = get(/databases/$(database)/documents/jobs/$(jobId)).data;
      return job.status == 'Open' && request.time < job.deadline;
    }
    function matchesProfile(data) {
      let p = get(/databases/$(database)/documents/applicants/$(request.auth.uid)).data;
      return data.qualificationAtApply == p.qualification && data.experienceAtApply == p.experience;
    }
    match /admins/{uid} {
      allow read: if isOwner(uid);
      allow write: if false;
    }
    match /applicants/{uid} {
      allow read: if isOwner(uid) || isAdmin();
      allow create, update: if isOwner(uid);
    }
    match /jobs/{jobId} {
      allow read: if true;
      allow create, update: if isAdmin();
    }
    match /applications/{appId} {
      allow read: if isAdmin() || (signedIn() && resource.data.applicantId == request.auth.uid);
      allow create: if signedIn()
        && request.resource.data.applicantId == request.auth.uid
        && appId == request.auth.uid + '_' + request.resource.data.jobId
        && request.resource.data.status == 'Pending'
        && jobOpen(request.resource.data.jobId)
        && matchesProfile(request.resource.data)
        && existsAfter(/databases/$(database)/documents/cvs/$(appId));
      allow update: if isAdmin();
    }
    match /cvs/{appId} {
      allow read: if isAdmin();
      allow create: if signedIn()
        && request.resource.data.applicantId == request.auth.uid
        && appId.matches(request.auth.uid + '_.*')
        && request.resource.data.file.size() <= 700 * 1024;
    }
    match /interviews/{appId} {
      allow read: if isAdmin() || (signedIn() && resource.data.applicantId == request.auth.uid);
      allow write: if isAdmin();
    }
  }
}
```

### 6.1 Helpers

| Helper | Meaning | Notes |
| --- | --- | --- |
| `signedIn()` | `request.auth != null`. | — |
| `isOwner(uid)` | Signed in and the Auth UID equals the `{uid}` path segment. | — |
| `isAdmin()` | Signed in and `admins/{auth.uid}` exists. | One `exists()` lookup; admin identity is not a custom claim. |
| `jobOpen(jobId)` | Reads `jobs/{jobId}` and requires `status == 'Open'` **and** `request.time < job.deadline`. | Server-side evaluation of the same rule as `isJobOpen` (client). Missing job, past deadline or non-Open status deny creation. |
| `matchesProfile(data)` | Reads `applicants/{auth.uid}` and requires `qualificationAtApply == qualification` and `experienceAtApply == experience`. | Prevents a client from submitting inflated qualification/experience values different from the stored profile. |

### 6.2 Permission Matrix

| Collection / document | Read | Create | Update | Delete | Notes |
| --- | --- | --- | --- | --- | --- |
| `admins/{uid}` | Owner only (`isOwner(uid)`) | Denied | Denied | Denied | Console-only management. An applicant can read their own (non-existent) path without error, which lets `AuthContext` check both roles in parallel. |
| `applicants/{uid}` | Owner or admin | Owner | Owner | Denied | Admin can read profiles (used by dashboard collection read) but cannot modify them via rules. Field values are not validated by rules. |
| `jobs/{jobId}` | Public (`true`) | Admin | Admin | Denied | All job fields including status are admin-writable with no schema checks. |
| `applications/{appId}` | Admin, or signed-in user whose own `applicantId` equals `resource.data.applicantId` | Signed-in applicant meeting all create conditions | Admin | Denied | Applicant list queries must include `where('applicantId', '==', uid)` or Firestore rejects the whole query. |
| `cvs/{appId}` | Admin only | Signed-in user with `applicantId == auth.uid`, ID matching `auth.uid + '_.*'`, and `file.size() <= 716800` | Denied | Denied | CVs are immutable and invisible to applicants after upload; only admins can download. |
| `interviews/{appId}` | Admin or signed-in user whose own `applicantId` equals `resource.data.applicantId` | Admin | Admin | Denied | `allow write` covers create, update and delete for admins, but no UI performs deletes. |

### 6.3 Application Create Rule (Apply for a Job)

The `allow create` rule on `applications` requires **all** of:

1. `signedIn()` — a valid Firebase ID token.
2. `request.resource.data.applicantId == request.auth.uid` — cannot apply on behalf of another user.
3. `appId == request.auth.uid + '_' + request.resource.data.jobId` — document ID must be the composite `uid_jobId`.
4. `request.resource.data.status == 'Pending'` — cannot self-shortlist or self-employ.
5. `jobOpen(request.resource.data.jobId)` — job exists, status `Open`, and server time is before the deadline.
6. `matchesProfile(request.resource.data)` — qualification/experience snapshots equal the current `applicants/{uid}` values.
7. `existsAfter(.../cvs/$(appId))` — a CV document at `cvs/{uid}_{jobId}` exists after the commit.

Because the client writes both documents in one `writeBatch`, these `after` checks pass only when the application and its CV are committed together. A direct client call creating an application without its CV, with a wrong ID, with a non-`Pending` status, for a closed/expired job, or with inflated scores is rejected.

### 6.4 Other Server-Side Constraints

- CV document creation requires ownership (`applicantId`), the composite ID prefix (`appId.matches(uid + '_.*')`) and the size limit (`700 * 1024` bytes on the `Bytes` value).
- No rule anywhere permits deletion. The only delete in the codebase is `deleteUser` on the Firebase Auth account during failed registration, which is an Auth operation, not a Firestore delete.
- Admins can create arbitrary `jobs`, `interviews` and update any `applications` document. The rules do not constrain the shape of those writes; the UI and services validate before writing, but a custom client using an admin session could bypass those validations.

### 6.5 Query Implications

Firestore evaluates rules per query; a query must be guaranteed to return only documents the user may read.

| Client | Query/read | Rule that allows it |
| --- | --- | --- |
| `AuthContext.fetchUserProfile` | `getDoc(admins/{uid})` | `isOwner(uid)` |
| `AuthContext.fetchUserProfile` | `getDoc(applicants/{uid})` | `isOwner(uid)` or `isAdmin()` |
| `getApplicantApplications(uid)` | `where('applicantId', '==', uid)` on `applications` | Applicant ownership clause (query filter matches the rule condition) |
| `getApplicantInterviews(uid)` | `where('applicantId', '==', uid)` on `interviews` | Applicant ownership clause |
| `getOpenJobs`, `getAllJobs`, `getJobById` | Collection read / document read on `jobs` | Public read |
| `getAllApplications`, `getAllInterviews`, `getRecruitmentReport`, `getDashboardStats`, `getAllInterviews`, `downloadCv` | Full collection reads / document read on `applications`, `interviews`, `cvs`, `applicants` | `isAdmin()` |

Additional notes:

- `cvs` reads and downloads are admin-only; the CV uploader cannot read their CV back through the rules.
- `existsAfter`, `get` and `exists` count against Firestore's per-request document-access limits (10 for single-document requests, 20 for multi-document requests such as batches). The busiest path is the application-apply batch: the `applications` create rule performs `get()` for `jobOpen` and `matchesProfile` plus `existsAfter()` for the CV, and the `cvs` create rule evaluates its own conditions; this stays well within the limits.
- Each `get()`/`exists()` in rules is billable as a document read when evaluated, affecting Spark-plan quota.

## <a id="admin-bootstrap"></a>Admin Bootstrap

There is no UI, script or rule allowing creation of admin documents from the application. An administrator is created manually in the Firebase Console:

1. **Create the login account.** Firebase Console → **Authentication** → **Users** → **Add user**: enter an email and a strong password. (Alternatively, register through the app and then add the admin document. Using a dedicated admin email is recommended.)
2. **Copy the UID.** In the Users list, copy the new user's **User UID**.
3. **Create the role document.** Firebase Console → **Firestore Database** → database **`default`** → collection `admins` → create a document whose **Document ID** is exactly that UID (not an auto-ID). Fields are optional; for a display name add `fullname` (string) or `name` (string), e.g. `fullname: "Recruitment Administrator"`.
4. **Sign in** at `/admin/login` with that email and password (or at `/login`, which also routes admins to `/admin`).
5. **Verify:** the user should land on the Dashboard; a non-admin account should receive "Access denied. This account is not an administrator.".

Related procedures:

- **Multiple admins:** repeat for each admin. All admins have identical powers; there are no admin sub-roles.
- **Removing an admin:** delete the `admins/{uid}` document (immediate loss of admin access at the rules level) and disable or delete the corresponding Auth user to prevent sign-in. The app itself cannot perform either action.
- **Changing the admin name:** edit the document in the console; the top bar re-reads it on the next page load.
- **Seed script:** requires an existing admin email/password via `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`; it checks `admins/{uid}` before writing jobs.
- **Common mistake:** creating the admin document with an auto-generated ID instead of the UID, or in a database other than `default`. Either results in "Access denied" on admin login even though the password is correct.

## 7. What is Enforced Where

| Rule / control | Client (UI + validators + services) | Firestore rules (server) |
| --- | --- | --- |
| Only admins read all applications, interviews, applicants, CVs | Guards and page access | Yes (for Firestore access) |
| Only admins create/update jobs | Admin-only routes and forms | Yes |
| Applicants see only their own applications and interviews | Queries filter by UID | Yes (`resource.data.applicantId`) |
| CV readable only by admins | UI only exposes download on admin Applications page | Yes |
| One application per user per job | Duplicate check via `getApplicantApplicationForJob` before write | Partially: deterministic ID + ID-format check; an overwrite `create` on an existing doc fails the create rule (update rule is admin-only) |
| Application starts as `Pending` | `applyForJob` sets `Pending` | Yes |
| Job must be Open and before deadline to apply | `isJobOpen` check in `applyForJob` and UI | Yes (`jobOpen` with server `request.time`) |
| Qualification/experience snapshot equals profile | Values copied from `profile` | Yes (`matchesProfile`) |
| Applicant/experience must meet job requirements to be shortlisted | `isQualified` in `runShortlisting` and confirmation preview | **No** — admin-only updates are unrestricted |
| Allowed status transitions (`STATUS_TRANSITIONS`, manual options) | `updateApplicationStatus` guard, `scheduleInterview` guard, UI buttons/modals | **No** — any admin can set any status or write interviews directly |
| Shortlisting only after deadline | `runShortlisting` + UI disabled state | **No** |
| Interview date/time/venue valid and status Shortlisted/Invited | `scheduleInterview` checks and `InterviewForm` validators | **No** (interview writes are admin-only but unchecked) |
| CV is PDF ≤ 700 KB, non-empty, `%PDF-` signature | `validateCvFile`, byte size re-check, signature check | Size limit and ownership only; MIME/signature not checked |
| Field lengths / numeric ranges / required fields for users, jobs, interviews | Form validators and `validators.js` | **No** |
| Applicant profile is immutable to admins | No UI for profile editing | Admins cannot update `applicants`; the owner can update their own document with arbitrary data (rules only check ownership) |
| Admin documents cannot be created via the app | No UI | Yes (`write: if false`) |
| Deletion of records | No UI | Denied everywhere |
| Admin identity | `admins/{uid}` existence read in `AuthContext` | `isAdmin()` in rules |

The pattern is deliberate for a Spark-plan SPA: creation rules tighten applicant actions (where the applicant is untrusted relative to the admin), while admin operations rely on role membership plus client-side business logic.

## 8. Data Protection and Privacy

| Data | Stored in | Visible to | Notes |
| --- | --- | --- | --- |
| Applicant name, email, phone, qualification, experience | `applicants/{uid}` and denormalised into `applications` (name, qualification, experience) | The applicant (own document); admins (all) | Personal data; email also exists in Firebase Authentication. Denormalised copies mean deleting a profile does not remove it from applications. |
| Admin email/password | Firebase Authentication only; optional display name in `admins/{uid}` | The admin themselves; project owners in Firebase Console | Passwords are managed by Firebase Auth and never stored by the app. |
| CV file (PDF) and file name | `cvs/{appId}` as Firestore `Bytes` | Admins only | Contains whatever personal data the applicant included. No malformed/malware scanning. |
| Job data | `jobs/{jobId}` | Public | No personal data. |
| Application status, dates, job titles | `applications/{appId}` | The owning applicant, admins | Status visible to the applicant on My Applications. |
| Interview date, time, venue | `interviews/{appId}` | The owning applicant (own document), admins | Only displayed to the applicant when their application is `Invited for Interview`. |
| Auth session | Browser storage managed by Firebase SDK | Browser user | No tokens handled by app code. |

Protection properties and gaps:

- **In transit:** all traffic uses HTTPS/TLS to Firebase services (required by browser platform and Firebase SDK); Hosting serves the app over HTTPS. No custom security headers are configured in `firebase.json`.
- **At rest:** Firebase-managed encryption applies to Authentication and Firestore; the project does not configure customer-managed keys.
- **Access minimisation in rules:** ownership checks prevent applicants from reading other applicants' applications, interviews or CVs. All admin accounts can read all applicant data, CVs and reports.
- **No audit trail:** Firestore does not record who changed a status or job here; there are no audit-log documents.
- **No retention or erasure workflow:** records persist indefinitely unless removed manually in the console. There is no privacy policy text, consent capture (beyond implicit registration), or export function in the app.
- **No CV malware scanning:** PDFs are validated only by extension/MIME/`%PDF-` signature/size and are stored and later downloaded as attachments. Recipients open them locally, where the PDF could contain active content; this is a residual risk inherent to accepting user files without a scanning service.
- **Local/client exposure:** applicant data is held in React state and rendered in the DOM only for authorised views; nothing is written to app-controlled `localStorage`.

## 9. Error Handling and Information Disclosure

- Users only see the friendly strings mapped in `authService`, `jobService`, `applicationService`, `interviewService` and `reportService`. Raw Firebase error codes are not displayed, except when an unexpected error's `message` passes through the mappers' `error?.message || fallback` branch (for example client-side `throw new Error(...)` checks and the specific application batch `permission-denied` message).
- Some messages reveal setup state ("Cloud Firestore is not set up for this project yet…", "Check that the rules are published."). This is intentional troubleshooting guidance, not a secret; the project configuration is discoverable from the public web app regardless.
- `console.error` is used for non-fatal diagnostics (profile load failures, auth-state errors, admin-check failures, logout failures, failed interview lookup cleanup, failed profile compensation). No passwords, tokens or CV contents are logged by application code.
- The message for `auth/email-already-in-use` confirms whether an email has an account. This is a usability trade-off; combined with no email verification or CAPTCHA, it is a minor enumeration vector.
- Firebase configuration values (`apiKey`, `authDomain`, `projectId`, `messagingSenderId`, `appId`) are embedded in the production bundle by design. They are identifiers, not secrets; actual authorisation comes from rules and Auth.

## 10. Secrets and Configuration Handling

| Item | Handling |
| --- | --- |
| `.env` (the five `VITE_FIREBASE_*` values) | Ignored by Git (`.gitignore`); included in the client bundle at build time. |
| `.env.seed` (`SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`) | Ignored by Git; loaded only by `scripts/seedJobs.mjs` via `process.loadEnvFile`; never imported into Vite code. |
| Terminal environment variables | Preferred for seed credentials; take precedence because Node's `--env-file` / `process.loadEnvFile` do not overwrite already-set variables. |
| `.env.example` | Committed template with empty values and comments; contains no real credentials. |
| Project identifiers (`.firebaserc`, project ID in config docs) | Project ID `nimcos-recruitment` is referenced in `.firebaserc`; it is not a secret. |
| Documentation | Uses placeholders only (`admin@example.com`, `<uid>`, `<admin-password>`); no real emails, UIDs, API keys or passwords appear in any `.md` file. |
| API key restrictions | Not configured in the repository. Recommended in the Firebase Console: restrict the browser API key to the Hosting domains and enable only the required Firebase APIs, and keep the list of authorised Auth domains minimal (`localhost`, the Hosting domains). |
| Firebase Console access | Out of band. Treat project owner/editor roles as equivalent to full admin over all data. Enable 2-Step Verification on Google accounts with console access. |

## 11. Threat Model and Residual Risks

| Threat | Current mitigation | Residual risk / recommendation |
| --- | --- | --- |
| Credential guessing / brute force | Firebase Auth rate limiting; minimum password length 6; generic "Incorrect email or password." message | No MFA, no password reset, no email verification, no App Check/CAPTCHA. Weak passwords allowed. Recommend stronger password policy, MFA for admins, and enabling App Check. |
| Privilege escalation by tampering with the client | Admin access requires the `admins/{uid}` Firestore document, checked by `AuthContext` and rules; applicants cannot create admin docs or update applications; create rules force `Pending` and profile match | Admin actions themselves are loosely constrained by rules; a stolen admin session can set any status, create arbitrary jobs/interviews, and read all data. Protect admin accounts strongly. |
| Forging or inflating an application | Create rule requires own UID, composite ID, `Pending`, open job, exact profile match, CV present after batch | No server-side check that the applicant has not already applied beyond path uniqueness and the client duplicate check; direct writes with a new job ID could create standalone CV docs under `cvs/{uid}_...` (harmless orphans, count toward quota). |
| Skipping recruitment stages (self-shortlisting) | Client guards (`STATUS_TRANSITIONS`), service checks | Rules allow any admin update; a custom admin client can bypass `runShortlisting` and `updateApplicationStatus` logic. Strengthen with state-transition rule conditions if admins are not fully trusted. |
| Large or malicious file upload | 700 KB limit enforced in validators, service re-check and rules; PDF extension/MIME/signature checks client-side; CVs only downloadable by admins | No server-side MIME/content verification, no AV scanning, no file-type verification in rules beyond size. Stored in Firestore (1 MiB doc limit). Move to Cloud Storage + scan if requirements demand it. |
| Cross-site scripting (XSS) | React escapes all rendered text; no `dangerouslySetInnerHTML`; CVs are never rendered, only downloaded | No CSP or security headers configured; dependency vulnerabilities would matter. Add `firebase.json` hosting headers (CSP, `X-Content-Type-Options`, `Referrer-Policy`, HSTS) and keep dependencies updated. |
| Unauthorised read of applicant data | Ownership-based read rules; CVs admin-only | Any admin can read everything by design; compromised admin account = full data exposure. No field-level restrictions or encryption beyond Firebase defaults. |
| Enumeration of accounts | Generic login error; however registration reveals `email-already-in-use` | Accepted trade-off; could be reduced with email verification flows (out of scope today). |
| Replay / session hijacking | Firebase ID tokens are short-lived and refreshed; no tokens in URLs or app storage | Relies on browser security and Firebase SDK defaults; no explicit session length controls in the app. |
| Denial of service / quota exhaustion | No app-level defence | Firestore and Auth quotas protect the backend but a Spark-plan project can be exhausted by repeated reads/writes; App Check and quota monitoring are recommended. Public job reads and full-collection admin reads amplify usage. |
| Loss of data | Firebase's managed durability | No backup/export schedule, no soft delete. Configure scheduled exports (requires Blaze for automated exports) or periodic manual exports via the console/gcloud. |
| Stale or orphaned records | UI filtering hides stale interviews when status changes | Orphaned interview documents for Employed/Not Selected applicants remain; editing job titles does not update application snapshots. Clean up or model differently as the system grows. |
| Misconfiguration | Documented deployment and verification steps | Rules must be deployed to database `default` specifically; forgetting to deploy leaves rules unpublished and all writes denied. Use the verification checklist before go-live. |

## 12. Security Checklist for Deployment

- [ ] Firebase Authentication → Sign-in method → **Email/Password** enabled.
- [ ] The Firestore database **`default`** exists (Firestore Native) and has `firestore.rules` published (`npx firebase-tools deploy --only firestore --project nimcos-recruitment`).
- [ ] Rules tested with denied cases (unauthenticated write, applicant reading another applicant's records, oversized CV, applying to closed job, admin check for non-admin).
- [ ] At least one admin user exists (`admins/{uid}` keyed by the Auth UID in database `default`) with a strong, unique password.
- [ ] `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` are never committed; `.env` / `.env.seed` are ignored by Git.
- [ ] Authorised domains in Firebase Auth contain only `localhost`, `nimcos-recruitment.firebaseapp.com`, `nimcos-recruitment.web.app`, and any custom production domain.
- [ ] Browser API key restrictions configured in Google Cloud Console (HTTP referrers for the app's domains; only required APIs enabled).
- [ ] Hosting deployed over HTTPS with SPA rewrite (`firebase.json`); consider adding security headers.
- [ ] Firebase Console access limited to necessary staff with 2-Step Verification enabled.
- [ ] Monitoring/usage alerts reviewed for Authentication and Firestore (Spark quotas and abnormal activity).
- [ ] Backup/export routine defined for Firestore.
- [ ] Known risks in section 11 accepted or scheduled on the hardening roadmap.

## 13. Hardening Roadmap (Prioritised)

1. **Tighten admin update rules:** restrict `applications` updates to valid transitions (for example only admin, status in an allowed set based on `resource.data.status`, and interview creation only for Shortlisted/Invited applications) so business rules are enforced server-side.
2. **Add Cloud Functions/Admin SDK or App Check** if admin actions need stronger assurances (server-side validation, audit logging, transitional constraints). This moves the project beyond Spark for Functions/App Check enforcement.
3. **Email verification and password reset** via Firebase Auth (`sendEmailVerification`, `sendPasswordResetEmail`) and a stronger password policy; consider MFA for admins.
4. **Security headers/CSP** in `firebase.json` Hosting `headers` and dependency monitoring (`npm audit` in CI).
5. **CV storage review:** move CVs to Cloud Storage with server-side content checks and malware scanning if requirements grow; at minimum validate PDF magic bytes in rules if feasible through Rules metadata (not possible for raw bytes content, so prefer Functions/Storage).
6. **Account enumeration reduction:** verify emails before account activation or adjust registration error messaging.
7. **Backups and retention:** automated Firestore exports and a documented data-retention/deletion procedure (including cascading cleanup of `applicants`, `applications`, `cvs`, `interviews` when an Auth user is removed).
8. **Input hardening in rules:** validate job shape, applicant field ranges and interview fields server-side so a custom admin client cannot save invalid data.
9. **Read-cost and quota controls:** pagination, aggregated counters, and App Check to reduce abuse exposure.
