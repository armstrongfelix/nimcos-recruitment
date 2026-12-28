# Testing Documentation

This document records the testing status of the NIMCOS Staff Recruitment Portal, provides a complete manual test plan covering every feature and security rule, and proposes how the project should be automated next. Feature behaviour is described in [FEATURES_AND_FUNCTIONALITIES.md](./FEATURES_AND_FUNCTIONALITIES.md).

## 1. Purpose and Scope

Testing must give confidence that:

- Applicants can register, sign in, browse vacancies, apply with a valid PDF CV, and track status and interview invitations.
- Admins can post, edit and close jobs; review applications; change statuses; run shortlisting after the deadline; schedule/reschedule interviews; and print reports.
- Firestore rules block unauthorised reads and writes even if the UI is bypassed.
- The app behaves correctly across breakpoints and in print.

In scope: all pages, components, services, validators, shortlisting logic, report building, the seed script, Firestore rules and Hosting rewrites. Out of scope: Firebase platform internals, the Firebase Console, email delivery (none exists) and infrastructure that is not part of this repository.

## 2. Current Testing Status

| Check | Status | Evidence / notes |
| --- | --- | --- |
| Automated unit tests | **Not present** | No test files, no test runner in `package.json` |
| Component tests | **Not present** | No React Testing Library / jsdom |
| End-to-end tests | **Not present** | No Playwright / Cypress |
| Security-rules automated tests | **Not present** | No `@firebase/rules-unit-testing` suite |
| Linter | **Not present** | No ESLint config or `lint` script |
| Formatter | **Not present** | No Prettier config |
| Type checker | **Not present** | Project is plain JavaScript; no JSDoc type-checking setup |
| CI pipeline | **Not present** | No `.github/` workflows or other CI configuration |
| Automated accessibility audit | **Not present** | No axe or Lighthouse CI setup |
| Production build | **Used as smoke check** | `npm run build` (Vite 5) completes; catches syntax, unresolved imports and JSX errors |
| Manual functional checks | **Used** | Flows exercised in the browser against the `nimcos-recruitment` Firebase project |
| Firestore rules | **Deployed and exercised** | `firestore.rules` published to database `default`; access checked against the live project |
| Pure-logic review | **Ad hoc** | `buildRecruitmentReport`, `shortlist.js` and `validators.js` are pure functions and were designed to be testable; checks were run manually during development, not captured as tests |

Implication: the manual plan below is currently the only repeatable quality gate. A green `npm run build` does not prove behaviour, and no regression safety net exists for future changes.

## 3. Testable Modules and Suggested Tooling

| Layer | Modules | Suggested automation |
| --- | --- | --- |
| Pure utilities | `src/utils/validators.js`, `src/utils/shortlist.js`, `src/utils/constants.js`, `buildRecruitmentReport` in `src/services/reportService.js` | Vitest unit tests (no browser or network needed) |
| Services | `authService.js`, `jobService.js`, `applicationService.js`, `interviewService.js`, `reportService.js` | Vitest with `firebase/firestore` mocked, or integration tests against the Firebase Emulator Suite |
| Components | `FormInput`, `FileUpload`, `JobCard`, `ApplicationTable`, `Modal`, `StatusBadge`, `InterviewForm`, `JobForm` | Vitest + React Testing Library |
| Pages / flows | Registration, apply, shortlisting, interview scheduling, reports | Playwright or Cypress against emulators |
| Security rules | `firestore.rules` | `@firebase/rules-unit-testing` + Firestore emulator |

The Firestore Emulator Suite is strongly recommended for all automated testing because the rules deny deletes (test data cannot be cleaned up through the app) and because Auth/Firestore emulators are free and isolated from production.

## 4. Test Environment and Data Setup

### 4.1 Environment

- Node.js 20.6 or later (the seed script uses `node --env-file`; Node 20.19+ or 22 LTS recommended) and npm; modern Chrome/Edge and Firefox for cross-browser checks; optionally a second browser profile or private window for concurrent-session checks.
- Use a **dedicated Firebase project** for testing when possible. On the real project, remember that no UI can delete documents; cleanup must be done in the Firebase Console (and deleting an Auth user does not delete their `applicants` document).
- Deploy the current `firestore.rules` before running security tests (see [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md)).

### 4.2 Accounts

Create these accounts through the registration form (admin via Console, see [AUTHENTICATION_AND_SECURITY.md](./AUTHENTICATION_AND_SECURITY.md#admin-bootstrap)):

| Alias | Role | Qualification | Experience | Purpose |
| --- | --- | --- | --- | --- |
| ADMIN | Admin | n/a | n/a | Auth user plus `admins/{uid}` document |
| APP-A | Applicant | SSCE (1) | 0 | Below requirement tests |
| APP-B | Applicant | OND/NCE (2) | 1 | Low qualification |
| APP-C | Applicant | HND/B.Sc (3) | 2 | Exact boundary (meets both) |
| APP-D | Applicant | Postgraduate (4) | 5 | Well above requirements |
| APP-E | Applicant | HND/B.Sc (3) | 0 | Below experience only |
| APP-F | Auth user only | — | — | Auth account with no `applicants` or `admins` document (created in Console) |

For shortlisting, use a job with qualification **HND/B.Sc (3)** and minimum experience **2**.

### 4.3 Files

| File | How to produce | Expected handling |
| --- | --- | --- |
| `cv-valid-small.pdf` | Any real PDF under 100 KB | Accepted |
| `cv-valid-boundary.pdf` | Real PDF padded to exactly 700 KB (716,800 bytes) starting with `%PDF-` | Accepted (limit is inclusive) |
| `cv-too-large.pdf` | Real PDF of 701 KB or more | Rejected: "Your CV must not be larger than 700 KB." |
| `cv-fake.pdf` | Plain text or image renamed with `.pdf` | Passes picker check; rejected on submit: "The selected file is not a valid PDF document." |
| `cv-empty.pdf` | Zero-byte `.pdf` file | Rejected: "The selected CV file is empty." |
| `cv-image.png` | PNG file | Rejected by the file picker logic: "Only PDF files are accepted. Select a file that ends with .pdf." |

### 4.4 Resetting Between Runs

- Applications and CVs cannot be deleted through the app (rules deny deletes). Delete test documents in the Firebase Console or, ideally, run destructive tests against emulators/emulator data that can be discarded.
- To re-test shortlisting, create fresh test jobs with deadlines that have already passed (edit mode allows past deadlines) or create jobs dated in the past directly in the Console.
- To test "deadline passed" without waiting, edit a job in the Console to a past deadline (or edit via the app after its deadline passes).

## 5. Manual Test Plan

Priority: **P1** = must pass before any release; **P2** = important behaviour or edge case; **P3** = documented limitation or convenience check.

### 5.1 Smoke and Routing

| ID | Pri | Steps | Expected result |
| --- | --- | --- | --- |
| SMK-01 | P1 | Open `/` as a visitor. | Hero, three "How it works" steps, latest open vacancies (up to 3, newest first), buttons View Open Vacancies, Create Account, Login. |
| SMK-02 | P1 | Sign in as applicant, open `/`; sign in as admin, open `/`. | Applicant sees My Applications instead of guest buttons; admin sees Admin Dashboard. |
| SMK-03 | P1 | Visit `/this-does-not-exist`. | "Page Not Found" with Back to Home inside the public layout. |
| SMK-04 | P2 | Visit `/admin/this-does-not-exist` as an admin. | "Page Not Found" inside the public layout (unknown admin paths fall through to the public catch-all). |
| SMK-05 | P1 | While signed out, open `/my-applications`. | Redirect to `/login`; after signing in as an applicant, land on `/my-applications`. |
| SMK-06 | P1 | While signed out, open `/admin/applications`. | Redirect to `/admin/login`; after admin sign-in, land on `/admin/applications`. |
| SMK-07 | P2 | As applicant, open `/admin`; as admin, open `/my-applications`. | Applicant is sent to `/admin/login`; admin is sent to `/admin`. |
| SMK-08 | P2 | Open `/jobs/{valid-id}` directly in a new tab (deep link). | Page loads (Hosting rewrite to `index.html`); job data displays. |
| SMK-09 | P2 | Reload the page while signed in as applicant and as admin. | Session is restored; guarded pages do not flash-redirect; loader shows while checking. |
| SMK-10 | P2 | Navigate around using browser Back/Forward. | Routes render correctly; no stale flash messages or stuck modals. |
| SMK-11 | P3 | Open `/admin/login` while signed in as admin. | Admin login form still renders (page does not auto-redirect); submitting valid admin credentials lands on `/admin`. |

### 5.2 Registration

| ID | Pri | Steps | Expected result |
| --- | --- | --- | --- |
| REG-01 | P1 | Open `/register`, submit with every field empty. | Inline errors for Full Name, Email, Phone, Password, Confirm Password, Qualification, Experience; no network call. |
| REG-02 | P2 | Enter full name "Al" (2 chars), blur. | "Full name must be at least 3 characters." Clears once a valid name is typed. |
| REG-03 | P2 | Enter emails `abc`, `a@b`, `a b@c.com`. | "Enter a valid email address (for example name@example.com)." |
| REG-04 | P2 | Enter phone values one at a time: `123456` (6 digits), `1234567890123456` (16 digits), `0803 123 4567`, `+234-803-123-4567`, `abc12345`. | 6-digit and 16-digit values and `abc12345` rejected ("Enter a valid phone number (7 to 15 digits)."); spaced and hyphenated values accepted because spaces, brackets and hyphens are stripped before checking. |
| REG-05 | P2 | Enter a 5-character password. | "Password must be at least 6 characters." Hint "At least 6 characters." is visible before typing. |
| REG-06 | P2 | Enter password `secret1`, confirmation `secret2`, blur; then change password to `secret2`. | Error "Passwords do not match."; confirm error updates live when the password field changes to match. |
| REG-07 | P2 | Enter experience `-1`, `51`, `2.5`, blank. | Errors: between 0 and 50 / whole number / required respectively. |
| REG-08 | P1 | Complete the form with a new email, qualification HND/B.Sc, experience 2. | Button shows "Creating account..."; success navigates to `/jobs` with flash "Account created successfully. Welcome to NIMCOS!"; navbar shows name and Logout. |
| REG-09 | P1 | In Firebase Console, open `applicants/{uid}` for the new user. | Document has lowercase email, `fullname`, `phone`, numeric `qualification` (3), numeric `experience` (2), `role: 'applicant'`, `createdAt` timestamp. Auth user exists with matching UID. |
| REG-10 | P1 | Register again with the same email. | Form-level error (Firebase "email already in use" message); no new `applicants` document; user stays signed out. |
| REG-11 | P2 | From `/jobs/{id}` as visitor click Login to Apply, then follow "Create an account", register. | After registration the user lands back on `/jobs/{id}` with flash, not `/jobs`. |
| REG-12 | P2 | Visit `/register` with `state.from = /admin/applications` (arrive via `/admin` guard while signed out, then switch to registration). | After registration the destination is `/jobs` (admin paths are never used as a post-registration destination). |
| REG-13 | P2 | Register with email typed in mixed case (e.g. `User@Example.COM`); sign in later with lowercase email. | Auth treats emails case-insensitively; stored `applicants.email` is lowercase. |
| REG-14 | P3 | Force the `applicants` write to fail (for example temporarily unpublished rules) during registration. | Error alert shows; the Auth user is removed or signed out so the email can be reused; no half-created profile remains (verify in Console). |

### 5.3 Authentication and Session

| ID | Pri | Steps | Expected result |
| --- | --- | --- | --- |
| AUTH-01 | P1 | On `/login`, submit empty form; then invalid email; then 5-character password. | Field-level validation errors as in registration; no request sent. |
| AUTH-02 | P1 | Sign in with a valid applicant email and password. | Button "Logging in..."; navigate to `/jobs` with flash "Logged in successfully."; navbar shows applicant name and Logout. |
| AUTH-03 | P1 | Sign in with ADMIN credentials on `/login`. | Navigated to `/admin` with flash "Admin login successful." |
| AUTH-04 | P1 | Enter a wrong password. | Alert "Incorrect email or password." (or the mapped Firebase message); password field remains usable. |
| AUTH-05 | P2 | Attempt sign-in many times quickly. | Rate-limit message "Too many failed attempts. Wait a moment and try again." appears when Firebase throttles. |
| AUTH-06 | P1 | On `/admin/login`, sign in with an applicant (non-admin) account. | Alert "Access denied. This account is not an administrator."; the session is signed out; user is not redirected to `/admin`. |
| AUTH-07 | P1 | On `/admin/login`, sign in with ADMIN credentials. | Navigated to `/admin` (or the deep-linked admin page) with flash "Admin login successful."; sidebar and "Administration" top bar visible. |
| AUTH-08 | P1 | On `/admin/login`, use wrong credentials. | Error message shown ("Incorrect email or password."); no redirect. |
| AUTH-09 | P1 | Click Logout in the public navbar and in the admin top bar. | Signed out; redirected to `/login` (applicant/public) or `/admin/login` (admin); guarded pages are no longer accessible; Back button does not restore protected content. |
| AUTH-10 | P2 | Sign in as APP-F (Auth user with no profile document). | Public pages work; `/my-applications` loads and shows the empty state; Job Details shows the profile-missing warning instead of the apply form; admin pages are denied. |
| AUTH-11 | P2 | Go offline (browser network throttling/offline), submit login. | Alert "Network error. Check your internet connection and try again." (or the browser's offline error message); form recovers when back online. |
| AUTH-12 | P3 | Look for password-reset controls on `/login` and `/admin/login`. | None exist (documented limitation); Firebase Console can generate a reset email manually. |

### 5.4 Vacancies and Job Details

| ID | Pri | Steps | Expected result |
| --- | --- | --- | --- |
| JOB-01 | P1 | Open `/jobs` with several seeded jobs, at least one Closed and one with a past deadline. | Only jobs with status Open and a future deadline are listed; Closed and expired jobs are hidden; order is newest `postedDate` first. |
| JOB-02 | P2 | Type a title fragment in any case (e.g. "ACCO"). | Case-insensitive substring filter updates the list live; summary reads "Showing X of Y open vacancy/vacancies." |
| JOB-03 | P2 | Choose a department in the dropdown. | Only jobs of that exact department are shown; departments list is sorted and built from open jobs only. |
| JOB-04 | P2 | Combine a search term and department; then click Clear Filters. | Filters combine with AND; Clear Filters resets search, department and shows the full list. |
| JOB-05 | P2 | Search for text matching nothing. | "No vacancies match your search" empty state with Clear Filters button; summary shows Showing 0 of Y. |
| JOB-06 | P2 | With no open jobs, open `/jobs`. | "No open vacancies at the moment" empty state; search bar is not rendered. |
| JOB-07 | P1 | Open a job card / View Details for an open job. | Department, title, posted date, Open badge, description, Requirements (qualification label, minimum experience, formatted deadline) and the correct application panel for the viewer. |
| JOB-08 | P2 | Open Job Details for a job whose status is Open but deadline has passed; then one with status Closed. | Both show the Closed badge and a closed/deadline-passed warning instead of the apply form. |
| JOB-09 | P2 | Visit `/jobs/unknown-id` or a job ID that was deleted in the Console. | "Vacancy not found" empty state with Back to Vacancies. |
| JOB-10 | P3 | Open a job with no `postedDate` yet (freshly created via seed with explicit date is not affected; simulate missing field in Console). | Posted date falls back to "Recently posted"; no crash. |
| JOB-11 | P2 | As visitor on Job Details, click Login to Apply; sign in; repeat with Create Applicant Account and register. | Both return to the same `/jobs/{id}` after authentication. |

### 5.5 Applying for a Job

| ID | Pri | Steps | Expected result |
| --- | --- | --- | --- |
| APP-01 | P1 | As signed-in applicant with profile, open an open job. | Application panel shows the CV upload, hint "Accepted format: PDF only. Maximum size: 700 KB.", profile summary (qualification label and years), and Submit Application. |
| APP-02 | P1 | Submit without choosing a file. | "Select your CV file to upload." under the picker; no upload starts. |
| APP-03 | P2 | Choose `cv-image.png` (or set the picker to show non-PDF). | "Only PDF files are accepted. Select a file that ends with .pdf." |
| APP-04 | P2 | Choose `cv-too-large.pdf`. | Error "Your CV must not be larger than 700 KB." shown immediately; Remove file button available. |
| APP-05 | P2 | Choose `cv-empty.pdf`. | "The selected CV file is empty." |
| APP-06 | P2 | Choose `cv-fake.pdf` (text content named `.pdf`) and submit. | Passes picker validation, then submit fails with form alert "The selected file is not a valid PDF document."; button returns to Submit Application; no documents written. |
| APP-07 | P2 | Choose `cv-valid-small.pdf`, then click Remove file. | File name/size disappear, hint returns, submission without a file is blocked again. |
| APP-08 | P1 | Choose `cv-valid-small.pdf` and submit. | Button shows "Submitting Application..."; panel switches to "You have already applied for this vacancy" with Current status Pending and View My Applications. |
| APP-09 | P1 | Inspect Firestore after APP-08. | `applications/{uid}_{jobId}` exists with applicantId, jobId, applicantName, jobTitle, numeric qualificationAtApply/experienceAtApply equal to profile, status Pending, server `dateApplied`; `cvs/{uid}_{jobId}` exists with applicantId, fileName, `file` Bytes and `size`. |
| APP-10 | P1 | Reload Job Details after applying. | Check loader resolves to the already-applied state; the confirmation now includes the applied date. |
| APP-11 | P1 | Try to apply again through the UI. | No apply form is shown; nothing can be submitted. |
| APP-12 | P2 | As APP-A (below requirement) apply to any open job. | Allowed — eligibility is not checked when applying; the candidate is only filtered later by shortlisting. |
| APP-13 | P2 | Open two tabs on the same open job as the same applicant, submit in both (different valid files). | First succeeds; second fails with the permission-denied guidance message (or "already applied"); `cvs` document is not overwritten. |
| APP-14 | P2 | As admin, open Job Details. | Application panel shows the admin notice instead of a form; no apply action. |
| APP-15 | P2 | Submit with the deadline passing between page load and submit (or job closed in another session). | Error alert "Your application could not be submitted. The vacancy may have closed..." (or service message); no documents written. |
| APP-16 | P2 | Inspect storage after a successful application. | `cvs` document size stays within Firestore limits; CV is Bytes, not Base64 string; the download works when admin clicks Download CV. |
| APP-17 | P3 | Go offline and submit a valid application. | Network error message; button becomes active again; no partial application in Console. |

### 5.6 My Applications

| ID | Pri | Steps | Expected result |
| --- | --- | --- | --- |
| MYA-01 | P1 | As a new applicant with no applications, open `/my-applications`. | Empty state "No applications yet" style with View Open Vacancies. |
| MYA-02 | P1 | Apply to two jobs, then open `/my-applications`. | Two cards newest first; each shows job title, status badge Pending, applied date, qualification label, experience, View Job Details. |
| MYA-03 | P2 | As admin change one application through the lifecycle and revisit My Applications after each step. | Badge reflects Pending → Shortlisted → Invited for Interview → Employed (or Not Selected); no manual refresh control on the page (re-enter to reload). |
| MYA-04 | P1 | Have admin schedule an interview for an Invited application; view My Applications as the applicant. | Interview Invitation box shows Date, Time in 12-hour format (e.g. 2:05 PM), Venue. |
| MYA-05 | P2 | Mark the Invited application Not Selected or Employed, then view My Applications. | Interview box is hidden (it is only shown while status is Invited for Interview). |
| MYA-06 | P2 | Click View Job Details on a card. | Navigates to `/jobs/{jobId}`; job displays correctly even if now closed. |
| MYA-07 | P2 | Load My Applications offline. | Error alert with Try Again; retry works when online. |
| MYA-08 | P3 | If interview read fails (e.g. temporarily deny reads) but applications load. | Applications still render without interview boxes (non-fatal interview fetch). |

### 5.7 Admin Job Management

| ID | Pri | Steps | Expected result |
| --- | --- | --- | --- |
| ADMJ-01 | P1 | As admin open `/admin`. | Dashboard stat cards, Quick Actions, admin shell with sidebar links; if data exists, quick actions Post New Job, Review Applications, Manage Interviews, View Reports. |
| ADMJ-02 | P2 | With a fresh empty project open `/admin`. | Stats are zero; empty state with Post a Job; no Quick Actions panel. |
| ADMJ-03 | P2 | Click Refresh on Dashboard. | Reads re-run; button shows busy state; flash-free loader/error handling works. |
| ADMJ-04 | P1 | Open `/admin/jobs/new`, submit empty. | Errors for Job Title, Department, Job Description, Required Qualification, Minimum Experience, Application Deadline; Job Status defaults to Open. |
| ADMJ-05 | P2 | Enter title 2 and 101 chars, department 1 and 81 chars, description 19 and 5001 chars, min experience 51 and 1.5, deadline yesterday. | Corresponding messages: at least 3 / not exceed 100; at least 2 / not exceed 80; at least 20 / not exceed 5000; between 0 and 50 / whole number; "The deadline cannot be in the past." |
| ADMJ-06 | P2 | Set deadline to today's date and fill all fields validly; submit. | Accepted; `deadline` stored at 23:59:59.999 local time on today's date. |
| ADMJ-07 | P1 | Create a valid Open job. | Button "Saving..." → navigate to `/admin/jobs` with flash "Job posted successfully."; job is first in the list (newest postedDate); appears on `/jobs` and Home if within the latest 3; `postedDate` is a server timestamp. |
| ADMJ-08 | P2 | Create a valid job with status Closed. | Succeeds; appears in Manage Jobs with Closed badge; hidden from `/jobs`. |
| ADMJ-09 | P1 | Click Edit on a job, change title/department/description/qualification/experience/deadline/status, submit. | Form prefilled; button "Save Changes"; flash "Job updated successfully."; changes visible in admin and public lists; `postedDate` unchanged. |
| ADMJ-10 | P2 | Edit an existing job whose deadline is in the past, change only the title, submit. | Accepted (past deadline allowed in edit mode); no deadline validation error. |
| ADMJ-11 | P1 | Edit a Closed job with a future deadline and set status Open; save. | Job becomes open and reappears in `/jobs`. |
| ADMJ-12 | P1 | Click Close on an Open job. | Confirmation modal "Close this job?" with title, explanation and reopen note; Cancel closes without changes. |
| ADMJ-13 | P1 | Confirm closing with "Yes, Close Job". | Button shows "Closing..."; modal closes; success banner `"<title>" has been closed and no longer accepts applications.`; card badge changes to Closed; Close button disappears; job hidden from `/jobs`; applying fails. |
| ADMJ-14 | P2 | Close a Closed job programmatically or induce failure (e.g. offline). | Error appears inside the modal; modal stays open; card remains Open. |
| ADMJ-15 | P2 | From Manage Jobs click View Details. | Opens `/jobs/{id}` publicly with the Closed/Open state correct. |
| ADMJ-16 | P2 | Visit `/admin/jobs/unknown-id/edit`. | Error alert with Back to Manage Jobs; no crash. |

### 5.8 Admin Applications, Status Changes and Shortlisting

Use a dedicated job ("TEST-JOB") and applications from APP-A..E; change test job deadlines in the Console as needed.

| ID | Pri | Steps | Expected result |
| --- | --- | --- | --- |
| ADMA-01 | P1 | Open `/admin/applications` with several applications. | Rows newest first with applicant, job, qualification label, experience, applied date, status badge and action buttons per status; summary shows count. |
| ADMA-02 | P2 | Filter by job; then by status; then combine; then Clear Filters. | Rows and summary update to the intersection; Clear Filters resets both; job dropdown includes all jobs. |
| ADMA-03 | P2 | Filter to a combination with no matches; and open the page with zero applications. | "No applications match..." empty state vs "No applications yet" empty state (as applicable). |
| ADMA-04 | P2 | Resize to ≤760 px. | Table is replaced by application cards with the same info and actions; no horizontal overflow. At ≥761 px the table shows inside a horizontally scrollable wrapper if needed. |
| ADMA-05 | P1 | Click Download CV on a row with a CV. | Browser downloads a PDF named after the stored fileName (sanitised, ending `.pdf`); success banner with the file name; PDF opens and matches the uploaded file. |
| ADMA-06 | P2 | Attempt Download CV for an application whose CV document is missing (delete in Console). | Error banner "The CV for this application could not be found."; page stays usable. |
| ADMA-07 | P1 | Check action buttons on Pending. | Download CV, Shortlist, Not Selected only. |
| ADMA-08 | P1 | Click Shortlist on a Pending row, confirm. | Modal names applicant and job, states Pending → Shortlisted; after confirm row updates in place, success message, buttons become Download CV and Schedule Interview. |
| ADMA-09 | P1 | Cancel a status confirmation modal. | No change saved. |
| ADMA-10 | P1 | On a Pending row click Not Selected, confirm in danger-styled modal. | Warning that the change is final; after confirm status Not Selected; only Download CV remains (terminal). |
| ADMA-11 | P1 | Check actions for each status. | Shortlisted: Download CV + Schedule Interview; Invited for Interview: Download CV, Mark Employed, Not Selected; Employed: Download CV; Not Selected: Download CV. No manual button produces Invited for Interview. |
| ADMA-12 | P1 | On an Invited row choose Mark Employed and confirm. | Status becomes Employed; actions reduce to Download CV. |
| ADMA-13 | P1 | On an Invited row choose Not Selected and confirm. | Status becomes Not Selected; applicant no longer sees an interview box; interview document remains in Firestore but drops out of Interviews page and Reports (documented dangling record). |
| ADMA-14 | P2 | Select a job in the Automatic Shortlisting panel whose deadline is in the future (open or closed). | Status line says shortlisting can only run after the deadline; Run Shortlisting disabled. |
| ADMA-15 | P2 | Select a job whose deadline has passed but has no Pending applications. | Button disabled with explanation that there is nothing to review. |
| ADMA-16 | P1 | Select a job whose deadline has passed with Pending applications from APP-A..E; click Run Shortlisting. | Confirmation modal lists job title, required qualification, minimum experience, passed deadline, pending count and the rule explanation. |
| ADMA-17 | P1 | Confirm shortlisting for TEST-JOB (required HND/B.Sc=3, min experience 2). | Success message "Shortlisting complete for "TEST-JOB": X shortlisted and Y not selected."; APP-C (3,2) and APP-D (4,5) → Shortlisted; APP-B (2,1), APP-E (3,0), APP-A (1,0) → Not Selected; rows update in place; counts match. |
| ADMA-18 | P2 | Before running, move one applicant to Shortlisted manually; then run shortlisting. | Only Pending applications for that job are evaluated; the already-Shortlisted application is untouched and is not counted in the "X shortlisted" message; remaining Pending rows are classified normally. |
| ADMA-19 | P2 | After a successful run, reselect the same job. | Pending count is 0; Run Shortlisting disabled. |
| ADMA-20 | P2 | Run shortlisting on a job with more than 500 pending applications (seed via Console if needed). | Writes proceed in groups of 500; all Pending applications become Shortlisted or Not Selected; message counts are correct. (Simulate failure between groups if possible: earlier groups stay updated — known limitation.) |
| ADMA-21 | P2 | Check the Attendance/Refresh behaviour: change an application status in another browser, click Refresh on Applications. | Fresh data is loaded, including job status labels. |
| ADMA-22 | P2 | Click Schedule Interview on a Shortlisted row. | Navigates to `/admin/interviews?application={id}` and opens the Schedule Interview modal prefilled with that applicant; closing the modal removes the query parameter (no reopen on refresh). |
| ADMA-23 | P3 | Try `updateApplicationStatus` semantics via stale UI (e.g. two admins: one changes status, the other still sees old buttons and clicks). | The service re-checks `getManualStatusOptions` against the passed current status; Firestore rules allow the admin write, so the last write wins — documented limitation of stale local state. |

### 5.9 Admin Interviews

| ID | Pri | Steps | Expected result |
| --- | --- | --- | --- |
| INT-01 | P1 | Open `/admin/interviews` with Shortlisted applications and one scheduled interview. | Shortlisted Applicants Awaiting Interview shows distinct Shortlisted applications; Scheduled Interviews shows only Invited applications with an interview, sorted by date/time ascending; badges show counts. |
| INT-02 | P2 | Schedule an interview, then change that application to Not Selected or Employed. | The interview disappears from both tables (Scheduled table requires status Invited for Interview). |
| INT-03 | P1 | Click Schedule Interview, submit empty. | Field errors for date, time, venue. |
| INT-04 | P2 | Enter yesterday's date, an invalid time (e.g. 25:00 or blank), venue "AB" and a 201-character venue. | "Interview date cannot be in the past."; "Enter a valid interview time (for example 09:30)."; "Venue must be at least 3 characters."; "Venue must not exceed 200 characters." |
| INT-05 | P2 | Enter today's date and a valid time/venue; submit. | Accepted (today is allowed); date input has min = today. |
| INT-06 | P1 | Submit a valid schedule (e.g. 09:30, "NIMCOS Conference Room, Abuja"). | Button "Schedule Interview" → "Saving..."; modal closes; success message with date, time and venue; row moves from Awaiting Interview to Scheduled Interviews with 12-hour time; `interviews/{applicationId}` contains applicantId, Timestamp date, `HH:MM` time, trimmed venue; application status becomes Invited for Interview in the same commit. |
| INT-07 | P1 | Click Reschedule on a scheduled interview; change all fields; save. | Modal title/button "Save New Interview Details"; success message "Interview rescheduled..."; `interviews/{applicationId}` is overwritten (no duplicate document); status stays Invited for Interview; applicant's My Applications shows the new details. |
| INT-08 | P1 | Deep-link `/admin/interviews?application={id}` for a Shortlisted application; close without saving; refresh. | Schedule modal opens; Cancel closes; query param removed; refresh does not reopen modal. |
| INT-09 | P2 | Deep-link with an application that is Invited and has an interview; and with an application in Pending/Employed/Not Selected; and with an unknown id. | Invited opens the reschedule modal; other statuses and unknown id just load the page without a modal and without errors. |
| INT-10 | P2 | Try to save with the job/session offline. | Error inside the modal alert; modal remains open; button re-enabled; neither interview nor status changed. |
| INT-11 | P2 | Schedule two interviews with the same date/time and one with an earlier date; check ordering. | Sorted by date then time then applicant name; equal date/time tie-break alphabetical. |
| INT-12 | P3 | After scheduling, move the application to Not Selected then try to reschedule it via a stale deep link. | Service rejects: "Only Shortlisted applications can be scheduled for an interview." (because the application is no longer Shortlisted or Invited). |
| INT-13 | P3 | Look for a cancel/delete interview action. | None exists (documented limitation). |

### 5.10 Admin Reports and Printing

Setup: jobs with applications in every status, including at least one job with no applications; interviews for at least one Invited application and one dangling interview (from an application moved to Not Selected).

| ID | Pri | Steps | Expected result |
| --- | --- | --- | --- |
| REP-01 | P1 | Open `/admin/reports`. | Meta line shows Generated date/time, Jobs, Total applications, Shortlisted candidates, Interviews scheduled; three tables render. |
| REP-02 | P1 | Table 1. Applications by Job and Status. | One row per job (newest first), including jobs with zero applications; counts per status match Firestore; Total equals the row sum. Jobs with no applications show zeros. |
| REP-03 | P1 | Table 2. Shortlisted Candidates. | Contains exactly applications in Shortlisted, Invited for Interview and Employed; excludes Pending and Not Selected; sorted by job title then applicant name; columns Applicant, Job, Qualification, Experience, Status. |
| REP-04 | P1 | Table 3. Interview Schedule. | Contains only interviews whose application is currently Invited for Interview (the dangling interview is excluded); sorted by date/time then applicant; shows 12-hour time and venue or "Not available". |
| REP-05 | P2 | Click Refresh. | Data re-read; generated timestamp updates; loader shows; counts reflect changes made since page load. |
| REP-06 | P2 | Open Reports with no jobs/applications/interviews. | Zero totals; each table shows its per-table empty message; no crash. |
| REP-07 | P2 | Load Reports offline, then retry. | Error alert with Try Again; retry succeeds when online. |
| REP-08 | P1 | Click Print Report and inspect the print preview. | App chrome (admin sidebar/topbar, buttons, no-print elements) hidden; print-only heading "NIMCOS Staff Recruitment Report" + society name visible; tables fit width with wrapped headers; badges render black/white with visible borders; rows/panels avoid page breaks; the report can be saved as PDF. |
| REP-09 | P2 | Cancel the browser print dialog. | Page returns to normal screen view unchanged. |
| REP-10 | P3 | Print with a very long report spanning multiple pages. | Repeating header rule is not applied; table headers may not repeat on later pages (known limitation); no horizontal clipping. |

### 5.11 Seed Script

| ID | Pri | Steps | Expected result |
| --- | --- | --- | --- |
| SEED-01 | P2 | Run `npm run seed` with missing `VITE_FIREBASE_*` variables. | Exits with a message listing missing Firebase settings; no changes. |
| SEED-02 | P2 | Run with `.env` present but no `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`. | Prints both setup options (PowerShell, macOS/Linux, Command Prompt, `.env.seed`) and exits non-zero. |
| SEED-03 | P2 | Run with wrong admin credentials; then with a non-admin account's credentials. | Wrong credentials: "Incorrect admin email or password."; non-admin: "… is not an administrator: Firestore has no admins/{uid} document."; no jobs written; signed out. |
| SEED-04 | P1 | Run with valid admin credentials; then run again unchanged. | First run creates 7 jobs (6 Open with deadlines +10..+28 days, 1 Closed with a past deadline) and reports created/skipped counts; second run reports 0 created, 7 skipped; titles match case-insensitively; sign-out happens in both cases. |
| SEED-05 | P2 | After seeding, open `/jobs` and `/admin/jobs`. | Six Open jobs appear publicly ordered by postedDate (most recent first, staggered 1–6 days ago); the Closed "Records Officer" job appears only in admin. |
| SEED-06 | P2 | Create a job titled "accountant" manually, then rerun the seed. | Seed skips "Accountant" (case-insensitive title match) and creates the other missing titles. |

### 5.12 Security Rules

Run these checks with the deployed rules using the Firebase Console Rules Playground and a temporary Node script (not committed) signed in as the relevant test account where a specific UID is needed. Expected denials surface as `permission-denied`.

| ID | Pri | As | Action | Expected |
| --- | --- | --- | --- | --- |
| SEC-01 | P1 | Signed out | Read `jobs`; read `applicants`; read `applications`; read `cvs`; read `interviews` | Jobs read allowed; all others denied. |
| SEC-02 | P1 | Signed out | Create documents in `applicants`, `applications`, `cvs`, `interviews`, `jobs`, `admins` | All denied. |
| SEC-03 | P1 | Applicant | Read own `applicants/{uid}` / update own `applicants/{uid}` | Allowed. Read another applicant's document or update another's → denied. |
| SEC-04 | P1 | Applicant | Create own `applicants/{uid}` with `role:'admin'` or arbitrary fields | Allowed by rules (no field schema); the app never does this; note as a rules gap to close. |
| SEC-05 | P1 | Applicant | Read `applications` where `applicantId == own uid`; read another applicant's application; read without query as admin list | Own query allowed; others denied. |
| SEC-06 | P1 | Applicant | Update own application status, delete own application, update or delete any CV, read own CV | All denied. |
| SEC-07 | P1 | Applicant | Create `applications/{uid}_{otherJobId}` where job is Closed or deadline passed | Denied. |
| SEC-08 | P1 | Applicant | Create application with `applicantId` different from UID, wrong document ID format, status other than Pending, or tampered qualification/experience that does not match profile | Denied. |
| SEC-09 | P1 | Applicant | Create a valid application in one batch without the matching `cvs/{uid}_{jobId}`; then with it | Without CV document denied (existsAfter check); with matching CV allowed. |
| SEC-10 | P1 | Applicant | Create `cvs` document larger than 700 KB or under an ID not matching `uid_.*` or with wrong applicantId | Denied. |
| SEC-11 | P1 | Applicant | Create a valid interview document, read all interviews, update own interview | Denied. |
| SEC-12 | P1 | Applicant | Create, update or close a job; create/update an interview; update an application | Denied. |
| SEC-13 | P1 | Admin | Read all collections; create/update job; update application status; write interview; read CV | Allowed. |
| SEC-14 | P1 | Admin | Delete a job, application, CV, applicant, interview or admin document | Denied (no delete rules). |
| SEC-15 | P1 | Applicant with doc in `applicants` only | Attempt admin operations | Denied (isAdmin checks `admins/{uid}`). |
| SEC-16 | P2 | Admin | Create an `admins` document; update an `admins` document | Denied (admins are read-only; provisioned only in Console). |
| SEC-17 | P1 | Any signed-in user | Query `applications` without an `applicantId == own uid` filter; query `interviews` without `applicantId` filter | Denied by rules (query must be provably safe). |
| SEC-18 | P2 | Admin | Change an application status directly from Pending to Employed via SDK/script | Allowed by rules (admin updates are not status-constrained) — documented gap; transitions are only enforced by the app. |

### 5.13 Responsive, Accessibility, Print and Cross-Browser

| ID | Pri | Steps | Expected result |
| --- | --- | --- | --- |
| UX-01 | P2 | Check public pages at 360, 768, 1024 and 1440 px widths. | No horizontal scrolling of the page; card grids collapse; hero and footer stack at their breakpoints; text remains readable. |
| UX-02 | P2 | Check admin pages at 360, 760, 800, 960, 961, 1024, 1440 px. | Sidebar is off-canvas ≤960 px and static ≥961 px; overlay closes the drawer; Applications shows cards ≤760 px and table above; topbar stays sticky. |
| UX-03 | P2 | On a phone width, open the public hamburger menu and navigate to another page. | Menu closes on navigation; body scroll is usable after closing. |
| UX-04 | P2 | Keyboard-only pass over registration, login, apply, and admin modals: Tab, Shift+Tab, Enter, Space, Esc. | All controls focusable and operable in visual order; visible focus outline; modal closes on Esc and backdrop click; focus is not trapped inside the modal and is not restored to the trigger (documented gaps). |
| UX-05 | P2 | Zoom browser to 200% on key pages. | Content reflows without loss of function; no clipped form buttons. |
| UX-06 | P3 | Run a screen reader quickly over forms, alerts and loaders. | Labels are announced; errors use role alert; aria-invalid/aria-describedby link errors to fields; buttons announce busy text changes. |
| UX-07 | P2 | Repeat P1 flows in Firefox and Edge (and Safari if available). | Same behaviour; date/time inputs and PDF downloads work. |
| UX-08 | P3 | Enable reduced motion at the OS/browser level. | No motion-specific handling exists (only minor transitions); nothing breaks. |
| UX-09 | P2 | Press browser Back after login/logout and after status-changing modals. | No return to protected content after logout; no resubmission prompts observed for GET-based pages. |
| UX-10 | P3 | Check colour contrast of status badges and muted text with a contrast checker. | Primary text passes AA; badge and hint colours should be verified against the token values and adjusted if borderline. |

## 6. Traceability Summary

| Requirement area | Test sections | Security rule references |
| --- | --- | --- |
| Registration and profile | REG-01..14, AUTH-02 | `applicants` create/update rules; `matchesProfile` |
| Authentication and roles | AUTH-01..12, SMK-05..07 | `isAdmin()` on admin collections |
| Vacancy discovery | JOB-01..11 | Public `jobs` read |
| Application + CV | APP-01..17, SEC-07..10 | `applications` create, `cvs` create |
| Application tracking | MYA-01..08 | `applications` owner read, `interviews` owner read |
| Job administration | ADMJ-01..16 | `jobs` admin write |
| Status handling and shortlisting | ADMA-01..23 | `applications` admin update (transition limits not enforced by rules) |
| Interview scheduling | INT-01..13 | `interviews` admin write |
| Reports and print | REP-01..10 | Admin reads of jobs, applications, interviews |
| Seed script | SEED-01..06 | Admin sign-in and `jobs` create |
| Rules hardening | SEC-01..18 | `firestore.rules` |

## 7. Execution Log and Defect Reporting Template

Use this table for each test cycle (copy into a tracking document or issue tracker):

| Field | Example |
| --- | --- |
| Cycle | Release 1.0.0 manual pass |
| Date / tester / build | 2026-12-28 / QA name / commit hash or `npm run build` output |
| Environment | Browser + OS; Firebase project; rules version |
| Case ID | APP-09 |
| Result | Pass / Fail / Blocked |
| Evidence | Screenshot, Console document path, timestamp |
| Defect summary | What happened versus expected |

Defect record fields: ID, title, severity (Critical/High/Medium/Low), test case, preconditions, steps, expected, actual, evidence, suspected area (file/service/rule), status.

Suggested entry/exit criteria for a release: all P1 cases passed; no open Critical/High defects; all rules cases passed against deployed rules; production build succeeds; a smoke pass on the deployed Hosting URL.

## 8. Future Automation Plan

### 8.1 Phase 1 — Static Quality Gates

- Add **ESLint** (`eslint`, `eslint-plugin-react`, `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y`) with a flat config and a `lint` script; fix existing findings.
- Add **Prettier** with a shared config and a `format:check` script.
- Add a GitHub Actions workflow running `npm ci`, `npm run lint`, `npm test`, `npm run build` on pushes and pull requests.

### 8.2 Phase 2 — Unit Tests (Vitest)

Add `vitest` and a `test` script (`vitest run`). Highest-value pure targets, with boundary cases already implied by the manual plan:

- `validators.js`: every validator (empty, too short, too long, boundary values, malformed dates such as `2026-02-31`); `formatTime` (`14:05` → `2:05 PM`, `00:05` → `12:05 AM`, invalid passes through), `formatDate`, `inputValueToDeadline` end-of-day and roll-over rejection, `dateToInputValue`, `toDate` for Timestamp-like objects, Date, `YYYY-MM-DD`, and invalid input.
- `shortlist.js`: `isQualified` (equal/greater/lower qualification, equal/greater/lower experience, missing values), `isPastDeadline`, `getShortlistResult` (only Pending, correct split, empty), `splitIntoGroups` (500 boundary, remainder, empty).
- `reportService.buildRecruitmentReport`: job totals and zero-filled statuses, shortlisted-stage status filter, exclusion of non-Invited interviews, sorting rules, fallback labels, totals object.
- `constants.js`: `getQualificationLabel`, `getManualStatusOptions`, `STATUS_TRANSITIONS` covering every status.

### 8.3 Phase 3 — Service, Component and Rules Tests

- **Services** with `firebase/firestore` mocked (Vitest `vi.mock`) to assert validation order, batch payloads, and error-message mapping; or run against the Firebase Emulator Suite with `@firebase/rules-unit-testing`.
- **Rules tests** in `tests/rules/firestore.rules.test.js`: replicate SEC-01..18 directly against the Firestore emulator, including the `existsAfter` CV check, size limit, ID format checks and `matchesProfile`.
- **Component tests** (React Testing Library + jsdom): `FormInput` error wiring, `FileUpload` accept/remove/error, `JobForm` and `InterviewForm` validation, `ApplyForm` states, `ApplicationTable` actions per status, `Modal` Esc/backdrop behaviour, `Navbar` role-dependent links, `ProtectedRoute`/`AdminRoute` redirects with a mocked `AuthContext`.

### 8.4 Phase 4 — End-to-End and Accessibility

- **Playwright** (or Cypress) running against the Firebase Emulator Suite (Auth + Firestore + Hosting) so tests are isolated and deletable; cover: register → login → apply → admin shortlist after deadline → schedule interview → applicant sees invitation → report renders; plus deep links, guards and the print stylesheet via `page.emulateMedia({ media: 'print' })`.
- **Accessibility**: add `@axe-core/playwright` or `vitest-axe` checks on each page; use the results to address the known gaps (modal focus trap/restore, `prefers-reduced-motion`, contrast tuning).

### 8.5 Suggested Test Scripts (for when tooling is added)

```json
{
  "scripts": {
    "lint": "eslint .",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:rules": "firebase emulators:exec --only firestore \"vitest run tests/rules\"",
    "test:e2e": "playwright test"
  }
}
```

This file does not add any dependencies or scripts; the snippet documents the intended end state.

## 9. Constraints of the Current Approach

- Manual testing against the live project mutates production data that cannot be deleted in-app; a dedicated test project or emulator is needed for repeatable runs.
- No automated evidence exists for past verification, so each release must repeat the P1 cases and security cases.
- Time-dependent behaviour (deadline passed, shortlisting enabled) requires editing deadlines or waiting unless emulators with a controllable clock are used.
- Multi-admin concurrency and >500-application shortlisting are difficult to exercise manually and are the first candidates for emulator-based automation.
- Browser print output varies by browser and paper size; REP-08/REP-10 should be spot-checked in the target browsers only.

## 10. Related Documents

- [FEATURES_AND_FUNCTIONALITIES.md](./FEATURES_AND_FUNCTIONALITIES.md) — behaviour under test.
- [AUTHENTICATION_AND_SECURITY.md](./AUTHENTICATION_AND_SECURITY.md) — rules and threat model behind section 5.12.
- [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) — environment setup and rules deployment needed before testing.
- [TECHNICAL_AUDIT.md](./TECHNICAL_AUDIT.md) — quality findings and prioritised recommendations.
