# UI/UX Documentation

This document describes the visual design system, layouts, responsive behaviour, interaction states, accessibility and print design of the NIMCOS Staff Recruitment System. The application uses a single hand-written CSS design system in `src/styles/` with no UI framework or CSS library.

## 1. Design Direction

| Aspect | Approach |
| --- | --- |
| Brand | NIMCOS (Nigeria Immigration Service Staff Multipurpose Cooperative Society Ltd), with the logo `public/logo.png` reused as favicon, navbar and footer brand, admin sidebar and admin login mark. |
| Personality | Formal, institutional and trust-building: deep cooperative green as the primary colour, gold as an accent, neutral grey-green backgrounds and white surfaces. |
| Typography | `Inter` (Google Fonts, weights 400–800), falling back to `system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif`. |
| Layout | Centred content column (max 1140 px) for public pages; fixed sidebar + fluid content (max 1320 px) for admin pages. |
| Components | Plain semantic HTML with class names (`.btn`, `.card`, `.panel`, `.status-badge`, `.alert`, `.modal`, `.form-field`). No icons library; icons are text labels, CSS shapes (hamburger bars, spinner, hero decoration) or the logo. |
| Colour semantics | Green for primary actions and success, blue for information/shortlisted, amber for interview invitation, red for errors/danger/not selected, grey for neutral/pending/closed. |
| Motion | Minimal and functional: button colour transitions (0.15 s), sidebar slide (0.2 s), spinner rotation, smooth scrolling. No entrance animations or decorative motion. |
| Tone of voice | Direct, professional and second person ("Create your account", "Check your details"). Status names are consistent between applicant and admin views. |

Stylesheet ownership:

| File | Global section comments | Scope |
| --- | --- | --- |
| `src/styles/global.css` | Colour and spacing tokens; Reset and base; Page layout helpers; Buttons; Cards and grids; Alerts; Small labels and status badges; Public navbar; Public footer; Home hero; Loader and empty states; Modal; Job cards, search and job details; Application cards and interview details; Print (reports) | Design tokens, base element styles, public/applicant UI, shared components, report print rules. |
| `src/styles/forms.css` | Form containers; Fields, labels and helper text; Inputs; Form layout helpers; File upload (CV) | Auth and forms, validation messaging, CV upload control. |
| `src/styles/admin.css` | Sidebar; Main column and top bar; Panels; Filters; Dashboard stat cards; Tables; Reports; Applications page; Interviews page; Reports; Print | Admin shell, data tables, stat cards, admin-specific blocks, admin print rules. |

Load order (imported at the top of `src/App.jsx`): `global.css` → `forms.css` → `admin.css`. Vite bundles them into one stylesheet at build time.

## 2. Design Tokens

All tokens are CSS custom properties declared on `:root` in `src/styles/global.css` (lines 5–37).

### 2.1 Colour

| Token | Value | Role and primary usage |
| --- | --- | --- |
| `--primary` | `#0b6b3a` | Brand green: primary buttons, links, focus ring base, active nav, secondary button border/text, spinner. |
| `--primary-dark` | `#084d2a` | Hover/darker green: primary button hover, brand title text, footer background, admin sidebar accent headings, hero gradient start. |
| `--primary-soft` | `#e6f2eb` | Tinted green surface: secondary button hover, nav link hover, selected/soft emphasis. |
| `--background` | `#f6f8f7` | Page background behind white surfaces. |
| `--surface` | `#ffffff` | Cards, navbar, panels, tables, modals, inputs. |
| `--text` | `#1f2933` | Primary body and heading text. |
| `--text-muted` | `#5b6773` | Secondary text: hints, descriptions, metadata, table captions. |
| `--border` | `#d8e0db` | Default hairlines: cards, inputs, panel dividers, top bars. |
| `--border-strong` | `#b9c6be` | Stronger control borders: outline buttons. |
| `--danger` | `#b42318` | Error text and borders, danger buttons, "Not Selected" status, required-field asterisks. |
| `--danger-soft` | `#fdecea` | Error alert background, "Not Selected" badge background. |
| `--warning` | `#b54708` | Warning text, "Invited for Interview" badge text. |
| `--warning-soft` | `#fff3e0` | Warning alert and "Invited for Interview" badge background. |
| `--info` | `#1d4ed8` | Information alert text, "Shortlisted" badge text. |
| `--info-soft` | `#e8f1fd` | Information alert and "Shortlisted" badge background. |
| `--success` | `#067647` | Success alert text, "Employed" and "Open" badge text. |
| `--success-soft` | `#e7f6ec` | Success alert and "Employed"/"Open" badge background. |
| `--grey` | `#475467` | Neutral badge text ("Pending", "Closed") and neutral surfaces. |
| `--grey-soft` | `#eef1f4` | Neutral badge background, outline button hover, grey surfaces. |
| `--gold` | `#d9b44a` | Accent used on the home hero kicker; brand identity. |

Additional literal colours are confined to specific component states: hero gradient `linear-gradient(135deg, #084d2a 0%, #0b6b3a 60%, #12884c 100%)` with hero body text `#d7e8de`; danger button hover `#912018`; badge borders (`#dde2e8`, `#c7d9fb`, `#f7d6a8`, `#b7e4c7`, `#f5c2be`); modal backdrop `rgba(15, 23, 42, 0.58)`; admin overlay `rgba(15, 23, 42, 0.5)`; light button text `var(--primary-dark)` with hover `#eaf4ee`.

### 2.2 Shape, Elevation and Layout Tokens

| Token | Value | Usage |
| --- | --- | --- |
| `--shadow-sm` | Small elevation shadow | Form cards, navbar, subtle cards. |
| `--shadow-md` | Medium elevation shadow | Hero, open mobile nav menu. |
| `--shadow-lg` | Large elevation shadow | Modal, floating admin sidebar. |
| `--radius-sm` | `6px` | Buttons, inputs, nav links, modal close button. |
| `--radius` | `10px` | Standard cards, panels, alert blocks. |
| `--radius-lg` | `16px` | Form cards, hero, modal, large containers. |
| `--max-width` | `1140px` | Public `.container`. |

Key non-token dimensions (verified in CSS):

| Area | Value |
| --- | --- |
| Base font size / body | `16px` root, `1rem` body, `line-height: 1.6`, `min-width: 320px`. |
| Public container | `max-width: 1140px`, horizontal padding `1.25rem`. |
| Public page section | `.page`: padding-top `2rem`, padding-bottom `3.5rem`; `.page-narrow`: max-width `720px`. |
| Navbar | Sticky top, `z-index: 50`, min-height `68px`, logo `42×42px`, bottom border + small shadow. |
| Footer | `margin-top: 3rem`, dark green band. |
| Home hero | Padding `3rem 2.5rem`, radius 16px, white text, decorative circle (`320px`, 7% white) top-right, content max-width `720px`, h1 `clamp(1.9rem, 4vw, 2.75rem)`. |
| Form card | `max-width: 620px`, padding `1.75rem`, radius 16px, small shadow; `.form-card-wide` `max-width: 860px` (JobForm). |
| Admin sidebar | Width `264px`; brand logo `48×48px` in auth headers. |
| Admin content | `max-width: 1320px`, padding `1.5rem 1.5rem 3rem`. |
| Admin top bar | Sticky, `z-index: 40`, min-height `62px`, padding `0.7rem 1.5rem`. |
| Modal | `max-width: 520px`, `.modal-wide` `720px`, `max-height: 90vh`, scrollable body, backdrop `z-index: 100`. |
| Application list switch | Tables shown above `760px`, cards at `≤ 760px`. |

### 2.3 Typography Scale

| Element | Size / weight | Notes |
| --- | --- | --- |
| `html` / `body` | `16px` / `1rem`, 400–500 | Base line-height 1.6; headings line-height 1.25. |
| `h1` | `clamp(1.7rem, 3vw, 2.2rem)`, 700 | Page titles. Hero h1 overrides to `clamp(1.9rem, 4vw, 2.75rem)`. |
| `h2` | `clamp(1.35rem, 2.4vw, 1.7rem)`, 700 | Section headings. |
| `h3` | `1.12rem`, 700 | Card and panel titles. |
| `h4` | `1rem`, 700 | Subsections. |
| `.hero-kicker` | `0.78rem`, 700, uppercase, letter-spacing `0.08em` | Gold colour on hero. |
| `.brand-title` / `.brand-subtitle` | `1rem` 800 / `0.7rem` 500 | Navbar brand stack. |
| `.nav-link` | `0.93rem`, 500 (700 when active) | Public navigation. |
| Buttons | `0.95rem`/600 default; `.btn-sm` `0.84rem`; `.btn-lg` `1rem` | Compact `btn-sm` used in tables and cards. |
| Badges | `.badge` `0.75rem`/700 pill; `.status-badge` `0.78rem`/600 pill | Status labels. |
| Hints and errors | `.field-hint` muted; `.field-error` danger | Under form controls. |
| Labels | `.form-field > label` / `.form-label` | Required marker `.required` with `aria-hidden="true"`. |

## 3. Layouts and Navigation Chrome

### 3.1 Public Shell (`PublicLayout` + `Navbar` + `Footer`)

- `.app-shell` is a full-height flex column so the footer stays at the bottom on short pages.
- **Navbar:** sticky white bar with logo + "NIMCOS / Staff Recruitment Portal" brand lockup, main links (`Home`, `Vacancies`, and for signed-in applicants `My Applications`; for admins `Admin Panel` → `/admin`), and context-dependent actions:
  - Guest: `Login` (`.btn-outline.btn-sm`) and `Register` (`.btn-primary.btn-sm`).
  - Signed in: truncated user display name (max 170 px, ellipsis, `title` tooltip) and `Logout` (`.btn-outline.btn-sm`).
  - Active links are marked with `.nav-link.active` (green, bold).
- **Mobile nav (≤ 960px):** links collapse behind a 42×42 px hamburger button (`.nav-toggle`, `aria-expanded`, `aria-controls="main-nav-menu"`) that opens a full-width dropdown panel (`.nav-menu.open`) overlaying the page below the navbar; action buttons become full-width stacked. The menu closes whenever the route changes (including clicking the brand link).
- **Flash region:** optional success banner (`.flash-region > .alert.alert-success`, `role="status"`) between navbar and page content.
- **Footer:** dark green (`--primary-dark`) band with light green text, a 3-column grid (`.footer-inner`: `1.4fr 1fr 1fr`) for brand/society information and link lists, and a centred `.footer-bottom` line; it collapses to a single column at `≤ 800px` and sits below every public page.

### 3.2 Admin Shell (`AdminLayout` + `AdminSidebar`)

- Desktop (`> 960px`): fixed 264 px left sidebar (dark green) + right column with sticky top bar and `.admin-content`.
- Sidebar: brand link to `/admin` (logo, "NIMCOS", "Admin Panel"), navigation (`Dashboard` exact, `Manage Jobs`, `Applications`, `Interviews`, `Reports`) with active-state highlight, footer logout control. `<aside aria-label="Admin navigation">` and `<nav aria-label="Admin menu">`.
- Top bar: hamburger `button.admin-menu-btn` (`aria-label="Toggle admin menu"`, `aria-expanded`), "Administration" label, and right-aligned admin display name (hidden at ≤ 480px) + `Logout`.
- Mobile/tablet (`≤ 960px`): sidebar slides off-canvas (`transform: translateX(-105%)`, 0.2 s transition) and opens over the content with a dimmed overlay (`z-index: 55`); body scroll is locked while open; selecting a nav item, clicking the overlay or pressing the hamburger closes it. At `≥ 961px` the overlay is never shown.
- Flash success banner renders at the top of `.admin-content` (`role="status"`).

### 3.3 Page Content Patterns

| Pattern | Structure |
| --- | --- |
| Standard page | `.page` → `.container` → optional `.back-link`, `.page-header` (title + subtitle + right-aligned actions), then content blocks. |
| Narrow single-column | `.page-narrow` (720 px) for auth, forms and detail confirmation cards. |
| Auth pages | Standalone or public layout `.form-card` with `.auth-brand` lockup, `.form-header`, form fields, `.form-actions`, and `.form-footer` cross-links. |
| Admin panels | `.panel` containers with a `.panel-header` (title, count/meta, optional action) and body (table, grid, filters). |
| Grids | Card grids for jobs, applications and quick actions; form grids `.form-grid-2` / `.form-grid-3` collapse to one column on small screens. |

## 4. Component Visual Language

Detailed props and behaviour are in [COMPONENT_DOCUMENTATION.md](./COMPONENT_DOCUMENTATION.md); this section summarises the visual treatment.

### 4.1 Buttons

| Variant | Class | Appearance |
| --- | --- | --- |
| Primary | `.btn.btn-primary` | Solid green, white text; darkens on hover; disabled at 60% opacity. |
| Secondary | `.btn.btn-secondary` | White with green border and green text; soft green hover. |
| Outline | `.btn.btn-outline` | White with strong neutral border and dark text; grey hover. |
| Danger | `.btn.btn-danger` | Solid red, white text; darker red hover (used for "Not Selected" confirmation). |
| Light / outline-light | `.btn.btn-light`, `.btn.btn-outline-light` | For use on the dark hero: solid white with green text, or transparent with white border. |

Shared shape: inline-flex, gap `0.5rem`, radius 6px, padding `0.65rem 1.15rem`, font-weight 600, no wrap. Sizes: `.btn-sm` (`0.42rem 0.75rem`, `0.84rem`), `.btn-lg` (`0.85rem 1.5rem`, `1rem`), `.btn-block` (100% width). Busy buttons are disabled and change label (e.g. "Posting...", "Saving...", "Logging in...", "Signing in...", "Creating account...", "Closing...", "Saving Interview...", "Running..."). Destructive/success actions inside tables use `.btn-sm`.

### 4.2 Forms and Validation Feedback

- `.form-field` wraps label (bold, dark) + control + hint (`.field-hint`) + error (`.field-error`).
- Controls: full-width inputs/selects/textareas with `1px` border, radius 6px, focus ring; error state via `.form-field.has-error` or `aria-invalid="true"` switches border and focus ring to danger red.
- Required fields show a red asterisk marked `aria-hidden`, while the control gets `required` and `aria-invalid`/`aria-describedby` wiring for errors and hints.
- Textareas are vertically resizable; placeholder text is muted.
- **CV file upload** (`FileUpload`): a styled control area with file picker and selection summary, hint stating PDF and 700 KB limit, inline error with `role="alert"`; `aria-describedby` points to the error when present, otherwise the hint until a valid file is chosen.
- Form-level errors (submit/service failures) render in a `.alert.alert-error` at the top of the form, `role="alert"`; the submit button is disabled while busy.

### 4.3 Alerts and Feedback Banners

| Class | Colour pair | Used for |
| --- | --- | --- |
| `.alert.alert-success` | `--success` on `--success-soft` | Flash messages, saved confirmations, shortlisting/interview success. |
| `.alert.alert-error` | `--danger` on `--danger-soft` | Load failures, validation/service errors, permission problems. |
| `.alert.alert-info` | `--info` on `--info-soft` | Guidance such as admin notice on Job Details or existing-application notice. |
| `.alert.alert-warning` | `--warning` on `--warning-soft` | Cautionary guidance (closed job/deadline notices). |

Success alerts use `role="status"`; error alerts use `role="alert"`. Pages pair a short "Try Again" button with load-error alerts.

### 4.4 Badges

- Job status: `.badge.badge-open` (green pill) / `.badge.badge-closed` (neutral grey pill), used on cards, detail page and admin tables.
- Application status (`.status-badge` with bordered pill):

| Status | Class | Palette |
| --- | --- | --- |
| Pending | `.status-pending` | Grey text on grey-soft with neutral border |
| Shortlisted | `.status-shortlisted` | Blue on blue-soft |
| Invited for Interview | `.status-invited` | Amber on amber-soft |
| Employed | `.status-employed` | Green on green-soft |
| Not Selected | `.status-not-selected` | Red on red-soft |

### 4.5 Cards, Tables and Data Display

- **Cards:** white surface, 1px border, 10px radius, subtle shadow; job cards (`JobCard`) show department label, title link, Open/Closed pill, meta chips (qualification, experience, deadline) and a "View Details" action; application cards (`ApplicationCard`) show job/department, applicant or job title, status badge, metadata and actions.
- **Panels:** white bordered containers with header row for admin sections (shortlisting, filters, lists, reports).
- **Tables:** `.table-wrap` (white, bordered, rounded, `overflow-x: auto` with touch scrolling) wraps `.data-table` (`min-width: 820px`, `font-size: 0.9rem`). Header cells use uppercase `0.74rem` labels on a `#f0f5f2` tint with no-wrap by default; rows have `#e8eeea` dividers and a `#fafcfb` hover. Action groups use `.table-actions` with `.btn-sm` buttons; `.cell-nowrap` and `.cell-name` helpers control wrapping and emphasis. On phones (`≤ 760px`) the Applications admin page hides `.applications-table-wrap` and shows `.applications-cards` (stacked `ApplicationCard`s with full-width actions for tap targets).
- **Dashboard stat cards:** `.stats-grid` (`repeat(auto-fit, minmax(170px, 1fr))`) of `StatCard`s: white card with a 5 px coloured left border, uppercase muted label (`0.74rem`, 700), large value (`1.85rem`, 800) and small note (`0.78rem`). Tones: default `--primary`, `.tone-blue` `#2563eb`, `.tone-amber` `#d97706`, `.tone-green` `--success`, `.tone-red` `--danger`, `.tone-grey` `#64748b`. "Refresh" sits in the page header.
- **Reports:** three stacked report tables with report meta, print-only header, and print button; see section 7.
- **Interview invitation box (applicant):** highlighted block inside the application card showing Date, Time and Venue plus a friendly note; visible only for `Invited for Interview` applications with an interview record.
- **Filters bar (Applications):** selects for Job and Status with a `Clear Filters` link-button when active; filters apply instantly and update the summary count.

### 4.6 Modal

- Backdrop dims the whole viewport (`rgba(15, 23, 42, 0.58)`, `z-index: 100`); panel is a white rounded card (`520px`, or `720px` for `.modal-wide` used by the interview form) with header/dismiss "×" button, scrollable body and footer.
- Used for: close-job confirmation, shortlisting confirmation, manual status confirmation, schedule/reschedule interview form.
- Dismissable by clicking the backdrop (only when `mousedown` starts on the backdrop), the "×" button or `Cancel`; while an async action is running, both footer buttons are disabled and close is blocked in page handlers.
- Footer buttons are right-aligned and wrap on small screens; destructive confirmation uses the danger button.

### 4.7 Loader and Empty States

- **Loader:** centered flex column (`padding: 2.5rem 1rem`) with a 36 px, 4 px-thick CSS spinner (`--primary-soft` track, `--primary` arc, `0.8s linear infinite` rotation via `@keyframes spin`) and a muted text label (`role="status"`, `aria-live="polite"`). Labels: "Loading...", "Checking your session...", "Checking admin access...", page-specific variants ("Loading vacancies...", "Loading application...", etc.).
- **Empty states:** `.empty-state` panel with a dashed strong border, centred text (heading `1.05rem`, muted explanation max 420 px) and, where relevant, a call-to-action button (e.g. "No jobs posted yet" + `Post a Job`; "You have not applied for any vacancy yet" + `View Open Vacancies`). Empty states do not use illustrations or icons.

## 5. Responsive Design

All breakpoints are `max-width` media queries (desktop-first); there is no separate mobile stylesheet.

| Breakpoint | Stylesheet | Behaviour |
| --- | --- | --- |
| `≤ 960px` | `global.css` | Public navbar collapses to hamburger + dropdown menu; card grids reduce columns. |
| `≤ 960px` | `admin.css` | Admin sidebar becomes an off-canvas drawer with overlay; top bar gets hamburger; content/top bar padding reduces. |
| `≥ 961px` | `admin.css` | Admin overlay permanently hidden; sidebar always visible. |
| `≤ 900px` | `global.css` | Job detail two-column layout stacks (detail + application aside) and related grid adjustments. |
| `≤ 800px` | `global.css` | Footer layout stacks/simplifies. |
| `≤ 760px` | `admin.css` | Applications admin table switches to `ApplicationCard` list for touch. |
| `≤ 720px` (`600px`) | `forms.css` | Two-/three-column form grids (`.form-grid-2`, `.form-grid-3`) collapse to one column; form actions/footers stack at the smaller step. |
| `≤ 680px` | `global.css` | Card grids become single column; page header actions wrap. |
| `≤ 640px` | `global.css` | Hero padding/radius reduce for phones. |
| `≤ 480px` | `admin.css` | Admin display name hides in the top bar; top bar title shrinks. |

General practices: `min-width: 320px` body, wrapping page-header actions, `flex-wrap` on button rows and modal footers, full-width mobile nav actions, and `overflow-x: auto` for wide tables.

## 6. Accessibility

Implemented:

- **Semantics and landmarks:** `header`, `nav`, `main`, `footer` inside the public shell; `aside` + `nav` in the admin shell; headings used in logical order per page; one `main` per page.
- **Keyboard focus:** global `:focus-visible` outline (`3px solid rgba(11, 107, 58, 0.35)`, 2px offset); form controls have a distinct focus style; all interactions are native links/buttons/inputs that are keyboard reachable.
- **Menu toggles:** `aria-expanded` (and `aria-controls` for the public nav) on hamburger buttons; admin menu button has an `aria-label`.
- **Forms:** every control has a `<label>` (`FormInput` and `FileUpload`), `required` attributes, `aria-invalid`, and `aria-describedby` linking errors (and hints when no error); error messages use `role="alert"`; decorative required asterisks are `aria-hidden`.
- **Live feedback:** loading indicators announce via `role="status"`/`aria-live="polite"`; success banners use `role="status"`; errors use `role="alert"`.
- **Dialogs:** `role="dialog"`, `aria-modal="true"`, `aria-labelledby="modal-title"`, labelled close button (`aria-label="Close dialog"`), backdrop marked `role="presentation"` (admin overlay `aria-hidden="true"`).
- **Colour + text:** statuses are never conveyed by colour alone; each badge contains a text label, and alerts pair colour with messages and headings.
- **Touch targets:** primary controls and mobile menu buttons are ≥ 40 px tall; mobile application list uses card actions rather than dense table controls.
- **Zoom/reflow:** relative units, wrapping layouts, and a 320 px minimum width support zoom and narrow screens.

Known gaps (also listed in [TECHNICAL_AUDIT.md](./TECHNICAL_AUDIT.md)):

- Modal does not trap focus, set initial focus, restore focus on close, or close on the `Escape` key; all modals share `id="modal-title"` (only one is open at a time).
- No "skip to main content" link; route changes do not programmatically move focus or announce the new page title (scroll is reset instead). Document `title` is static for the whole SPA.
- Public mobile nav does not close on outside click or `Escape` (only on route change); admin mobile drawer closes on overlay click/navigation but not `Escape`.
- Some small text (e.g. `0.7rem` brand subtitle, `0.78rem` badges) and muted text on soft backgrounds should be checked against WCAG AA in a formal audit.
- No `prefers-reduced-motion` handling for the spinner/sidebar transition; focus styling relies on `:focus-visible` plus form control focus rules.
- No automated accessibility testing (see [TESTING_DOCUMENTATION.md](./TESTING_DOCUMENTATION.md)).

<a id="print-design"></a>

## 7. Print Design (Reports)

Printing is scoped to the admin Reports page via `@media print` blocks in `global.css` and `admin.css`.

- `@page { margin: 1.2cm }`; `body` switches to white background, black text and `11pt`, and `html` uses `scroll-behavior` normally (no print-specific override). Headings/spacing are inherited from the print overrides below.
- **Hidden on print:** `.admin-sidebar`, `.admin-topbar`, `.admin-overlay`, `.no-print`, and every `button`/`.btn` (including Refresh and Print Report buttons) with `display: none !important`. The admin shell (`.admin-shell`, `.admin-main`) switches to block flow and `.admin-content` removes its max-width and padding so the report spans the page width.
- **Shown on print:** `.print-only` becomes `display: block`, notably the report header (`.report-print-header`) with its title (1.25rem) and NIMCOS society name, which is hidden on screen; its bottom border becomes black.
- **Ink-friendly tables:** `.panel`, `.table-wrap`, `.stat-card`, `.report-card` lose shadows and use grey `#9a9a9a` borders; `.table-wrap` removes overflow/rounding; `.data-table` drops its 820 px minimum width and prints at `9.5pt`; header cells get a light grey background (`#eeeeee` with `print-color-adjust: exact`) and, inside `.report-section`, wrap instead of nowrap (`white-space: normal`); `.report-meta` prints at `9.5pt`.
- **Badges and links:** `.status-badge` prints as black text on white with a `#777` border (colour backgrounds removed); links print black without underline.
- **Page breaks:** `break-inside: avoid` on `.panel` and `tr`, and `break-after: avoid` on `.report-heading` so headings stay with their tables. Repeated table headers rely on browser defaults.
- No PDF generation library is used: "Print Report" calls the browser's `window.print()`, so users choose "Save as PDF" to export.

## 8. Interaction and Feedback Patterns

| Pattern | Behaviour |
| --- | --- |
| Async buttons | Disabled while pending with progressive labels; prevents double submissions. |
| Page loading | Centered `Loader` replaces content; top-level errors replace content with an alert + "Try Again". |
| Flash after redirect | Post-login, registration, job save/close and similar actions show a green banner once after navigation. |
| Optimistic local updates | Shortlisting, status changes, job close, interview scheduling update React state immediately after a successful write instead of refetching. |
| Confirmations | Irreversible or bulk operations (closing a job, automatic shortlisting, "Not Selected" status) always require a modal confirmation; "Not Selected" uses a danger button and a terminal-state warning. |
| Validation timing | Field errors appear on blur and on submit, clear on edit; confirm-password cross-checks live. |
| Error recovery | Load errors offer "Try Again"; form errors keep user input; modal errors stay inside the modal. |
| Query handoff | "Schedule Interview" on Applications navigates to `/admin/interviews?application=<id>` and opens the correct modal automatically. |
| Navigation | Scroll reset on route change in both layouts; `replace: true` on auth/save redirects so Back does not re-submit. |

## 9. Content and Formatting Conventions

- Dates are formatted with `formatDate` (e.g. "15 Jan 2027"); date-times with `formatDateTime`; interview times with 12-hour `formatTime` (e.g. "2:05 PM").
- Fallback text for missing denormalised values is consistent: `'Applicant'`, `'Untitled vacancy'`, `'General'`, `'Not available'`, `'Administrator'`.
- Empty states and error strings are short, sentence-case and action-oriented; success messages name the object affected (e.g. `"Accountant" has been closed and no longer accepts applications.`).
- Status wording is identical everywhere: `Pending`, `Shortlisted`, `Invited for Interview`, `Employed`, `Not Selected`; job statuses are `Open` and `Closed`.
- Qualification labels come from `QUALIFICATION_LABELS`: `SSCE`, `OND/NCE`, `HND/B.Sc`, `Postgraduate`.

## 10. UX Limitations and Improvement Opportunities

- No dark mode, theming, or density preferences.
- No toast system; feedback is inline banners and may scroll out of view on long pages if the user has scrolled down before triggering an action (flash messages are at the top of the layout).
- No skeleton screens; full-page loaders are used for every data fetch.
- No client-side pagination or virtualisation for job/application tables and lists; large datasets will lengthen pages. Search/filter only exists on Vacancies and the Applications admin list.
- No unsaved-changes warning when leaving a partially completed form or modal.
- No global error boundary or offline/network-status indicator.
- No visible focus move on page change for assistive technology (see section 6).
- No image optimisation pipeline beyond Vite's static asset handling; `logo.png` is a raster asset used at several sizes.
