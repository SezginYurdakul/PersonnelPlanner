# PersonnelPlanner - Full Product, UX, and Engineering Specification

## 1. Document Purpose

This document is intended to be sufficient for a product, design, frontend, and backend team to build the project from scratch in the intended form.

It defines:

- product vision
- scope boundaries
- UX and visual direction
- user flows
- feature requirements
- behavior rules
- backend architecture
- data model
- API contracts
- non-functional requirements
- acceptance criteria

This document should be treated as the single source of truth unless explicitly superseded by a later specification.

### Current Implementation Note

The initial build (§24's 9 steps) is complete and the system is in active use by the factory with its real workforce (19 employees across Lijn 1 / Line 2, 3 shifts, 5-6 working days). This document has been updated to track that implementation, not just the original pre-build design - where a later section describes something built differently than an earlier section originally specified (most visibly §12.6, which has moved from "proposed" to "implemented and since extended"), the later/more specific section is authoritative. §27 is a standing implementation reference for the scheduling engine specifically, kept in sync with the actual code rather than the original design intent. The architecture, page map, data model and API sections (§6, §8-§10A, §13, §13b, §15-§18, §20) were last checked against the code on 2026-11-20.

The scheduling rules, shift patterns, and terminology in this document were derived in part from real weekly paper/Excel schedules used at the factory before this system existed (Week 31-37, July-September 2026), photographed and reviewed with the user. Several since-built features (§12.3c, §12.7, §13.5) came directly from the user reviewing the live system's output against real scheduling problems (illness mid-week, published-plan corrections, uneven shift-type rotation) rather than from the original paper-schedule review - this document is a living spec, updated as the system grows, not a frozen pre-build artifact.

---

## 2. Product Vision

The product is a shift-scheduling platform for an industrial bakery that runs 3 production lines, 3 shifts per day, 7 days a week, with a mixed workforce of permanent staff (`vast`) and temp-agency staff (`uitzendkracht`).

The target experience is not "a spreadsheet replacement." The target experience is "a reliable planning tool that removes the manual, error-prone parts of building a legally-compliant weekly schedule, while keeping a human in control of every final decision."

The product should feel:

- dependable
- transparent about *why* a suggestion was made
- fast to review and adjust
- respectful of labor-law constraints without being rigid about them
- calm and utilitarian, not a dashboard full of vanity metrics

### Primary outcome

Let a planner generate a rule-aware draft weekly schedule across 3 lines and 3 shifts in minutes instead of hours, edit it freely, and have every employee automatically know what their week looks like.

### Secondary outcome

Give the factory a single, auditable record of who worked when, on which line, doing which task, and at what cost (permanent vs. agency), replacing the current paper/Excel process.

---

## 3. Target Users

Primary users:

- the **admin/planner** who builds and approves the weekly schedule, manages staff records, and configures scheduling rules
- **employees** (both `vast` and `uitzendkracht`) who need to know their own shifts, or their line's shifts, or the whole factory's shifts, depending on what the admin has granted them

Secondary users:

- factory leadership/management who want headcount and cost reports (permanent vs. agency cost split) without having to ask the planner directly

Important assumptions:

- the admin works primarily from a desktop/laptop browser to build and edit the schedule
- employees primarily check their schedule from a phone, often without wanting to install a native app from an app store - hence a PWA rather than native
- shift start times are not limited to a small fixed set - the real data shows many different start times (0:00, 2:00, 6:00, 7:00, 8:00, 9:00, 10:00, 11:00, 16:00, 17:00, 18:00, 19:00), so the system must not hardcode a small enum of shift times
- staff move between lines during the week - line assignment is a property of a single shift assignment, not a fixed property of the employee
- the leadership/management team (e.g. shown as "Leiding" in the current paper schedule) is not tied to any one line

---

## 4. Product Principles

### 4.1 UX Principles

- The planner should never have to build a schedule from a blank grid - the system always proposes a starting draft
- A rule violation is a visible warning, not a silent block - the planner can knowingly override it
- Employees should never need to ask "what does my line look like this week?" manually - the notification comes to them
- One primary workflow per screen: generate suggestion -> review/edit -> approve

### 4.2 Scheduling Principles

- Only an **approved** schedule is real to employees and to notifications; draft/proposed edits are internal planning noise
- A day with no assignment for a person is simply a day off ("vrij") - it is not a leave request and does not need approval
- Real leave (`Vakantie`, annual leave) and real sick leave (`ziek`) are the only statuses that must remove a person from the candidate pool automatically
- Every scheduling rule (starting with per-person max weekly hours) is enforced by an isolated, independently testable rule class, not inline conditionals scattered through the suggestion logic

### 4.3 Engineering Principles

- Thin controllers, business logic in services
- The rule engine is open for extension (new rule classes) without modifying existing rule classes
- Avoid hardcoding shift times, line counts, or rule thresholds where the real-world data has already shown they vary
- Notifications and PWA installability are additive layers on top of a clean core data model, not baked into the core tables

---

## 5. Scope

### 5.1 In Scope

- authentication (admin and employee roles)
- staff management (permanent and temp-agency employees, agencies)
- line and shift-pattern management
- weekly schedule generation (CP-SAT roster planner, §28), manual editing, and approval
- leave/sick tracking that feeds into the suggestion engine
- per-person and company-level scheduling rules (starting with max weekly hours)
- weekly/monthly reporting and PDF/Excel export, split by permanent vs. agency cost
- employee-facing schedule view with three visibility levels (own / line / company), delivered as an installable PWA
- email and PWA Web Push notifications on approved-schedule changes
- full multi-language support (English, Turkish, Dutch, Spanish, Romanian, Ukrainian) for both admin and employee roles, selected at registration and changeable anytime

### 5.2 Out of Scope for Initial Build

- ~~full constraint-solver/optimization-based auto-scheduling~~ - since built: generation runs on the CP-SAT roster planner (§28). Its output is still a draft suggestion that the planner reviews and edits before approving.
- native mobile apps (iOS/Android app store builds)
- payroll processing or direct payroll system integration
- shift-swap marketplace / employee-initiated shift trading
- in-app chat between employees and planner
- multi-factory/multi-tenant support (single factory assumed)
- full Dutch ATW rule set beyond per-person max weekly hours (other ATW rules are architected for but not implemented - see §9.3)

---

## 6. Product Modules

The product is organized into nine product domains:

1. `Staff & Agencies` - employees, employment terms, temp agencies, standing unavailability and role exclusions
2. `Lines & Shift Patterns` - production lines, shift pattern groups and their shift times, pay rate surcharge rules
3. `Roles & Competency Matching` - line-specific and line-independent roles, employee qualifications
4. `Leave & Sick Tracking` - leave types, leave requests, approval
5. `Shift Notices` - an employee reporting sick or late for one planned shift (§13b)
6. `Time & Attendance` - imported actual clock-in/out and break data, used for cost calculation
7. `Weekly Scheduling` - schedule generation (the roster planner, §28), rule engine, manual edit, review and approval, alternative-candidate lookup, corrections and acknowledgments
8. `Reporting & Export` - headcount and cost reports, PDF/Excel export
9. `Employee Schedule View` - visibility-scoped schedule display (PWA) and notifications

There are also three support domains: `Rule Engine & Notification Infrastructure`, `Company Settings` (week start, notice periods, fairness weights, roster planner settings) and the admin `Dashboard`.

Each domain is a backend module under `backend/app/Modules` (§9.2):

| Domain | Backend module |
|---|---|
| Staff & Agencies | `Staff` |
| Lines & Shift Patterns, Roles & Competency Matching | `Lines` |
| Leave & Sick Tracking | `Leave` |
| Shift Notices | `ShiftNotices` |
| Time & Attendance | `TimeAttendance` |
| Weekly Scheduling, Rule Engine | `Scheduling`, plus the Python roster planner service in `planner/` (§28) |
| Reporting & Export | `Reporting` |
| Employee Schedule View & Notifications | `Scheduling` (the employee's week), `Notifications` (push subscriptions, email and Web Push) |
| Company Settings | `CompanySettings` |
| Dashboard | `Dashboard` |
| Login, invitations, users | `Auth` |

---

## 7. Visual and Thematic Design

### 7.0 Brand

This build targets an industrial bakery customer, provisionally named **Bakkerij X** while the real customer/brand is not yet finalized. The product carries a brand identity throughout the admin application (not a generic "PersonnelPlanner" skin) - name, wordmark, and the color direction below are placeholder-but-consistent, ready to swap to the real brand once confirmed.

### 7.1 Design Theme

The visual direction should be:

- `warm industrial` - a bakery's own palette (deep brown, warm gold) rather than a generic cool-toned admin tool
- `operational clarity` - readable at a glance from across a factory office
- confident and branded, not a raw admin scaffold (e.g. default Laravel Nova/Filament styling left unstyled), while staying calm enough for a dense weekly schedule grid to remain legible

### 7.2 Color Direction

Primary (brand):

- deep brown `#3D2817` (darker variant `#2C1D10` for the sidebar header/footer bands, mid variant `#4E3420` for sidebar hover states)
- gold `#F5C518` (darker variant `#D4A017` for hover/active states) - the accent used for the active nav item, primary buttons, and key numbers

Secondary:

- warm cream/off-white background `#FAF9F5`, with a slightly deeper warm neutral `#F3F0E6` and hairline borders `#EBE7DF` for card separation
- amber-tinted neutrals for secondary badges and icon chips (e.g. `amber-50`/`amber-100` backgrounds with `amber-800`/`amber-900` text)

State colors:

- approved/confirmed/active: muted emerald green
- proposed/draft/pending/warning: warm amber (distinct from the brand gold - reserve brand gold for brand/action elements, not status)
- rule violation/rejected: controlled rose/red
- leave (Vakantie): distinct cool tone, consistent with the color-coding already used in the factory's paper schedule
- sick (ziek): distinct from leave, e.g. a warmer red-adjacent tone
- agency/uitzendkracht badge: a cool blue, deliberately outside the warm brand palette so permanent-vs-agency staff are visually unambiguous at a glance

Rules:

- keep the same color meaning consistent across the calendar grid, reports, and notifications
- avoid a rainbow-per-employee scheme - color should encode *status/type* (leave, sick, proposed, confirmed), not identity
- brand gold is for navigation/actions; state colors (green/amber/rose/blue) are for data - don't let the two systems collide (e.g. a pending badge is amber, not gold)

### 7.3 Typography Direction

- Inter as the primary typeface, with a bold/black weight reserved for headings, KPI numbers, and the wordmark
- strong distinction between a date/day header and cell content
- tabular figures for shift times, hour totals, and KPI numbers so columns of numbers align
- compact but legible at small sizes, since the core view is a dense weekly grid (3 lines x 3 shifts x 7 days)

### 7.4 Layout Direction

Rules:

- the admin application uses a fixed left sidebar for primary navigation (brand header at top, nav links, user profile/logout at the bottom) with a scrollable content area to its right, rather than a top nav bar - collapses to a slide-out drawer on mobile/tablet widths
- content is organized into rounded cards (`rounded-2xl`, hairline border, soft shadow) on the warm cream background (§7.2) - this card language is consistent across every admin screen (staff, lines, work stations & tasks, shift patterns, pay rate rules, leave requests), not just the dashboard
- the admin's weekly schedule view is desktop-first and grid-dense (rows = employees grouped by line, columns = days)
- the employee's schedule view is mobile-first and simplified (a single week, one's own or one's line's shifts only, by default)
- avoid forcing the admin grid layout onto the employee PWA view - they are different information densities for different audiences
- the employee-facing PWA (§15) keeps the same brand colors but does not need the sidebar shell - it's a focused single-purpose mobile view, not a multi-section admin app

### 7.5 Surface System

The UI should use only a few surface levels:

- `plain` (page background)
- `soft` (grouped panels, e.g. a line's block in the schedule grid)
- `elevated` (modals, the rule-violation warning panel, the approval confirmation)

### 7.6 Motion

Use subtle animation only for:

- a rule violation appearing/disappearing on a cell as the planner edits
- schedule status transitioning (draft -> proposed -> approved)
- a toast confirming a notification was queued/sent

Do not rely on decorative motion.

---

## 8. Frontend Architecture

Frontend stack:

- React 19, TypeScript, Vite
- React Router
- Tailwind CSS 4
- TanStack Query (server state/cache for schedule data)
- axios (`src/api/client.ts`)
- react-hook-form + zod (forms and their validation)
- dayjs (dates)
- `@dnd-kit/core` (drag-and-drop for the admin schedule grid - see §12.3a)
- vite-plugin-pwa with `injectManifest` (installable PWA; the service worker is `src/sw.ts`)
- react-i18next (UI translation across the 6 supported locales - see §21a)
- oxlint

### 8.1 Frontend Requirements

- mobile-safe spacing on the employee view
- desktop-dense grid rendering on the admin view without horizontal scroll hacks that break usability
- route-based page architecture
- reusable design tokens and UI primitives shared between the admin and employee views
- no business-critical rule logic duplicated in the frontend - the frontend renders what the backend's RuleEngine already computed, it does not re-implement rule checks

### 8.2 Frontend Structure

- `src/pages` - one component per route (§10)
- `src/components/ui` - shared primitives (§8.3)
- `src/components/layout` - `AppLayout` (admin), `EmployeeAppLayout` (employee PWA), `ProtectedRoute` (login, and admin-only routes)
- `src/components/InstallPrompt.tsx` - the PWA install prompt (§21.2a)
- `src/features/<feature>` - per feature, an `api.ts` with its requests plus the feature's own components: `auth`, `company-settings`, `dashboard`, `employee-profile`, `employee-schedule`, `leave`, `lines` (lines, roles, shift pattern groups, surcharge rules, qualifications), `notifications`, `reporting`, `schedule-acknowledgments`, `scheduling` (the schedule grid, the generate form, the candidate lists), `shift-notices`, `staff`, `time-attendance`
- `src/api/client.ts` - the axios instance (`/api/v1` base URL, auth token)
- `src/lib` - i18n setup, the query client, week math (`week.ts`, following `week_start_day`)
- `src/locales/<locale>/common.json` - the translations, one file per locale (§21a)
- `src/types` - API response types
- `src/sw.ts` - the service worker (offline cache, Web Push)

### 8.3 Shared UI Components

In `src/components/ui`: `Button`, `Badge` (draft/proposed/approved, leave/sick and other states), `Card`, `ConfirmDialog` (approval, destructive edits, overrides), `RuleViolationBanner` (§19.4) and `TimeSelect`. Form fields are plain Tailwind-styled inputs validated with react-hook-form and zod - there is no separate Input, Select, DateRangePicker, IconButton or EmptyState component.

The schedule's components live with their feature in `src/features/scheduling`: `WeeklyScheduleGrid` (admin, dense, drag-and-drop - §12.3a), `ScheduleAssignmentCard` (the draggable unit: employee + shift + station), `ScheduleGridCell`, `WeeklySummaryPanel` (each person's hours per shift type against their contract), `ManualAssignmentFormModal` (§12.2b), `AlternativeCandidatesPanel` (§12.2a) and `CandidateLoad` (a candidate's hours this week against their contract, then their fairness points or this shift's cost). The employee's week is `EmployeeSchedulePage` with `features/employee-schedule/DayStatus`.

---

## 9. Backend Architecture

Backend stack:

- Laravel 13 on PHP 8.3, API-only
- PostgreSQL 16
- Redis (queue and cache)
- Laravel Sanctum (API tokens)
- `spatie/laravel-permission` for role/authorization
- `barryvdh/laravel-dompdf` and `maatwebsite/excel` for report exports, `minishlink/web-push` for Web Push
- feature-first modules with explicit service classes rather than fat controllers
- the roster planner: a separate Python service (OR-Tools CP-SAT) the backend calls over HTTP (§28)

### 9.1 Backend Design Rules

- Controllers validate, delegate to a service, and respond
- Business logic belongs in `Services/`, not controllers or models
- A `shift_assignment` only triggers a notification once it belongs to an **approved** schedule
- The rule engine must be extensible without editing existing rule classes (Strategy pattern, see §9.3)
- email/push sending must be queueable and must not block the HTTP request that triggered it

### 9.2 Module Structure

The backend is split into modules under `app/Modules`. Each registers itself with its own service provider, which binds its contracts to their services:

```
backend/
├── app/
│   ├── Modules/
│   │   ├── Auth/  CompanySettings/  Dashboard/  Leave/  Lines/  Notifications/
│   │   ├── Reporting/  Scheduling/  ShiftNotices/  Staff/  TimeAttendance/
│   │   └── <Module>/
│   │       ├── Contracts/                   service interfaces
│   │       ├── DTOs/                        typed data passed between layers
│   │       ├── Http/{Controllers,Requests,Resources}/
│   │       ├── Models/
│   │       ├── Services/
│   │       └── <Module>ServiceProvider.php
│   ├── Jobs/                                GenerateScheduleSuggestion (§28.11), SendWebPushNotification
│   ├── Notifications/                       ScheduleChanged, ScheduleCorrected, UserInvited, the Web Push channel
│   ├── Models/User.php
│   └── Http/Controllers/Controller.php
├── config/{planner,scheduling_rules}.php
├── database/{migrations,seeders,factories}/
├── routes/api.php                           every endpoint, under /api/v1 (§18)
└── tests/{Feature,Unit,Support}/

planner/                                     the roster planner service (§28)
├── roster/{problem,model,report,server}.py
└── tests/

frontend/src/                                §8.2
```

Folders only some modules have: `Scheduling/RuleEngine` (§9.3) and `Scheduling/Exceptions`, `Scheduling/Exports`, `Reporting/Exports`, `TimeAttendance/{Imports,Parsing}`, `Staff/Support`.

### 9.3 Rule Engine Architecture

Strategy pattern under `app/Modules/Scheduling/RuleEngine/`:

- `Contracts/SchedulingRule.php` - interface: `evaluate(EmployeeScheduleContext $context): RuleResult`
- `Rules/MaxWeeklyHoursRule.php` - the week's hours plus the candidate's must stay within `employment_terms.max_weekly_hours` (default 40, overridable higher or lower per person); a shift and the tasks held during it count once (`EffectiveWorkedHoursCalculator`)
- `Rules/MinRestBetweenShiftsRule.php` - at least 11 hours between two shifts, also across two weeks' schedules; enabled. The ATW's once-a-week reduction to 8 hours is deliberately not implemented (user decision).
- `Rules/ConsecutiveNightShiftsRule.php`, `Rules/WeeklyMandatoryRestDayRule.php` - skeleton classes, registered but `enabled => false` in `config/scheduling_rules.php`. Their `evaluate()` throws if ever called, so they can never silently pass or fail; they are activated later by filling in their logic.
- `RuleEngine.php` - runs every enabled rule from `config/scheduling_rules.php` for a candidate assignment and returns a `RuleResult` collection. A violation is surfaced as a UI warning, never a hard database constraint - the planner can consciously override it.

Generation doesn't go through the RuleEngine: the roster planner keeps hours, rest and shift types in its own model (§28). The RuleEngine checks manual edits and screens the alternatives offered for a slot (§27.3).

### 9.4 Service Layer

The main services, each in its module (most behind a contract):

- `ScheduleSuggestionService` - generate: asks the roster planner for leads and operators (`RosterPlanner`, `RosterPlannerClient`), places them and the secondary tasks (§27.1); it runs on the queue, its runs tracked by `ScheduleSuggestionRuns` (§28.11)
- `ScheduleService` - the schedule's status machine (submit, approve, reject, unlock - §12.3d), the version bump on a correction (§12.7), and the notifications sent at approval
- `ShiftAssignmentService` - manual create, update, move and delete (§27.4)
- `AlternativeCandidateService` with `SlotCandidateRanker` - who else could take a slot (§12.2a)
- `MandatoryCoverageChecker` (§12.3b), `LeaveConflictChecker` (§12.3c), `ScheduleAcknowledgmentService` (§12.7)
- `EmployeeFairnessScoreService`, `RoleRotationService`, `EffectiveWorkedHoursCalculator` (§12.6, §27)
- `RuleEngine` (§9.3)
- `NotificationDispatchService` - wraps Laravel's notifications for email + Web Push, queued (§20)
- `ReportingService` with `ReportExport` - the report and its PDF/Excel export (§14)
- `WeeklyScheduleSheetService` with `WeeklyScheduleExport` - the printable weekly plan (§12.8)
- `TimeClockImportService` - attendance import, preview then commit (§13a)
- `ShiftNoticeService` with `ShiftNoticeEligibilityChecker` (§13b)
- `LeaveRequestService` with `AnnualLeaveNoticeChecker` (§13.6) and `AnnualLeaveScheduleConflictChecker` (§13.5)
- `DashboardService` - the dashboard summary and planning calendar (§10A.1)

---

## 10. Page Map

Admin routes (desktop), for an account with the `admin` or `super_admin` role:

- `/login`, and `/complete-invitation` (an invited person sets their password, §10A.6a)
- `/` - admin dashboard (§10A.1)
- `/staff` - employee list/CRUD, invitations and accounts waiting for activation
- `/staff/:id` - employee detail: employment terms, qualified and preferred roles (§11a.3), availability, role exclusions, notes, linked account
- `/agencies` - temp agency list/CRUD
- `/lines` - production line list/CRUD
- `/roles` - role list/CRUD (line-specific and line-independent, §11a.2)
- `/shift-patterns` - shift pattern groups and their day/afternoon/night times
- `/pay-rate-surcharge-rules` - surcharge rules (§11.2c)
- `/leave-requests` - leave/sick tracking and approval
- `/shift-notices` - employees' sick/late notices to acknowledge (§13b)
- `/schedule` - weekly schedules: a week's plans, generate, and the grid (edit, submit, approve, print as PDF or Excel - §12.8). The week and the plan are passed as navigation state, not in the path.
- `/time-attendance` - attendance import and entries (§13a)
- `/company-settings` - company, fairness and roster planner settings
- `/reports` - headcount and cost report with PDF/Excel export (§14)

An employee's visibility scope (§15.2) has an endpoint (`PUT /users/{user}/visibility-scope`) but no screen yet.

Employee routes (PWA, mobile), for a `user` account, or an admin linked to an employee:

- `/me/dashboard` - greeting, today's shift, banners for a corrected schedule to acknowledge (§12.7), next leave, own details, shortcuts to request leave or report sick/late
- `/me/schedule` - the week's schedule; its content depends on `visibility_scope` (own / line / company)
- `/me/leave-request` - request annual leave, and see own requests (§13.6)
- `/me/shift-notice` - report sick or late for an upcoming shift (§13b)

Any other path goes back to `/`; a `user` account opening an admin route lands on its `/me` pages.

---

## 10A. Wireframe-Level Screen Descriptions

### 10A.1 Admin Dashboard

As built, desktop, top to bottom:

1. a two-thirds-wide column with the planning calendar, next to a "pending" card:
   - **planning calendar:** the weeks from 2 back to 6 ahead (`GET /dashboard/planning-calendar`), each with its plans as status badges (draft/proposed/approved, or "no plan"); the current week is highlighted, and a click opens that week on `/schedule` (directly its plan when it has exactly one). Below it, the current week's state: how many mandatory stations are still open, or that it's approved.
   - **pending:** links to what waits for an admin - leave requests (§13), shift notices (§13b), accounts waiting for activation
2. KPI cards: active staff (with the vast/uitzendkracht split), employees without an account (§11.2b), active lines
3. who is on leave this week
4. a setup card listing the lines and whether each is active

Layout rules:

- pending items must be visible without navigating away, since they affect the plan
- every number on this screen must trace to a real query against this product's own tables - if a metric would require data this product doesn't collect (production volume, equipment sensors, etc.), it does not appear here, even as a placeholder

### 10A.2 Weekly Schedule Grid (Admin)

Desktop order from top to bottom:

1. week selector and schedule status (draft/proposed/approved) with an approve action, disabled with an inline reason while a mandatory-coverage station is unfilled (§12.3b)
2. "Generate Suggestion" action, scoped to selectable lines/shifts, with a `ranking_mode` toggle ("Fair" vs "Cost-based") the planner picks before generating. Each ticked line, and the line-independent roles, get a card with their own day x shift grid, and under it each station and task can be left out on single shifts (§28.9 item 1)
3. the grid itself: rows grouped by line (plus a leadership/unassigned group), columns = the 7 days of the week; a cell can show one or more assignments (each showing shift time, role/position label, and a station-vs-secondary-task visual distinction when a person holds both at once), be blank ("vrij"), or be **unfilled** (§12.2a - a station slot the suggestion engine could not staff), with unfilled mandatory stations visually distinct from unfilled optional ones
4. a rule-violation panel/banner that lists any current violations with a jump-to-cell link
5. an unfilled-slots panel listing every slot the suggestion engine could not staff, separating **blocking** (mandatory-coverage) from advisory ones, each expandable into its ranked alternative-candidates list (§12.2a)
6. per-employee weekly hour totals in a summary column/row

Layout rules:

- the grid must clearly distinguish `auto_suggested` vs `manual` assignments (e.g. a small icon or border style) so the planner can see what they changed
- a cell in Vakantie or ziek state must be visually distinct from a normal shift cell and from a blank "vrij" cell, which must in turn be visually distinct from an **unfilled** slot (nobody qualified/available was found, vs. nobody was ever needed there)
- when an employee holds a station for only part of a shift (a manual time-split, §11a.3b), the cell must show the split visually (e.g. two stacked segments with their time ranges) rather than implying they held one role for the whole shift
- editing a cell must show any new rule violation inline, immediately, without a page reload
- every assignment card in the grid is draggable; dropping it onto a different line/shift/day cell moves that person there - see §12.3a for the full drag-and-drop behavior
- clicking an unfilled slot (or any filled slot, to ask "who else could do this?") opens the ranked alternative-candidates list (§12.2a) inline or in a side panel, showing each candidate's exclusion reason and rank
- each candidate in that list and in the assignment form shows their hours in this plan this week against their contract (e.g. `32 / 40h`, a shift and the tasks held on it counted once), then what they are ranked by: this shift's cost in cost mode, or in fair mode their fairness points (`202 pts` - weighted hours over the last 8 approved weeks plus this week). The points are deliberately not shown in hours: shown as `202h` they read as this week's hours (user-reported, 2026-11-17)

### 10A.2a Roles (Admin)

Desktop order from top to bottom (list):

1. filter bar: line (or "line-independent"), role kind (station/secondary task)
2. table grouped by line (then a line-independent group), each row showing name, kind, and (for a station) whether it requires coverage, or (for a secondary task) its attachment mode and target

Desktop order from top to bottom (form):

1. name and line selection (or "line-independent")
2. role kind selector (station / secondary task) - selecting one changes which of the following fields appear
3. if station: a `requires_coverage` toggle (on by default)
4. if secondary task: an attachment mode selector (station-attached, with a station picker limited to the same line if one is chosen; line-attached; unattached)

Layout rules:

- the form must not show `requires_coverage` for a secondary task, and must not show the attachment mode selector for a station - these fields are mutually exclusive by role kind, not just conditionally relevant
- when attachment mode is "station-attached," the station picker should only list stations on the same line as this secondary task (or, if this task is being created as line-independent, only line-independent stations - though this combination is expected to be rare per §11a.2)

### 10A.2b Pay Rate Surcharge Rules (Admin)

Desktop order from top to bottom (list):

1. table: name, day(s) of week, time window, surcharge percentage, active status

Desktop order from top to bottom (form):

1. name
2. day(s) of week - multi-select (e.g. checkboxes for Mon-Sun)
3. start time / end time (a time range picker; crossing midnight is allowed and handled the same way as `shift_patterns`, §10A - no separate "crosses midnight" toggle needed, it's derived from the times)
4. surcharge percentage (numeric input, e.g. "25" for +25%)

Layout rules:

- the list should make it easy to spot overlapping rules at a glance (e.g. sorted by day, then start time) since §11.2c's "highest surcharge wins" behavior means overlaps are a normal, expected configuration, not a mistake to prevent
- this screen has no direct relationship to the employee list - it configures rules that apply automatically wherever they overlap a shift, not per-employee

### 10A.3 Staff List / Detail (Admin)

Desktop order from top to bottom (list):

1. filter bar: employee type (vast/uitzendkracht), agency, line, active/inactive
2. table: name, type, agency (if any), default line, active status
3. accounts waiting for activation: invited people who have set their password (§10A.6a)

Desktop order from top to bottom (detail):

1. identity block (name, contact, phone, email)
2. linked account block: shows the currently linked `user` (name/email) if any, with a "Link account" search/dropdown (searching existing users by name/email) when none is linked, or an "Unlink" action when one is - see §11.2a; it can also invite a new account by email (§10A.6a)
3. employment block (type, agency if applicable, hourly rate, default line)
4. employment terms block (max weekly hours, effective dates)
5. qualified roles block: a checklist/multi-select of all `roles` (grouped by line, plus a line-independent group, and within each group separated into stations vs. secondary tasks) showing which ones this employee is currently qualified for, editable inline; a star next to each qualified station marks it preferred (§11a.3)
6. availability: the day + shift-type combinations they can't work (§17.5d)
7. role exclusions: roles they must never get, even if qualified (§17.5e)
8. admin notes

Layout rules:

- employment terms must be visibly editable independent of the base identity fields, since they change on a different cadence
- the qualified roles block must make the line-specific vs. line-independent distinction visually obvious (e.g. grouped headers), since "Dough Prep - Line 1" and "Dough Prep - Line 3" look similar but are unrelated qualifications (§11a.2)
- the qualified roles block must also make the station-vs-secondary-task distinction visible, since a secondary task qualification is meaningless without an accompanying station qualification (§11a.3b)
- the linked account block reads as "not linked yet" (§11.2b) rather than an error - it's outstanding work for the admin to eventually resolve, not a broken state, and does not block anything on this screen

### 10A.4 Leave Requests (Admin)

Desktop order from top to bottom:

1. filter by status (pending/approved/rejected) and by type (Vakantie/ziek/other)
2. table: employee, type, date range, status, approve/reject actions

Layout rules:

- pending requests must be sorted to the top by default, since they are the actionable ones

### 10A.4a Time Clock Import (Admin)

Desktop order from top to bottom:

1. shape selector: "Simple" vs "Detailed" (§13a.3), chosen before a file can be uploaded
2. file upload control
3. column-mapping step: once a file is selected, its header row is shown so the admin can map file columns to the fields the chosen shape needs (employee identifier, date, and either clock-in/clock-out/break-minutes for Simple, or event-time/event-type for Detailed)
4. an import summary after processing: counts of imported/skipped rows, and a list of per-row errors with enough detail to fix and re-upload (§13a.4)
5. a plain list/table of already-imported entries below, filterable by employee and date range, each row editable inline (§13a.4's manual-correction path)

Layout rules:

- the shape selector must be answered before the column-mapping step appears - the two shapes need different columns, so showing both at once would be confusing
- per-row errors must reference the source file's row number, since that's what the admin will use to find and fix the problem in their original export

### 10A.5 Reports (Admin)

Desktop order from top to bottom:

1. date range selector (week or month)
2. headcount-per-line-per-shift summary
3. cost breakdown: permanent vs. agency, with a per-agency subtotal
4. export actions (PDF, Excel)

### 10A.6 Employee Schedule View (PWA, Mobile)

Mobile order from top to bottom:

1. current week label, with prev/next week navigation
2. today's shift highlighted at the top if one exists this week
3. a simple 7-day list (not a dense grid): day, shift time, line, task if applicable, or "day off" / "vacation" / "sick" state
4. (if `visibility_scope` is `line` or `company`) a toggle or section grouping to see other employees' shifts within the granted scope

Layout rules:

- default view on load is always "my own shifts", even if the user has broader visibility - broader scope is an expansion, not the default
- this screen must be installable as a PWA and usable offline for the currently-cached week

### 10A.6a Account Creation

Accounts are created by invitation, not by a registration form:

1. on an employee's detail page (§10A.3), the linked-account block either links an existing user or invites a new one: name and email (by default the employee's). `POST /users/invite` creates the user without a password, links them to the employee and emails them an invitation link (`UserInvited`, email only)
2. the link opens `/complete-invitation?token=...`, where the invited person sets their password (twice) and picks their language - one of the six supported locales (§21a.4), required, no default selected
3. on success the page shows the install step (`InstallPrompt`, §21.2a): a short explanation of why installing the app matters, then on a detected Android/Chrome-family browser an "Add to Home Screen" button, and on iOS/Safari a small numbered visual guide (Share icon → "Add to Home Screen")
4. the account stays inactive until an admin activates it from the staff page's pending-activation list (`POST /users/{user}/activate`); then the person can log in

Layout rules:

- the install step must read as a helpful recommendation, not a gate - nothing waits on whether the app is installed
- the page's copy, the install step included, follows the language picked in step 2 (§21a.3)

---

## 11. Staff & Agencies Module Specification

### 11.1 Goal

Maintain an accurate, typed record of every person who can be scheduled, including which temp agency they come through if any, and what their personal scheduling limits are.

### 11.2 Required Behavior

- an employee is either `vast` (permanent) or `uitzendkracht` (temp-agency); this is a single enum field, not a role hierarchy, because scheduling rules apply identically to both types (confirmed with the user) - the only difference is cost and agency attribution
- `flex` and `VZM`, observed as informal labels in the factory's current paper schedule, are both temp-agency categories and are represented as rows in the `agencies` table, not as special-cased employee types
- an agency-linked employee must have an `agency_id` and an `hourly_rate` (temp-agency staff are always billed hourly)
- a permanent (`vast`) employee has a `pay_type` of either `hourly` (with `hourly_rate` set) or `monthly` (with `monthly_salary` set), so cost-based scheduling (§12.2) has a real per-hour cost to compare even for salaried staff (a monthly salary is converted to an effective hourly cost using the employee's contracted hours, for ranking purposes only - it is not a payroll calculation)
- a `default_line_id` on an employee is a weighting/default hint only for the suggestion engine - it never hard-restricts which line an employee can be assigned to, since the real schedules show staff moving between lines within the same week (the roster planner doesn't read it; its line preference comes from the preferred stations, §11a.3)
- leadership/management staff (e.g. "Leiding" in the current paper schedule) are modeled as employees with `default_line_id = null`
- separately from `default_line_id`, each employee has an explicit set of **qualified roles** (see §11a) - which line-specific or line-independent positions they are allowed to be automatically scheduled into

### 11.2a Employee-User Account Linking

An `employee` (the scheduling record: name, type, agency, pay, qualifications) and a `user` (the login account: email, password, locale, visibility_scope, role) are created independently, in either order, and are not linked automatically. The relationship is asymmetric: a `user` is not required to have a linked `employee` (e.g. an admin-only account with no scheduling record of its own), but every `employee` is **expected**, eventually, to have a linked `user` - that's the whole point of the link, since it's what lets that person log in and see their own schedule (§15).

- an admin can create an `employee` record with no linked account yet - this is a normal, temporary state (the account may not be set up yet), not a permanent one, and is surfaced accordingly (see below), not silently accepted as fine forever
- an admin can separately create a `user` account (their own, or on behalf of an employee) at any time, independent of whether an `employee` record exists yet
- linking the two is a **manual, explicit admin action**: from the employee detail screen (§10A.3), the admin selects an existing `user` from a search/dropdown and assigns it to that employee's `user_id` (§17.3) - there is no automatic matching by email or any other heuristic, since the user explicitly confirmed this should stay under admin control rather than being inferred
- unlinking is equally explicit - the admin can clear an employee's linked `user_id` without deleting either record
- a `user` can be linked to at most one `employee` (enforced as a unique constraint on `employees.user_id` where not null); an `employee` has at most one linked `user_id` by definition (it's a single column)
- until an employee is linked to a user account, that person has no way to log in and see their own schedule - they still appear normally in the admin's scheduling grid and reports, since scheduling never depends on the link, but this state is visible to the admin as outstanding work (see §11.2b), not hidden
- this is deliberately **not** a hard block anywhere: an unlinked employee can still be scheduled, and a schedule can still be approved, with unlinked employees in it - the visibility described in §11.2b is informational, prompting the admin to eventually close the gap, never preventing anything

### 11.2b Surfacing Unlinked Employees

Because every employee is expected to eventually have a linked account, the admin needs to see at a glance who's missing one, without it blocking anything:

- the staff list (§10A.3) shows a distinct badge (e.g. "No account") on any employee row with `user_id = null`
- the admin dashboard (§10A.1) shows a count of employees with no linked account, alongside the other outstanding-work counters already specified there (pending leave requests, rule violations)
- this count and badge are purely informational - no workflow in this product requires resolving it before proceeding (see §11.2a)

### 11.2c Pay Rate Surcharge Rules

The base `hourly_rate`/`monthly_salary` on an employee (§11.2) is not the whole cost picture: the user confirmed that pay is higher for certain days and time windows (e.g. weekends, night hours), and rather than hardcoding a fixed set of bands (weekday/night/Saturday/Sunday), the admin defines this as its own configurable rule table - a **pay rate surcharge rule** - so the specific bands and percentages can be changed without a code change.

- a **surcharge rule** consists of: which day(s) of the week it applies to (multi-select, e.g. "Saturday", or "Monday-Friday"), a start time and end time (may cross midnight, e.g. 18:00-06:00), and a surcharge percentage (e.g. 25 meaning +25% over the base rate)
- surcharge rules apply to **both** `pay_type = hourly` and `pay_type = monthly` employees - for hourly employees they increase the effective rate for the overlapping portion of a shift; for monthly employees they apply as an overtime-style premium on top of the salary-derived effective hourly cost (§11.2), for the overlapping portion only - a monthly employee's fixed salary itself never changes, only what a surcharge-covered shift is considered to *cost* for scheduling/reporting purposes
- a rule is not all-or-nothing against a whole shift: if a shift only partially overlaps a rule's time window (e.g. an 8-hour shift where only the last 2 hours fall in a 18:00-06:00 window), the surcharge applies only to the overlapping hours - the shift's cost is computed by splitting it into segments against all applicable rules and summing the segment costs
- **when multiple rules overlap the same time segment** (e.g. a Saturday-night hour matches both a "Saturday" rule and a "nightly 18:00-06:00" rule), only the single **highest** surcharge percentage among the overlapping rules applies to that segment - surcharges do not stack/add
- a segment with no applicable rule is costed at the employee's plain base rate (0% surcharge)
- this feeds directly into `cost`-mode ranking (§12.2) and into cost reporting (§14): the "effective hourly cost" for a given candidate slot is no longer a single static number per employee, but is computed per shift instance from the base rate plus whatever surcharge rules overlap that specific day/time

### 11.3 Acceptance Criteria

- an admin can create, edit, and deactivate an employee of either type
- an admin can create and edit agencies, and link/unlink an employee to one
- an admin can link an existing user account to an employee record, and later unlink it, without either record being deleted
- creating an employee record never requires a user account to exist, and creating a user account never requires an employee record to exist
- an employee with no linked account is visibly flagged (staff list badge, dashboard count), without being blocked from scheduling or reporting
- an admin can set and later change an employee's `max_weekly_hours` without losing the history of the previous value (see §17, `employment_terms`)
- an admin can view and edit an employee's qualified roles (§11a) from the employee detail screen
- an admin can create, edit, and deactivate pay rate surcharge rules (day(s), time window, percentage), and a shift's computed cost reflects whichever rules overlap it, splitting and summing by segment where a shift only partially overlaps a rule

---

## 11a. Roles & Competency Matching Module Specification

### 11a.1 Goal

Model the fact that not every employee can safely or legally be put into every position, and stop the suggestion engine from proposing assignments outside what a person is actually qualified to do - while still letting the admin override this manually when they know better than the system does.

### 11a.1a Setup Order

The admin configures the factory's structure in a specific, dependency-driven order, reflected in the Build Order (§24) and enforced loosely by the UI (later screens reference earlier ones):

1. **Lines** (§17.5) - the physical production lines exist first, since almost everything else attaches to one.
2. **Work stations** (`role_kind = station`, §11a.2) - created next, each usually (not always) tied to one line, so line-based cost and headcount reporting (§14) can attribute a station's cost to its line.
3. **Secondary tasks** (`role_kind = secondary_task`, §11a.2) - created after stations, since a secondary task can optionally reference a station, a line, or neither (§11a.2).
4. **Employees** (§11) - created last among these, since qualifying an employee (§11a.3) requires the stations and secondary tasks to already exist to check boxes against.

### 11a.2 Role Types

A **role** represents a position an employee can be assigned to, and comes in two kinds along two independent axes.

**By scope:**

- **line-independent roles** - apply across the whole factory regardless of which line the shift is on (e.g. "Shift Supervisor" / "Vardiya Şefi")
- **line-specific roles** - apply only to one particular line, and qualification on one line does not imply qualification on another (e.g. "Dough Prep - Line 1" and "Dough Prep - Line 3" are two separate roles, even though they sound like the same task - an employee qualified for one is not automatically qualified for the other, since the user explicitly confirmed a person qualified for dough prep on one line may not be qualified on a different line)

**By kind** (`role_kind`):

- **station** - a physical work position on the line that the shift genuinely cannot run without (e.g. "Dough Prep", "Cutting", "Dipping"). Almost always line-specific in practice (so line-based cost/headcount reporting, §14, can attribute its cost correctly), though the data model does not forbid a line-independent station. A station role is flagged `requires_coverage = true` by default and drives the mandatory-coverage behavior in §11a.3a. An employee can hold exactly one station at any given moment in time within a shift (§11a.3b) - stations are mutually exclusive at the same instant.
- **secondary task** - an additional responsibility layered onto whoever is already working a station during that time (e.g. "Silo Watch," "Sourdough Lead"). A secondary task assignment always requires the employee to already hold a station assignment for the overlapping time window - it cannot exist on its own. Unlike a station, a secondary task's *attachment* is one of three independent modes, set on the role itself via `attachment_type`:
  - **station-attached** (`attachment_type = station`, with `attached_station_role_id` set) - only makes sense alongside one specific station (e.g. a task that only applies while working "Dipping" on Line 3)
  - **line-attached** (`attachment_type = line`, with `line_id` set) - can be layered onto any station on that one line, but not on other lines
  - **unattached** (`attachment_type = none`) - fully independent of line or station, available to be layered onto anyone holding any station anywhere (e.g. "Shift Supervisor")

This replaces the earlier free-text `station` field (previously seen on `shift_assignments`, e.g. `"deeg"`, `"snij"`, `"doop"`, `"draai"`) with a structured, queryable concept: those station labels observed in the factory's paper schedule become actual `roles` records with `role_kind = station`, most of them line-specific.

### 11a.3 Employee-Role Qualification

- an employee can be qualified for any number of roles, via a simple many-to-many mapping (`employee_scheduling_roles`, covering both line-specific and line-independent roles - see §17.5b)
- the suggestion engine (§12.2) will only ever automatically propose an employee for a role they are qualified for
- an admin can add or remove an employee's qualifications at any time from the employee detail screen (§11.3) or from a dedicated role-management screen
- **preferred stations (user decision, 2026-11-09):** among their qualified stations, an employee can have one or more preferred ones (the star next to the station in "Qualified roles"; `is_preferred` on the pivot). People can work several lines, but the roster planner keeps them on a preferred station, or else on a preferred station's line, and only moves them to another station or line when a higher rule needs it - coverage, one shift type a week, contract hours, the weekly rotation (§28.2 tier 6). Moved behind the rotation on 2026-11-11: with preference first, an operator preferring a station whose leftover shifts were always nights stayed on nights three weeks running. Never a restriction; someone with no preferred station is equally happy anywhere they're qualified

### 11a.3a Mandatory Coverage for Station Roles

- when creating or editing a **station** role, the admin sets `requires_coverage` (default `true` for stations, always `false` for secondary tasks): if enabled, the suggestion engine must place at least one qualified, rule-compliant employee into that station for every shift it is scheduled to run, and **the schedule cannot be approved while a `requires_coverage` station has zero assignments** for a shift it covers - this is a hard block on approval, not a dismissible warning, since the user was explicit that a mandatory station must always have someone assigned
- if `requires_coverage` is on and the suggestion engine's candidate pool for that station/shift/day is empty, the schedule is not silently left incomplete - it surfaces in the unfilled-slots panel (§12.2a) as a blocking item, distinct from a normal (non-blocking) unfilled slot, and the planner must resolve it (via the alternative-candidates list, a manual assignment, or an explicit qualification override) before approval will succeed
- a **secondary task**'s coverage is never mandatory in this sense - `requires_coverage` is not offered as an option when `role_kind = secondary_task`, since a secondary task's presence depends entirely on whether the underlying station assignment exists

### 11a.3b Multiple Roles Per Person & Time-Split Assignments

- a single employee can hold **more than one role within the same shift**, but never more than one **station** at the exact same moment - stations are time-exclusive, secondary tasks are not (an employee can hold one station plus any number of secondary tasks concurrently, since a secondary task rides on top of an existing station assignment rather than competing with it)
- a `shift_assignment` for a station role may cover only part of a shift's full time range: the admin can manually split a shift into consecutive, non-overlapping time segments and assign a different station to each (e.g. Ahmet on "Dough Prep" for the shift's first 2 hours, then "Cutting" for the remaining 6) - see the `starts_at`/`ends_at` fields added to `shift_assignments` in §17.8
- the suggestion engine itself never generates a time-split assignment automatically - splitting a shift into multiple station segments is always a manual, deliberate admin action (via the assignment form or by editing an existing assignment's time range); the engine's automatic suggestions always cover a station role for the assignment's full shift duration
- the application layer must reject any attempt to create two station assignments for the same employee with overlapping time ranges on the same day, while explicitly allowing overlapping **secondary task** assignments (since those don't compete with a station) and allowing a secondary task assignment to overlap its own underlying station assignment (that's the expected, required relationship)
- a station role can have **more than one employee assigned to it at the same time** - `requires_coverage` guarantees a minimum of one via the suggestion engine, but the admin can manually add additional people to the same station/shift/day without limit

### 11a.3c Secondary Task Assignment: Fairness & Line Priority

Once the suggestion engine has filled all station slots for a day/shift (§12.2, step 3), it makes a second pass to auto-assign secondary tasks, governed by two rules working together:

- **Line priority first**: for a **line-attached** secondary task (§11a.2), the candidate pool is restricted, before ranking, to employees who already hold a station assignment on that task's line for the overlapping time window - an employee working a different line that shift is never considered for it. A **station-attached** task is restricted the same way, but further narrowed to employees currently holding that exact station. An **unattached** task's candidate pool is simply everyone qualified and already holding some station that shift (any line).
- **Fairness second**: within whatever candidate pool the priority rule above produces, the employee with the fewest total secondary-task assignments **so far**, counted across all secondary task types combined (not per-task-type - confirmed by the user, since a person who picks up many different small tasks should still be treated as already carrying a fair share), is selected. This reuses the same `fair` scoring concept as station assignment (§12.2) but with a separate counter - a person's number of station shifts and their number of secondary-task assignments are tracked and balanced independently, since one is mandatory coverage and the other is supplemental load.
- Both rules apply regardless of the schedule's `ranking_mode` (§12.2) - fairness for secondary tasks is not affected by choosing `cost` mode for station assignment, since cost-based station selection and fair secondary-task distribution are answering different questions (who's cheapest to staff a mandatory position vs. who's least loaded with extra duties).
- Like stations, this automatic pass only ever assigns **qualified** employees (`employee_scheduling_roles`, §11a.3); if no qualified, line-eligible candidate holds a station that shift, the secondary task slot is left unfilled and appears in the unfilled-slots panel (§12.2a) as advisory (never blocking - only station `requires_coverage` blocks approval, §12.3b).
- the planner can always manually reassign a secondary task afterward, same as any other assignment (§12.3, §12.3a)

### 11a.4 Admin Override

- the suggestion engine's role restriction is a **soft rule for automatic suggestions only** - it is not a hard database constraint on `shift_assignments`
- an admin can still manually assign (via the assignment form, §12.2a, or via drag-and-drop, §12.3a) any employee to any line/role combination they are not qualified for; this is flagged the same way other manual overrides are (visually distinct, logged), but never blocked
- assigning an employee to a role they aren't qualified for does **not** automatically grant them that qualification going forward - qualification is managed explicitly, separately from any single assignment

### 11a.5 Acceptance Criteria

- creating a role can be scoped to one specific line or left line-independent
- creating a role sets its `role_kind` (station or secondary task); `requires_coverage` is only configurable for stations
- the suggestion engine never proposes an employee for a line-specific role they aren't qualified for on that specific line
- an admin can still manually place an unqualified employee into a slot, with the system clearly indicating this is a qualification override
- when no qualified candidate exists for a slot, the system surfaces the ranked alternative-candidate list from §12.2a instead of silently leaving the slot empty
- a schedule with an empty `requires_coverage` station for a scheduled shift cannot be approved until it is resolved
- an employee can never end up with two overlapping station assignments on the same day, but can hold a secondary task at the same time as their station, and can hold a station across a split time range with a different station before/after
- a station can have multiple employees manually assigned to it at once, even though the suggestion engine only guarantees one

---

## 12. Weekly Scheduling Module Specification

### 12.1 Goal

Let a planner generate a rule-aware draft for a given week across 3 lines and 3 shifts, edit it, and approve it - replacing the manual paper/Excel process while keeping the planner as the final decision-maker.

### 12.2 Suggestion Generation Flow

`ScheduleSuggestionService`:

1. Input: `week_start_date`, which lines/shifts/roles to generate for, and a `ranking_mode` chosen by the planner: `fair` or `cost` (this mode governs **station** assignment only - secondary-task assignment always follows the fixed fairness logic in §11a.3c regardless of `ranking_mode`).
2. Build the eligible candidate pool per slot: `employees.is_active = true` AND no approved leave/sick record covering that specific day (`leave_requests.start_date <= work_date <= end_date AND status = 'approved'`), computed independently per day since a person may be eligible some days of the week and not others, **AND qualified for the slot's role** per `employee_scheduling_roles` (§11a.3) - a slot for a line-specific role only considers employees qualified for that exact line+role combination; a slot for a line-independent role considers anyone qualified for that role regardless of line.
3. For each day x line x shift x **station**-role slot: run the `RuleEngine` against each qualified candidate (would assigning this slot exceed this person's `max_weekly_hours`?), drop rule-violating candidates, then rank the remainder according to `ranking_mode` and select exactly one employee for that slot (the engine always aims to satisfy `requires_coverage` with one person per station - a manual step is required afterward to add a second person to the same station, per §11a.3b):
   - `fair` - fewest hours assigned so far this week wins (the original, default fairness score)
   - `cost` - lowest computed cost wins for that specific slot's day/shift: the candidate's base rate (agency `hourly_rate`, or permanent staff's `hourly_rate`/salary-derived effective hourly cost, per §11.2) plus whatever pay rate surcharge rules overlap that slot's time segments (§11.2c) - this is why cost is computed per slot instance rather than looked up as a flat per-employee number; ties broken by the `fair` score so cost mode does not repeatedly overload the single cheapest person
4. Once all station slots for a day/shift are resolved (filled or flagged unfilled), make a second pass to auto-assign **secondary task** slots per the line-priority-then-fairness logic in §11a.3c.
5. Write the selected assignments into `shift_assignments` with `status = proposed`, `source = auto_suggested`, each covering the slot's full shift duration (`starts_at`/`ends_at` left null - see §17.8).
6. The planner reviews the grid, edits freely (any manual change is marked `source = manual`; the `RuleEngine` re-evaluates on every edit and updates the violation panel), then calls "Approve," which transitions `schedules.status = approved` and triggers §12.4 - unless a mandatory-coverage station is still unfilled, per §12.3b.

**Superseded (2026-10):** steps 2-5's slot-by-slot ranking were replaced by the roster planner (§28). It solves several weeks at once, with the same fair or cost choice (§28.10). The ranking above survives only to order the alternatives offered for an open slot (§12.2a).

### 12.2a Unfillable Slots & Alternative Candidates

If step 2 above produces zero qualified, rule-compliant candidates for a given day x line x shift x station slot, the suggestion engine does not just leave it silently blank:

- the slot is flagged as **unfilled** in the resulting draft, distinct from an intentionally-unstaffed slot; if the station's `requires_coverage` is `true` (§11a.3a), it is additionally flagged as **blocking** - it will prevent approval per §12.3b until resolved, whereas a non-mandatory unfilled slot is advisory only
- the API response and the schedule grid surface a **ranked alternative-candidates list** for that specific slot: every employee who is *not* qualified for that exact line+role (or who *would* violate a rule, e.g. exceed `max_weekly_hours`), ordered by the same `ranking_mode` the planner chose (fair or cost), each annotated with *why* they were excluded from the automatic pool (e.g. "not qualified for Dough Prep - Line 3", or "would exceed weekly hours by 4")
- this alternative list is advisory only - selecting someone from it and assigning them is a manual action (via the assignment form, §12.2b, or drag-and-drop, §12.3a) and is recorded as `source = manual` like any override
- the same alternative-candidate lookup is available on demand for any already-filled slot too (not just unfilled ones), so the planner can ask "who else, ranked, could go here?" before deciding to move someone via drag-and-drop
- from that same panel, the planner can also give the **currently-assigned** person a custom start/end time for that one shift (e.g. an 08:00-16:00 slot becomes 07:00-15:00 for just this person this day) without changing who's assigned - this reuses `shift_assignments.starts_at`/`ends_at` (§17.8's override columns, previously only set for flexible/day-specific-hours roles) and the existing `update` endpoint; "Reset to standard" clears the override back to the shift pattern's own hours

### 12.2b Manual Assignment Screen

In addition to editing cells directly in the grid or dragging cards, the admin has a dedicated assignment form (accessible from a grid cell or the alternative-candidates list) to assign a specific employee to a specific day/line/shift/role slot:

- the form defaults to showing only qualified, rule-compliant candidates for the selected slot
- a "show all employees" toggle reveals the full staff list, including unqualified employees, clearly marked as requiring a qualification override (§11a.4)
- submitting with an unqualified employee selected requires an explicit confirmation step (not a silent save), to avoid accidental qualification-bypassing assignments

### 12.3 Manual Editing Rules

- a rule violation blocks nothing - it is a visible warning only
- every edit re-runs the affected employee's rule checks so the violation panel is always current
- only a `draft` can be edited: an approved schedule is unlocked first (super_admin, §12.3d), which drops it back to `draft`; approving it again notifies its employees of the correction (§12.7)

### 12.3a Drag-and-Drop Editing

Once a suggestion has been generated (or at any later point while editing an existing schedule), the planner can move a person's assignment visually instead of using a form:

- every assignment card in the `WeeklyScheduleGrid` (§8.3) is draggable
- dropping a card onto a different line/shift/day cell re-assigns that person to the new `line_id`, `shift_pattern_id`, and/or `work_date` - a single drag can change any combination of the three (e.g. moving someone from Lijn2's morning shift on Tuesday to Lijn1's evening shift on Wednesday in one action)
- a drag-and-drop move is a `shift_assignments` update like any other manual edit: it is marked `source = manual`, the `RuleEngine` re-evaluates the moved employee immediately, and the violation panel updates without a page reload (§16.4)
- dropping onto an occupied cell does not silently overwrite the existing assignment - the UI must make clear whether the drop adds a second person to that slot or is rejected, depending on whether the slot still has open headcount (see open item on required headcount per slot, §26)
- dragging a card onto a blank cell ("vrij" for that person that day) creates a new assignment there; dragging a card off the grid entirely (e.g. onto a "remove" drop zone) deletes that assignment, returning the person to "vrij" that day
- dropping a card onto a cell whose line+role the dragged employee is not qualified for (§11a) does not get silently rejected or silently allowed - the drop shows an inline confirmation ("Ahmet is not qualified for Dough Prep - Line 3 - assign anyway?") before committing, so a qualification override via drag-and-drop is always a deliberate, visible decision, consistent with §11a.4
- drag-and-drop is available on the admin desktop grid only - it is not part of the employee-facing PWA view (§15), which is read-only

### 12.3b Approval Blocking for Mandatory Coverage

This is the **one exception** to the "violations are warnings, never blocks" philosophy that governs the rest of this spec (§4.2, §16.4): a `requires_coverage` station role (§11a.3a) with zero assignments for a shift it is scheduled to run makes that schedule **impossible to approve**, full stop - the "Approve" action is disabled and the reason is shown inline, pointing at the specific unfilled mandatory station(s) via the unfilled-slots panel (§12.2a).

This is a deliberate, narrow exception: the user was explicit that a station the shift genuinely cannot run without must always have someone assigned, unlike every other constraint in this system (max weekly hours, role qualification) where the admin's judgment can override the system's. The planner resolves a mandatory-coverage block the same way as any unfilled slot - accept an alternative candidate (§12.2a), manually assign someone including via a qualification override (§11a.4), or reduce the shift's planned coverage requirement - but cannot simply dismiss the warning and proceed.

### 12.3c Leave/Illness Conflict Check at Approval (Implemented)

A second, narrower approval block, alongside §12.3b's mandatory-coverage one: if a schedule being approved (draft/proposed, not yet published) still has an assignment for an employee who has since gone on approved leave or reported sick covering that `work_date` - the common case being the schedule was generated *before* the leave/sick request was approved, so the automatic candidate-pool exclusion in §12.2 step 2 never saw it - `ScheduleService::approve()` throws `ScheduleHasLeaveConflictsException` (`LeaveConflictChecker::conflictingAssignments()`) instead of approving.

- the API returns 422 with a `leave_conflicts` list (`LeaveConflictResource`: assignment, employee, role, line, work_date, `reason` of `approved_leave` or `sick_notice`)
- the grid surfaces this as a banner naming each conflicting assignment, with a "Reject with this reason" action that pre-fills the rejection note (§12.3's `reject()` flow) so the planner doesn't have to retype the conflict
- resolution is always manual: the super_admin rejects the schedule back to `draft` (the banner pre-fills the conflict as the reason), and the planner reassigns the slot and re-submits - there is no automatic reassignment, consistent with §4.2's "the planner is the final decision-maker"

This only covers a schedule that has **not yet been approved/published**; §12.7 covers the same underlying problem (illness discovered after a schedule is already live) for a schedule that's already approved.

### 12.3d Review Workflow (Implemented)

A schedule moves through three statuses; every transition is recorded in `schedule_status_events` (§17.11c):

| Action | Status change | Who | Endpoint |
|---|---|---|---|
| submit | `draft` -> `proposed` | admin or super_admin | `POST /schedules/{id}/submit` - clears `rejection_note` |
| approve | `proposed` -> `approved` | super_admin | `POST /schedules/{id}/approve` |
| reject | `proposed` -> `draft` | super_admin | `POST /schedules/{id}/reject` - `note` required, kept as `rejection_note` |
| unlock | `approved` -> `draft` | super_admin | `POST /schedules/{id}/unlock` - `note` optional |

- only a `draft` can be edited or deleted (`ShiftAssignmentService::assertScheduleIsEditable()`), and only a draft that was never approved can be regenerated (`was_approved_before`, §17.7)
- approve refuses with 422 when a mandatory station is still open (§12.3b, `blocking_slots`), when an assignment conflicts with approved leave or a sick notice (§12.3c, `leave_conflicts`), or when another plan of the same week is already approved
- approve records the week's fairness scores (§17.11b), bumps `version` on a correction and sends the notifications - `ScheduleChanged` on a first approval, `ScheduleCorrected` after that (§12.4, §12.7); unlock removes the fairness scores again

### 12.4 Notification Trigger

- a notification fires only for changes to an **approved** schedule (including the moment of initial approval), never for draft/proposed edits, to avoid spamming employees with every planning iteration
- the affected employee is the one whose `shift_assignments` row changed; if their `visibility_scope` is `line` or `company`, a change to another employee sharing their line during a week they're scheduled may also warrant a notification (see open items, §26)

### 12.5 Acceptance Criteria

- a planner can generate a full-week draft in under a few seconds for a normal-sized workforce
- the suggestion never proposes a slot for someone with approved leave/sick covering that day
- the suggestion never proposes a slot that would push someone over their personal `max_weekly_hours` (unless the planner manually overrides afterward)
- approving a schedule is a single explicit action, and cannot be un-done silently - clicking "Approve" always shows a confirmation dialog first ("Publish this schedule?" / a distinct correction-specific message when `was_approved_before` is true, per §12.7), so publishing to the whole workforce is never a single accidental click
- a planner can drag a person's assignment card from one line/shift/day cell to another and see the change persist and re-validate immediately

### 12.6 Fairness Rotation & Deterministic Ordering (Implemented)

**Status (2026-10): superseded for generation by the roster planner (§28); the rule-based generator was removed.**

What survives:
- item 3, the `employee_id` final tiebreak in the alternatives ranking;
- item 4, role rotation, which now only decides who gets a secondary task;
- item 7, the task-difficulty weighting of the fairness tally that orders alternatives and secondary tasks;
- the `MandatoryCoverageChecker` fix below.

Items 1, 2, 5 and 6 went with the generator: processing order, the min-hours top-up, weekly shift-type locks and premium rotation. Their settings went too: `home_pattern_strength`, the premium rotation flags, `topup_leave_day_threshold` and `day_priority_order`. The planner covers each of these goals in its own model: one shift type per week, contract hours, and fair nights, Sundays and Saturdays.

The rest of this section is the history of how the rule-based generator worked.

The fairness *score* in §12.2 step 3 (fewest cumulative weighted hours wins) was sound on its own, but a review of `ScheduleSuggestionService` - cross-checked against 13 weeks of the factory's real pre-app paper schedules (the same source material behind this document's scheduling terminology, per the Current Implementation Note) - found two kinds of gaps: the ordering *around* the score was not deterministic, and the score itself only measured total hours, not *which* hours (role, shift type, day type) a person kept getting. The paper schedules showed both failure modes already happening by hand: a few employees parked on the same role/shift for months (not explained by any availability constraint), and others switching between day/afternoon/night shift within a single week. All seven items below were built; an eighth (weekly shift-type locking) was added afterward once live generated schedules showed item 5 alone wasn't enough.

**Always-on correctness fixes** (no legitimate reason to disable any of these, so none are configurable):

1. **Constraint-based processing order for station/secondary-task roles.** `ScheduleSuggestionService::orderStationRolesByScarcity()` and `orderTopUpCandidatesByScarcity()` process roles/candidates most-constrained-first (fewest live eligible candidates first, reusing `buildCandidatePool()`), the same CSP technique `assignShiftLeadsForDay()` already used for shift leads - a candidate restricted to one viable slot is never consumed by a more flexible candidate processed first.
2. **Scarcity-weighted shortfall ordering in `topUpMinimumHours()`.** `orderTopUpCandidatesByScarcity()` sorts employees descending by `(min_weekly_hours shortfall) / (remaining eligible day/slot-type opportunities this week)`, not raw shortfall alone, so a shift-type-restricted employee's narrow window is never deprioritized behind someone with a bigger raw shortfall but far more remaining chances to close it.
3. **Deterministic final tiebreak.** `SlotCandidateRanker::sortCandidates()` falls back to `employee_id` ascending once every other ranking signal ties, so re-running `generate()` against identical data reproduces identical output.

**Admin-configurable fairness policies** (`CompanySetting` fields, edited from the Company Settings admin page's fairness panel - see §17.11a for the full field list):

4. **Role-specific rotation signal (`role_rotation_enabled`, default on).** `RoleRotationService::lastAssignedDatesByEmployeeAndRole()` tracks, per employee+`scheduling_role_id`, the most recent APPROVED `work_date` (all-time, no lookback window) - used as a ranking tiebreak (days since last did this exact role; never-done-it ranks as the longest possible gap) ahead of the plain fairness score's lower tiers, for both station/shift-lead ranking and secondary-task selection. Off lets a factory deliberately specialize an employee in one role instead of rotating them.
5. **Weekly shift-type lock (`home_pattern_strength`: weak/strong, default strong).** Originally designed as "promote the within-run home-pattern tiebreak higher in the cascade," but live generated schedules (user-reported: a single employee working day/afternoon/night on different days of the *same* week) showed that promoting a tiebreak **below** the fairness score has almost no effect - a continuous fairness score almost never ties exactly, so the tiebreak essentially never gets reached. The implemented mechanism instead: `ScheduleSuggestionService::assignWeeklyShiftTypeLocks()` runs once per `generate()` call, before any slot is filled, and locks each active employee to whichever of day/afternoon/night they've had the *least* weighted exposure to over the last 8 approved weeks (`EmployeeFairnessScoreService::recentDimensionScores()`'s `day`/`afternoon`/`night` dimensions), skipping any type they're unavailable for on every day of the week. With no prior approved-schedule history (every dimension ties at 0), the tie is broken by rotating the type list per employee (`employee_id % type_count`) rather than always picking the first-listed type, so a cold start still spreads employees across types instead of collapsing everyone onto one. `SlotCandidateRanker::sortCandidates()` ranks a lock match **ahead of the fairness/cost score itself** when `strong` - the actual fix for the reported bug - but this is a reordering within the already-eligible candidate pool, never an eligibility filter: a slot with zero lock-matching eligible candidates fills exactly as it would otherwise, so this can never leave a new slot unfilled. A type is ruled out for an employee's lock only if they're unavailable for it on every day of the week; a partial-week unavailability (e.g. a lead off on Mondays) leaves all types open.

   **Shift leads get two extra rules** (user-specified: a lead works one shift type the whole week, and spare days are spent as the second lead of that same shift). First, after the independent picks, `balanceShiftLeadLocks()` rebalances the leads' locks so each type has enough of its own leads to cover every day it runs: it repeatedly makes the single lock change that most reduces the lead-days no locked lead can cover (never one that merely moves a shortage to another type), ties going to the least recent exposure to the target type, then `employee_id`. Capacity per lead per type = the type's open days they aren't unavailable for, capped by how many shifts fit in their `max_weekly_hours`. Without this, independent picks once locked four leads 2 day / 2 afternoon / 0 night, so every night went to a lead locked elsewhere. Second, the top-up pass keeps a locked lead on their own type: `placeSecondShiftLead()` only places them as the second lead of their locked type (previously always the first type available, i.e. day - which once stacked 4 leads on one day shift), and `fillGenuineGapForTopUp()` only offers them gaps in that type.

   Measured on the real workforce (6 full-time leads, a week whose types run 6/6/7 days, 19 lead slots): locks end at 2 leads per type, every lead works a single type at 40 hours, the 11 spare lead-shifts become second leads within their own types (4 day / 4 afternoon / 3 night), no shift ever has more than 2 leads, and every lead slot is filled. A lead can still end up outside their type only if neither of that type's leads is available on some day (a genuine shortage - the ranking then falls back to whoever is free). Station operators are not rebalanced; their locks stay independent picks.
6. **Equalized rotation of premium-pay shifts (`fairness_sunday_rotation_enabled`, `fairness_premium_rotation_enabled`, default on).** `EmployeeFairnessScoreService::recentDimensionScores()` tracks four separate 8-week running tallies (`sunday`, `day`, `afternoon`, `night` - `day` added later alongside item 5 above, since item 5 needed it too). When a slot's own dimension applies (Sunday takes precedence over slot-type when both apply) and its flag is on, ranking uses that dimension's own tally instead of the blended fairness score, so the premium itself rotates evenly through whoever hasn't opted out (via ordinary `employee_unavailabilities`), independent of each person's unrelated weekday hours.
7. **Task-difficulty weighting (`scheduling_roles.fairness_weight`, default `1.0`).** Multiplied into the `$weightedHours` formula alongside `shiftTypeWeight`/`dayTypeWeight`. A secondary task normally adds zero marginal hours to `fairScores` (its shift's hours are already counted via the station assignment its holder also holds) - a non-default `fairness_weight` is the deliberate exception, crediting only the delta beyond that baseline so a harder/less-liked task tangibly counts as extra load without double-counting the shift. Opt-in per role from the Roles admin screen, no separate toggle.

None of these touch the `RuleEngine`, the DTOs, or the suggestion API contract (§18.5) - all eight live inside `ScheduleSuggestionService` and `SlotCandidateRanker`'s ranking/ordering logic plus the `CompanySetting`/`scheduling_roles` fields in §17.11a.

**Two bugs found and fixed while verifying this section against real generated schedules** (kept here since they're specific to this ranking machinery, not general-purpose fixes):

- **`MandatoryCoverageChecker` double-counted line-independent roles.** A line-independent role (`scheduling_roles.line_id = null` - Silo Takibi, Vardiya Sefi) has no line of its own, so `ScheduleSuggestionService::assignSecondaryTask()` resolves its concrete `shift_pattern_id` dynamically from whichever line the first already-present station assignment that slot happens to anchor to, while `MandatoryCoverageChecker` enumerated required slots using one fixed fallback line's pattern. When an occurrence was genuinely filled via a *different* line's pattern for that slot_type, the checker didn't recognize it as satisfied and phantom-flagged it unfilled anyway - at one point responsible for 100 of 210 "unfilled" slots across a 10-week test batch. Fixed by matching line-independent roles on `slot_type` alone rather than the exact `shift_pattern_id`.
- **`fillGenuineGapForTopUp()` never retried the secondary tasks attached to a station it just filled.** `placeTopUpAssignment()` (the redundant-second-person top-up path) already retried attached secondary tasks right after placing a station; `fillGenuineGapForTopUp()` (the far more common genuine-gap top-up path) didn't, so a secondary task whose only possible host station was itself a genuine gap stayed unfilled forever, even after top-up closed that exact station gap moments later with a qualified holder. Fixed by mirroring `placeTopUpAssignment()`'s retry after a station placement.

### 12.7 Correcting an Already-Approved/Published Schedule (Implemented)

§12.3c handles a leave conflict discovered before approval; this section handles the same underlying problem (illness, an emergency, a scheduling mistake found late) **after** a schedule is already `approved` and employees have been notified. The user's requirement was explicit and three-part: version the correction, notify everyone who was on the original plan, and track who has actually acknowledged seeing the correction - not just that a notification was sent.

**Versioning.** `schedules.version` (integer, default 1) increments by exactly one each time an already-approved schedule is corrected and re-approved. The correction cycle itself reuses the existing unlock -> edit -> re-approve flow (§12.3d's `ScheduleService`) unchanged - `unlock()` drops status back to `draft` (with an optional note), the planner edits manually (a corrected schedule can never be regenerated via "Generate Suggestion" again, per `was_approved_before`/`canBeGenerated()` in §27), then `approve()` runs again. `approve()` detects a correction via the schedule's own pre-existing `was_approved_before` flag (true means this is at least the second approval) and bumps `version` only in that case - a schedule's first-ever approval stays at version 1.

**Correction notification.** A first approval sends the existing `ScheduleChanged` notification (§12.4/§20); a correction (version > 1) sends a distinct `ScheduleCorrected` notification instead (never both for the same approval) to every employee with an assignment on the schedule, naming the week and the new version number and linking to the employee dashboard.

**Acknowledgment tracking.** `schedule_acknowledgments` (`schedule_id`, `employee_id`, `version`, `acknowledged_at`, unique on the first three) records that a specific employee has confirmed seeing a specific version - acknowledging an old version never counts for a newer one, so a second correction re-opens the acknowledgment requirement for everyone again. `ScheduleAcknowledgmentService::pendingFor($employee)` drives an employee-dashboard banner ("This week's schedule was corrected (v2) - [I've seen it]") that stays until acknowledged; `statusFor($schedule)` drives an admin-facing panel on the schedule grid ("4/6 confirmed - not yet seen by: ...") so the planner can see who hasn't looked. Acknowledgment is tracked, never enforced as a gate - nothing else in the system is blocked by a pending acknowledgment, consistent with §4.2.

**Annual leave on a published week.** See §13.5 - a `Vakantie` (annual leave) request cannot even be *created* for a date range overlapping an approved schedule's week, while every other leave type (sick, short excuse) remains freely creatable, with approving/rejecting it left to admin judgment per §13.4.

### 12.8 Printable Weekly Plan (Implemented)

A schedule, in any status, can be downloaded to print or post, as PDF or Excel, from the PDF and Excel buttons on its grid (`GET /schedules/{schedule}/export/pdf` and `/export/excel`, user request 2026-11-20). The layout follows the factory's old paper plan (user decision: one row per person):

- the title gives the week number and dates, then the status, the version from 2 on, and the plan's label
- one row per person, one column per day, then the week's hours against the contract's maximum (`32 / 40`); a shift and the tasks held during it count once
- each day shows the shift times (overlapping ones merged), then the roles held, coloured by shift type like the grid; approved leave shows its leave type's name (sick leave red, other leave cyan); a day with neither shows "Off"
- everyone active is listed, so a person without shifts sees their days off too. Management ("Leiding" on the paper plan, user request 2026-11-20) comes first: people qualified only for tasks of no line, such as production management, and for no station or shift leading. Then the shift leads, then each line with the people who work it on the most days that week (their default line when they have no shifts), then everyone else
- both formats come from one Blade view (`resources/views/schedules/weekly.blade.php`, built by `WeeklyScheduleSheetService`), on A4 landscape with the title and day headers repeated on every page; the Excel sheet (`WeeklyScheduleExport`) is set to print one page wide
- labels and day names follow the `locale` query parameter (the UI sends its own language), else the app's default

---

## 13. Leave & Sick Tracking Module Specification

### 13.1 Goal

Track real absences (`Vakantie`, `ziek`) so the suggestion engine automatically excludes affected employees, without turning every day-off ("vrij") into a bureaucratic request.

### 13.2 What Is *Not* a Leave Request

A day where an employee simply has no shift assigned ("vrij" in the current paper schedule) is not a leave request and does not require approval. It may originate from a standard weekly rest day or an informal short personal reason - the system does not need to distinguish these; the absence of a `shift_assignments` row for that employee/day is sufficient.

### 13.3 What *Is* Tracked

- `Vakantie` (annual leave) - a date range, requires approval, must exclude the employee from the suggestion pool for every day in range
- `ziek` (sick leave) - a date range, may be entered retroactively or as it's reported, must exclude the employee from the suggestion pool for every day in range
- an optional "Short Excuse" leave type exists for the personal short-notice absences the user described, but its use is optional - a planner can still just leave a day blank instead

### 13.4 Acceptance Criteria

- an admin can record Vakantie/Ziek/Short Excuse with a date range for anyone; an employee requests only Vakantie from the PWA (§13.6) and reports illness for one shift as a shift notice (§13b)
- a pending leave request can be approved or rejected - approving/rejecting a request for a week that already has a schedule (draft, proposed, or approved) is entirely the admin's judgment call, not automated, whichever the schedule's state (§13.5 is the one exception: Vakantie specifically can't even be requested for an already-approved week)
- an approved leave/sick record for a given day always removes that employee from that day's suggestion candidate pool going forward; §12.3c and §12.7 separately cover a schedule that already has an assignment for that employee when the leave gets approved

### 13.5 Annual Leave Cannot Be Requested Against an Already-Approved Week (Implemented)

Once a week's schedule is `approved` and published, requesting `Vakantie` (annual leave) for any date overlapping that week is rejected outright at creation time (`AnnualLeaveScheduleConflictChecker::assertNoApprovedScheduleConflict()`, called from `LeaveRequestService::create()` - covers both the admin and self-service entry points, since both go through this one service) with a validation error on `start_date`. This is deliberately narrower than it sounds:

- it only applies to `Vakantie` specifically (matched via `LeaveType::SLUG_VAKANTIE`, not the display name, so renaming the leave type in the UI can't silently break the check) - `Ziek` (sick) and `Short Excuse` remain freely creatable against an approved week, since illness and emergencies don't wait for a convenient week
- it blocks **creation**, not approval - there is no equivalent restriction on an admin's discretion once a non-Vakantie request against an approved week exists; approving it is business as usual, same as any leave request (§13.4)
- the rationale (user-confirmed): a published week is a commitment already made to the workforce - planned vacation should be requested far enough ahead that it never collides with an already-live plan, whereas sickness/emergencies are exactly the case §12.7's correction flow exists for

### 13.6 Self-Service Annual Leave Notice Period (Implemented)

An employee's own request from the PWA (`POST /me/leave-requests`: `start_date`, `end_date`, optional `reason`) is always `Vakantie`, and must start at least `annual_leave_min_notice_days` days from today (company setting, default 14; `AnnualLeaveNoticeChecker`) - otherwise a validation error on `start_date`. §13.5's approved-week check applies on top. An admin entering leave from `/leave-requests` has no notice period and can pick any leave type; only §13.5 applies.

---

## 13a. Time & Attendance Module Specification

### 13a.1 Goal

Employees take breaks during a shift (e.g. a lunch break) that are unpaid - the planned shift time is not what actually gets paid. This module imports real clock-in/clock-out and break data per employee so that cost calculations (§11.2c, §14) are based on actual worked time, not the planned `shift_assignment` time.

### 13a.2 Relationship to Planned Shifts

Real attendance data is tracked in its own table (`time_clock_entries`), separate from `shift_assignments` (the planned schedule) - the two represent different things (planned vs. actual) and must not be conflated in one table:

- a `time_clock_entries` row is matched to an `employee_id` and a `work_date`, and **optionally** linked to the `shift_assignment` it corresponds to (auto-matched by employee + date at import time, per §13a.4 - if no assignment exists for that employee/date, the entry is still saved, just unlinked)
- cost calculation (§11.2c, §14) uses the actual worked minutes (total clocked time minus total break time) from `time_clock_entries` when a matching entry exists for that employee/date; it falls back to the planned `shift_assignment`/`shift_pattern` duration when no actual attendance data has been imported for that day - the system is never blocked by missing attendance data, it just uses the best information available

### 13a.3 Supported Data Shapes

The source system's export format isn't known in advance, so two shapes are both supported - a real-world PDKS/clock-terminal export may look like either one, and both resolve to the same internal representation (a clock-in, a clock-out, and zero or more break intervals in between):

- **Simple**: one row per employee per day with a clock-in time, a clock-out time, and a single total break-minutes figure (no break start/end detail)
- **Detailed**: a sequence of timestamped events per employee per day - clock-in, break-start, break-end, break-start, break-end, ..., clock-out (any number of break cycles) - each break interval is captured individually, and total break time is their sum

Both shapes produce the same stored result: a clock-in time, a clock-out time, a total break-minutes figure, and (for the detailed shape only) the individual break intervals preserved for reference/audit.

### 13a.4 Import Flow

- the admin uploads a CSV/Excel file from an import screen and explicitly selects which shape it is (**Simple** or **Detailed**) before parsing - the system does not try to auto-detect the format. It takes two steps: the upload (`POST /time-clock-imports/preview`) returns the file's column headers and an `import_token`; the admin maps the columns to the fields, and `POST /time-clock-imports/commit` imports the file
- each row/event-group is matched to an `employee` by whatever identifier the file carries (e.g. an employee number or email column mapped during import) and to a `work_date`; if a `shift_assignment` exists for that employee on that date, the new `time_clock_entries` row is linked to it automatically
- rows that fail to match any employee, or that carry an obviously invalid time range (e.g. clock-out before clock-in), are reported back to the admin as skipped/errored rather than silently dropped or guessed at
- an admin can review imported entries afterward and manually correct the employee/date match or the times themselves, the same way other manually-corrected data in this system works (§11.2a's manual-linking precedent)

### 13a.5 Acceptance Criteria

- both the Simple and Detailed CSV shapes can be imported and produce equivalent stored attendance data
- an imported entry automatically links to the matching `shift_assignment` when one exists for that employee/date, and is still saved (unlinked) when one doesn't
- a row that can't be matched to an employee, or has an invalid time range, is surfaced to the admin as a per-row import error, not silently skipped
- cost calculations use actual clocked-and-break-adjusted time when available for an employee/date, and fall back to the planned shift duration otherwise
- an admin can manually edit an imported attendance entry after the fact

---

## 13b. Shift Notices Module Specification (Implemented)

### 13b.1 Goal

Let an employee tell the planner from the PWA that they will miss, or be late for, one specific planned shift - without a leave request, which is a date range and needs approval.

### 13b.2 Behavior

- the employee picks one of their own shift assignments and a type: `sick` (won't come) or `late` (comes later; `delay_minutes` required), with an optional note
- only while the shift is at least `shift_notice_min_notice_hours` away (company setting, default 2). Closer to the shift, or once it has started, the notice is refused and the form shows `emergency_contact_phone` (company setting) to call instead. `GET /me/shift-notices/eligibility?shift_assignment_id=` tells the form beforehand, and `POST /me/shift-notices` checks the same rule again (`ShiftNoticeEligibilityChecker`)
- a notice starts `submitted`. An admin sees it on `/shift-notices` (submitted ones first, filterable by status, employee and type) and on the dashboard's pending card (§10A.1), and acknowledges it (`acknowledged`, with who and when). Acknowledging doesn't change the schedule - replacing the person is a manual edit
- a `sick` notice on an assignment of a schedule that isn't approved yet blocks its approval like approved leave does (§12.3c, reason `sick_notice`); a `late` notice never does, since the person still comes
- the employee's week (`GET /me/schedule`) shows their notices on the days they apply to
- no notification is sent for a notice; admins see it on the dashboard

### 13b.3 Acceptance Criteria

- an employee can file a notice only for their own assignment
- a notice inside the notice window is refused server-side, and the emergency number is shown
- a sick notice on a draft or proposed schedule blocks its approval until that assignment is changed

---

## 14. Reporting Module Specification

### 14.1 Goal

Give management a trustworthy, exportable view of who worked, on what line, and at what cost, split by permanent vs. agency staff.

### 14.2 Must Show

- headcount per line per shift per day, for a selected week or month
- total hours and cost per employee type (vast vs. uitzendkracht), with an agency-level subtotal for uitzendkracht
- cost figures use actual clocked-and-break-adjusted hours from `time_clock_entries` (§13a) where available for an employee/date, falling back to planned `shift_assignment` duration otherwise - so cost reports reflect break-adjusted reality wherever attendance data has been imported, not just the plan
- PDF export (via `barryvdh/laravel-dompdf`) and Excel export (via `maatwebsite/excel`)

### 14.3 Acceptance Criteria

- a report for a past approved week reflects the actual approved `shift_assignments`, not any leftover draft/proposed data
- the cost breakdown correctly separates vast and uitzendkracht hours and cost
- a day with imported attendance data shows break-adjusted actual cost; a day without it shows planned-shift cost, and the report does not error or block on partial attendance data coverage
- exported files open correctly in common PDF viewers and Excel

### 14.4 Known Issue (Open)

- **The cost breakdown double-counts overlapping assignments.** `ReportingService::buildCostBreakdown()` adds up every assignment on its own, so a secondary task held during a station shift (silo watch), or a second assignment in the same shift, adds its hours and cost again, and a day's `time_clock_entries` row is counted once per assignment that day. Hours should be merged per employee and day the way `EffectiveWorkedHoursCalculator` does for the weekly-hours rule (§27.5 item 2).

---

## 15. Employee Schedule View (PWA) & Notifications Module Specification

### 15.1 Goal

Let every employee check their own schedule from their phone without needing to ask the planner, and be proactively notified the moment an approved schedule affecting them changes.

### 15.2 Visibility Scope

Three roles exist (`spatie/laravel-permission`):

- **`super_admin`** - everything an admin can do, plus approving, rejecting and unlocking schedules (§12.3d) and the fairness and roster planner settings (§17.11a)
- **`admin`** - full access to all scheduling, staff, and rule configuration (both per-person rules like `max_weekly_hours`, and company-level rule defaults); submits schedules for review
- **`user`** (employee-facing) - cannot edit anything scheduling-related; can only *view* schedules, at one of three visibility levels the admin assigns per user:
  1. **own schedule only** (default for every new user)
  2. **own line's schedule** (everyone assigned to the same line(s) that week)
  3. **entire company schedule** (all lines, all staff)

This is implemented as a `visibility_scope` field (`own` / `line` / `company`, default `own`) rather than as separate Laravel roles per level, since it's a single per-user setting the admin can change at any time (`PUT /v1/users/{user}/visibility-scope`), not a distinct permission set. There is no screen for it yet - it is only set through that endpoint.

### 15.3 PWA Requirements

- installable from the phone's browser (add to home screen) via a web app manifest and service worker (`vite-plugin-pwa`)
- the currently-cached week's schedule remains viewable offline
- default view on open is always the user's own schedule, regardless of their granted scope

### 15.4 Notification Requirements

- triggered only by changes to an **approved** schedule (see §12.4)
- delivered on both channels at once, to the employee's registered **email**, and as a **push notification** to any device where they've installed the PWA and granted notification permission (see §20)
- a `ScheduleChanged` Laravel notification class implements `toMail` and a Web Push channel; both are queued so sending never blocks the approval/edit request
- push delivery requires the employee to have installed the PWA and granted notification permission on at least one device; if no push subscription exists or a send fails (e.g. subscription expired), it must fail independently and log without blocking or failing the email send for the same notification - email is always attempted regardless of push status

### 15.5 Acceptance Criteria

- a new employee, by default, can only see their own shifts
- an admin can change an employee's visibility scope and it takes effect immediately
- an employee with the PWA installed and notifications enabled receives both an email and a push notification when an approved shift affecting them is created, changed, or removed; an employee without the PWA installed still receives the email
- the schedule view can be installed to a phone's home screen and opened without a browser address bar

### 15.6 Approved Plans Only (Resolved 2026-12-20)

- `GET /me/schedule` reads only assignments of an **approved** schedule (and shift notices filed against one): a draft, a proposed plan and every parallel scenario of the same week stay off the employee's phone.
- Each requested week carries a state: `published` (an approved plan exists - a day without a shift is shown as a day off), `updating` (a plan approved before is unlocked for a correction - its shifts are hidden until it is approved again) or `unplanned` (nothing approved yet). The month calendar shows a day off as "Vrij", an unplanned week striped, an updating week with a refresh mark, and the month's work days, days off and leave days above the grid.

---

## 16. Rule Engine Specification

### 16.1 Goal

Enforce scheduling constraints in a way that is transparent to the planner and easy to extend as more Dutch ATW (Arbeidstijdenwet) rules and company-specific rules are added over time.

### 16.2 Initial Rule

- **Max Weekly Hours** - each employee has a `max_weekly_hours` value (default 40, but can be set higher or lower per person via `employment_terms`); generate keeps everyone within it (the roster planner reads it as each person's maximum hours, §28), the alternatives list doesn't offer a candidate it would push over, and a manual edit that does so is flagged as a violation (not blocked)

Role qualification (§11a) is deliberately **not** implemented as a `SchedulingRule` in this engine, even though it is also a constraint on automatic suggestions: it is a hard filter on the *candidate pool* the suggestion engine builds (§12.2, step 2), not a post-hoc pass/violation check on an already-chosen candidate. The distinction matters for admin overrides - a `RuleResult` violation (like exceeding max hours) is always shown as a warning on an assignment that already exists, while a qualification mismatch is either prevented from being auto-suggested in the first place, or explicitly confirmed as an override at the moment of manual assignment (§11a.4, §12.2b). Both are equally overridable by the admin, just through different UI moments.

### 16.3 Further Rules

- **Min Rest Between Shifts** - implemented and enabled: at least 11 consecutive hours of rest between two shifts, also across two weeks' schedules. Dutch ATW allows reducing it to 8 hours once a week; that exception is deliberately not implemented (user decision: a fixed 11 hours).

Still architected, not implemented - registered as disabled skeleton classes so they can be activated later without restructuring the engine:

- **Consecutive Night Shifts** - a limit on how many night shifts an employee can work in a row
- **Weekly Mandatory Rest Day** - at least one full rest day (or an equivalent rest block) per week

### 16.4 Rule Result Handling

- every rule evaluation returns a `RuleResult` (pass/violation/warning + message)
- violations are always visible to the planner in the schedule grid's violation panel
- violations never silently block an assignment - the planner has final authority

### 16.5 Acceptance Criteria

- adding a new rule requires only a new rule class + a config entry, with no changes to `RuleEngine` itself
- changing an employee's `max_weekly_hours` immediately affects future suggestion runs and re-evaluates existing draft violations

---

## 17. Data Model Specification

Tables:

- `users`
- `agencies`
- `employees`
- `employment_terms`
- `employee_unavailabilities`
- `employee_role_exclusions`
- `lines`
- `line_operating_closures`
- `shift_pattern_groups`
- `shift_patterns`
- `scheduling_roles`
- `employee_scheduling_roles`
- `pay_rate_surcharge_rules`
- `schedules`
- `schedule_status_events`
- `schedule_acknowledgments`
- `shift_assignments`
- `employee_fairness_scores`
- `leave_types`
- `leave_requests`
- `shift_notices`
- `time_clock_entries`
- `time_clock_breaks`
- `push_subscriptions`
- `company_settings`

Framework tables: `spatie/laravel-permission`'s roles and permissions tables, Sanctum's `personal_access_tokens`, and Laravel's `password_reset_tokens`, `sessions`, `cache`, `cache_locks`, `jobs`, `job_batches` and `failed_jobs`. Laravel's `notifications` table isn't used - notifications only go out by email and Web Push.

Not built: `company_rules` (a possible DB-backed company-level rule config, §16).

### 17.1 Users

Fields:

- `id`
- `name`
- `email`
- `password` nullable (null until an invited person sets it)
- `invitation_token` nullable, unique; `invited_at`, `activated_at` nullable (the invitation and activation flow, §10A.6a)
- `visibility_scope` (enum: `own`, `line`, `company`; default `own`)
- `locale` (enum: `en`, `tr`, `nl`, `es`, `ro`, `uk`; required, chosen at registration, changeable later - see §21a)
- `is_active`
- timestamps

The role (`super_admin`, `admin`, `user` - §15.2) comes from `spatie/laravel-permission`, not a column.

### 17.2 Agencies

Fields:

- `id`
- `name`
- `code` (e.g. `"VZM"`, `"FLEX"`)
- `contact_email`
- `contact_phone`
- `is_active`
- timestamps

### 17.3 Employees

Fields:

- `id`
- `user_id` nullable
- `first_name`
- `last_name`
- `phone`
- `email`
- `employee_type` (enum: `vast`, `uitzendkracht`)
- `agency_id` nullable
- `pay_type` (enum: `hourly`, `monthly`; required for `vast`, always `hourly` for `uitzendkracht`)
- `hourly_rate` nullable decimal (required when `pay_type = hourly`)
- `monthly_salary` nullable decimal (required when `pay_type = monthly`)
- `contracted_hours_per_week` nullable decimal (used only to derive an effective hourly cost from `monthly_salary` for cost-mode ranking, §12.2 - not a payroll figure)
- `default_line_id` nullable
- `is_active`
- `is_shift_lead` boolean (a shift lead gets lead shifts from the roster planner, everyone else stations - §28)
- `notes` nullable text (admin-only notes, `PUT /employees/{employee}/notes`)
- timestamps
- soft deletes (`DELETE /employees/{employee}`); `DELETE /employees/{employee}/permanent` removes the row and its data (§17A.10)

### 17.4 Employment Terms

Fields:

- `id`
- `employee_id`
- `max_weekly_hours` (integer, default `40`)
- `min_weekly_hours` nullable (integer - the contract target the roster planner fills, capped by what availability allows that week (§28.2 tier 4, §28.3); null/0 means no minimum, and fairness shares then follow `max_weekly_hours`)
- `effective_from`
- `effective_to` nullable
- timestamps

### 17.5 Lines

Fields:

- `id`
- `name`
- `code`
- `shift_pattern_group_id` nullable, FK to `shift_pattern_groups` (§17.6) - which concrete start/end times this line's day/afternoon/night shifts use; two lines on different groups can both have a "Day Shift" that means different actual hours
- `is_active`
- timestamps

A line also has `operatingClosures` (`line_operating_closures`: `line_id`, `day_of_week` ISO 1-7, `slot_type`) marking which day/shift combinations it's simply **closed** on (default: open every day/shift; only closures are rows) - `Line::isClosedOn($isoDayOfWeek, $slotType)`, checked by `ScheduleSuggestionService` before ever considering a slot for that line/day/shift (closed is not the same as "unfilled" - it was never scheduled to run).

### 17.5a Roles (`scheduling_roles`)

Fields:

- `id`
- `name` (e.g. `"Dough Prep - Line 1"`, `"Shift Supervisor"`)
- `line_id` nullable (set for a line-specific role, whether a station or a line-attached secondary task; null for a line-independent role - see §11a.2)
- `role_kind` (enum: `station`, `secondary_task` - see §11a.2)
- `requires_coverage` boolean (default `true` for `station`, always `false` for `secondary_task` - see §11a.3a)
- `attachment_type` nullable (enum: `station`, `line`, `none`; only meaningful when `role_kind = secondary_task` - see §11a.2)
- `attached_station_role_id` nullable, self-referencing FK to another `scheduling_roles` row (set only when `attachment_type = station`, identifying which specific station this secondary task rides on)
- `min_headcount` (integer, default `1` - stations only, §12.2 step 3's note on multi-person coverage; a secondary task/shift-lead role always just needs "at least 1 present," `min_headcount` is not meaningful for those)
- `allows_second_person` boolean (default `false`, stations only - whether the roster planner may put one extra person on this station beyond `min_headcount`, only to fill someone's contract hours, §28.9)
- `fairness_weight` (decimal, default `1.0` - §12.6 item 7's task-difficulty weighting; `1.0` is a no-op)
- `is_active`
- timestamps

### 17.5b Employee Qualifications (`employee_scheduling_roles`)

Fields:

- `id`
- `employee_id`
- `scheduling_role_id`
- `is_preferred` boolean (default `false`; stations only - one the roster planner keeps this employee on when it can, §11a.3)
- timestamps

This is the qualification pivot from §11a.3: a row means "this employee is qualified for this role" (and, transitively, for that role's line if it's line-specific).

### 17.5c Pay Rate Surcharge Rules

Fields:

- `id`
- `name` (e.g. `"Weekend"`, `"Night hours"` - admin-facing label, not used in cost logic)
- `days_of_week` (jsonb array of ISO weekday numbers 1-7, e.g. `[6,7]` for Saturday+Sunday)
- `start_time`
- `end_time`
- `crosses_midnight` boolean (same convention as `shift_patterns`, §17.6)
- `surcharge_percentage` (decimal, e.g. `25.00` meaning +25%)
- `is_active`
- timestamps

This is the configurable rule table from §11.2c - applies to both `pay_type = hourly` and `pay_type = monthly` employees, computed per shift instance rather than stored as a static per-employee rate.

### 17.5d Employee Unavailabilities

Fields: `id`, `employee_id`, `day_of_week` (ISO 1-7), `slot_type` (`day`/`afternoon`/`night`), timestamps.

A row means "this employee is not available this day-of-week + shift-type combination," checked via `Employee::isUnavailable($isoDayOfWeek, $slotType)`. Default is fully available - only exceptions get a row. Distinct from a leave request (§13): this is a *standing* weekly pattern (e.g. "never available for night shift"), not a dated absence.

### 17.5e Employee Role Exclusions

Fields: `id`, `employee_id`, `scheduling_role_id`, timestamps.

A row means "this employee must never be assigned this role," independent of whether they're otherwise qualified (`employee_scheduling_roles`, §17.5b) - a second, qualification-independent constraint layer for a medical/personal reason an employee should never do a specific task even if skilled at it (`Employee::isExcludedFromRole($roleId)`). Both this and an unavailability fully block automatic assignment; both are only a warning+confirm step for a manual override (§7/§12.2b).

### 17.6 Shift Patterns

A `shift_pattern_groups` table (`id`, `name`, `is_active`, timestamps) exists purely so multiple lines can share one concrete set of hours - a line points at a group via `lines.shift_pattern_group_id` (§17.5).

`shift_patterns` fields:

- `id`
- `shift_pattern_group_id`, FK to `shift_pattern_groups`
- `slot_type` (enum: `day`, `afternoon`, `night` - the stable name used everywhere in the UI/API; its concrete `start_time`/`end_time` below are specific to this one group, so "Day Shift" is 08:00-16:00 on one group and 10:00-18:00 on another)
- `name`
- `start_time`
- `end_time`
- `crosses_midnight` boolean
- `is_active`
- timestamps

### 17.7 Schedules

Fields:

- `id`
- `week_start_date`
- `label` nullable, `note` nullable (free text, planner-facing - lets two draft scenarios for the same week be told apart)
- `status` (enum: `draft`, `proposed`, `approved`)
- `created_by`
- `approved_by` nullable
- `approved_at` nullable
- `generated_scope` nullable jsonb (`{line_ids, slot_types, role_ids, line_slot_exclusions, role_slot_exclusions}` - the most recent "Generate Suggestion" call's scope; `MandatoryCoverageChecker`/§12.3b reads this to know what was "scheduled to run" for this week. A fully manual schedule that was never generated has this as `null`, and the mandatory-coverage check is a no-op for it.)
- `was_approved_before` boolean, default `false`, **never reset back to false once true** - makes `canBeGenerated()` permanently false: a schedule that's ever been approved can only be edited manually afterward (drag-and-drop/forms), never regenerated via "Generate Suggestion" again, even after `unlock()`
- `version` integer, default `1` - incremented only when an already-approved (`was_approved_before = true`) schedule is corrected and re-approved (§12.7); a first-ever approval leaves it at 1
- `rejection_note` nullable text - set by `reject()` (§12.3d), cleared on the next `submitForReview()`
- timestamps

More than one `Schedule` row can exist for the same `week_start_date` (parallel draft scenarios); exactly one may be `approved` for a given week at a time (`ScheduleService::approve()` enforces this).

### 17.8 Shift Assignments

Fields:

- `id`
- `schedule_id`
- `employee_id`
- `line_id`
- `shift_pattern_id` nullable
- `work_date`
- `role_id` nullable (the position this assignment fills, per §11a - e.g. `"Dough Prep - Line 1"`; nullable because not every historical/simple assignment needs a role, but the suggestion engine always sets it when generating role-scoped slots)
- `starts_at` nullable time, `ends_at` nullable time (overrides the linked `shift_pattern`'s full time range for this specific assignment, enabling the manual time-split behavior in §11a.3b - e.g. an assignment covering only the first 2 hours of an 8-hour shift; null on both means "the assignment covers the shift pattern's full duration," which is what the suggestion engine always produces)
- `status` (enum: `proposed`, `confirmed`)
- `source` (enum: `auto_suggested`, `manual`)
- `notes` nullable text
- timestamps

### 17.9 Leave Types

Fields:

- `id`
- `name` (admin-editable display label, e.g. `"Annual Leave - Vakantie"`, `"Sick Leave - Ziek"`, `"Short Excuse"`)
- `slug` (stable identifier - `vakantie`, `ziek`, or a third free type; §13.5's annual-leave restriction matches on `slug = vakantie` specifically, never on the editable `name`, so renaming the display label in the admin UI can never silently break that check)
- `requires_approval` boolean
- timestamps

### 17.10 Leave Requests

Fields:

- `id`
- `employee_id`
- `leave_type_id`
- `start_date`
- `end_date`
- `status` (enum: `pending`, `approved`, `rejected`)
- `reason` nullable
- `approved_by` nullable
- timestamps

### 17.10a Time Clock Entries

Fields:

- `id`
- `employee_id`
- `shift_assignment_id` nullable (auto-matched at import time when a planned assignment exists for the same employee/date, §13a.4)
- `work_date`
- `clock_in`
- `clock_out`
- `break_minutes` (integer, total break time - always populated regardless of import shape; for the Detailed shape this is derived by summing `time_clock_breaks` rows, for the Simple shape it's taken directly from the file)
- `source` (enum: `import_simple`, `import_detailed`, `manual` - which import shape produced this row, or that an admin corrected/created it by hand)
- timestamps

### 17.10b Time Clock Breaks

Fields:

- `id`
- `time_clock_entry_id`
- `break_start`
- `break_end`
- timestamps

Only populated for entries imported via the Detailed shape (§13a.3) - a Simple-shape entry has a `break_minutes` total on `time_clock_entries` with no corresponding rows here.

### 17.11 Push Subscriptions

Fields:

- `id`
- `employee_id`
- `endpoint` (the browser-provided push endpoint URL)
- `p256dh_key`, `auth_key` (the subscription's encryption keys, required by the Web Push protocol)
- `user_agent` nullable (helps the admin/employee tell subscriptions apart if ever listed, e.g. "iPhone - Safari")
- `is_active` (set to `false` automatically on a confirmed-expired send, §20.2a, rather than deleted - keeps a record of what existed)
- timestamps

### 17.11a Company Settings

A single-row settings table (`CompanySetting::current()`):

- `week_start_day` (enum: `sunday`/`monday` - which day the factory's own week begins on; all week-number/week-boundary math across the app goes through this, not a hardcoded ISO Monday)
- `annual_leave_min_notice_days` (integer, default 14) - how far ahead an employee must request annual leave from the PWA (§13.6)
- `shift_notice_min_notice_hours` (integer, default 2) - until how long before a shift a sick/late notice is accepted (§13b)
- `emergency_contact_phone` nullable - the number shown when a notice comes too late (§13b)
- `fairness_day_weight`, `fairness_afternoon_weight`, `fairness_night_weight` (decimal, default `1.00` each) - multiply an hour worked in that slot_type when accumulating `fairScores` (`CompanySetting::shiftTypeWeight()`), the recent workload that orders the alternatives offered for an open slot and spreads secondary tasks (the roster planner has its own weights below)
- `fairness_weekday_weight`, `fairness_saturday_weight`, `fairness_sunday_weight` (decimal, default `1.00` each) - same, by day-of-week (`dayTypeWeight()`); the two multipliers combine multiplicatively (e.g. a Sunday night shift with both at 1.5x weights 2.25x)
- `role_rotation_enabled` boolean, default `true` - §12.6 item 4; now only decides who gets a secondary task

- `planner_weekend_policy`, `planner_night_weight`, `planner_sunday_weight`, `planner_saturday_weight`, `planner_rotation_break_weight`, `planner_rotation_enabled`, `planner_max_leads_per_shift`, `planner_horizon_weeks` - the roster planner's business settings (§28.10)

Removed in 2026-10 with the rule-based generator: `home_pattern_strength`, `fairness_sunday_rotation_enabled`, `fairness_premium_rotation_enabled`, `topup_leave_day_threshold` and `day_priority_order`. Their migrations were removed before the work was first committed, so the schema never had them.

All fairness/rotation fields are editable only by `super_admin`, from dedicated panels on the Company Settings admin page: `PUT /company-settings/fairness-weights` and `PUT /company-settings/planner`. The week start, notice periods and emergency number are edited by any admin with `PUT /company-settings`; an employee reads the settings with `GET /me/company-settings`.

### 17.11b Employee Fairness Scores

Fields: `id`, `employee_id`, `schedule_id`, `week_start_date` (the schedule's week, which the 8-week window is read on), `weighted_hours` (decimal - one blended total, no shift-type/day-type breakdown stored here), timestamps. Unique on `(employee_id, schedule_id)`.

Written only by `ScheduleService::approve()` (`EmployeeFairnessScoreService::recordForApprovedSchedule()` - §12.6/§27) and deleted by `unlock()` (`removeForUnlockedSchedule()`); never written for a draft/proposed schedule, however many times it's regenerated. `recentScoresByEmployee()` sums the rows whose `week_start_date` is at most 8 weeks before the current week - counted from today, not from the week being planned, and with no upper bound. It seeds `generate()`'s `$fairScores` for secondary tasks, and, with the open plan's own hours added, gives the fairness points in the alternatives list (§12.2a). The roster planner reads its own history instead: the approved weeks in the 8 weeks (`planner.history_weeks`) before the week it plans (§28.9).

### 17.11c Schedule Status Events

Fields: `id`, `schedule_id`, `event` (enum: `submitted`, `approved`, `rejected`, `unlocked`), `user_id`, `note` nullable, timestamps.

Append-only audit trail - one row per status transition in §12.3d's state machine, never updated or deleted.

### 17.11d Schedule Acknowledgments

Fields: `id`, `schedule_id`, `employee_id`, `version` (integer, matches the `schedules.version` being acknowledged), `acknowledged_at`, timestamps. Unique on `(schedule_id, employee_id, version)`.

§12.7's acknowledgment tracking - acknowledging version 1 does not satisfy version 2's requirement, so a second correction re-opens this for every assignee again. Written only via the self-service "I've seen it" action (idempotent - re-acknowledging the same version is a no-op, not an error).

### 17.11e Shift Notices

Fields: `id`, `employee_id`, `shift_assignment_id` (cascade delete), `type` (enum: `sick`, `late`), `delay_minutes` nullable (required for `late`), `note` nullable, `status` (enum: `submitted`, `acknowledged`; default `submitted`), `acknowledged_by` nullable (FK to `users`, `nullOnDelete`), `acknowledged_at` nullable, timestamps. Index on `(employee_id, status)`.

§13b's notices. There is no endpoint to edit or withdraw one; an admin only acknowledges it.

---

## 17A. Database Constraints and Rules

### 17A.1 Users

Constraints:

- `email` must be unique
- `visibility_scope` defaults to `own`
- `locale` required, must be one of the six supported codes (`en`, `tr`, `nl`, `es`, `ro`, `uk`); no default - it is chosen when the invitation is completed (§10A.6a, §21a)
- `is_active` defaults to `true`

Indexes:

- unique index on `email`

### 17A.2 Agencies

Constraints:

- `name` required
- `code` should be unique
- `is_active` defaults to `true`

Indexes:

- unique index on `code`

### 17A.3 Employees

Constraints:

- `employee_type` required, enum `vast`/`uitzendkracht`
- `agency_id` required (non-null) when `employee_type = uitzendkracht`; must be null when `employee_type = vast` - enforce at the application/validation layer, not a DB CHECK, since Postgres cross-column conditional constraints add migration friction for little benefit here
- `pay_type` required; forced to `hourly` at the application layer when `employee_type = uitzendkracht`
- `hourly_rate` required when `pay_type = hourly`; `monthly_salary` and `contracted_hours_per_week` required when `pay_type = monthly` - enforced at the application/validation layer
- `default_line_id` nullable, never a hard scheduling constraint
- `user_id` nullable, links to at most one `user` (see §11.2a) - not required at creation and never inferred automatically
- `is_active` defaults to `true`

Indexes:

- foreign key on `agency_id` with `nullOnDelete`
- foreign key on `default_line_id` with `nullOnDelete`
- foreign key on `user_id` with `nullOnDelete`
- unique index on `user_id` where not null (a user account can be linked to at most one employee)
- index on `employee_type`
- index on `is_active`

### 17A.4 Employment Terms

Constraints:

- one active row per employee at a time (`effective_to IS NULL` or in the future implies "current")
- `max_weekly_hours` defaults to `40`, must be a positive integer, has no hardcoded upper bound (must support values above 40)

Indexes:

- index on `(employee_id, effective_from)`
- foreign key on `employee_id` with cascade delete

### 17A.5 Lines

Constraints:

- `name` required
- `code` should be unique
- `is_active` defaults to `true`

Indexes:

- unique index on `code`

### 17A.5a Roles (`scheduling_roles`)

Constraints:

- `name` required
- `line_id` nullable - null means the role is line-independent (e.g. "Shift Supervisor"); set means it only applies to that one line (e.g. "Dough Prep - Line 1") and does not imply qualification on any other line, even for a role with an identical-sounding name
- `role_kind` required, enum `station`/`secondary_task`
- `requires_coverage` boolean; forced to `false` at the application layer when `role_kind = secondary_task` (not user-configurable in that case, per §11a.3a); defaults to `true` when `role_kind = station`
- `attachment_type` required when `role_kind = secondary_task`; forced to `null` at the application layer when `role_kind = station` (a station's own coverage is what matters, not what it's "attached to")
- `attached_station_role_id` required (non-null) when `attachment_type = station`; must reference a row where `role_kind = station`; must be null for any other `attachment_type`; when `attachment_type = station`, this secondary task's own `line_id` must match the referenced station's `line_id` if the station has one - enforced at the application/validation layer
- `is_active` defaults to `true`

Indexes:

- foreign key on `line_id` with cascade delete (a role scoped to a line makes no sense once that line is gone; a line-independent role is unaffected since `line_id` is null)
- foreign key on `attached_station_role_id` referencing `scheduling_roles.id`, with cascade delete (a secondary task attached to a specific station makes no sense once that station role is removed)
- index on `line_id`
- index on `(role_kind, requires_coverage)` (used when checking mandatory-coverage compliance before approval, §11a.3a)
- index on `attached_station_role_id`

### 17A.5b Employee Qualifications (`employee_scheduling_roles`)

Constraints:

- a given `(employee_id, scheduling_role_id)` pair must be unique - an employee is either qualified for a role or not, no duplicate rows
- `is_preferred` may only be set on a station row - enforced at the application layer (`SyncQualificationsRequest`)

Indexes:

- unique composite index on `(employee_id, scheduling_role_id)`
- foreign key on `employee_id` with cascade delete
- foreign key on `scheduling_role_id` with cascade delete
- index on `scheduling_role_id` (to efficiently look up "who is qualified for this role" when building the suggestion candidate pool, §12.2)

### 17A.5c Pay Rate Surcharge Rules

Constraints:

- `name` required
- `days_of_week` required, non-empty array, each value an integer 1-7
- `start_time` and `end_time` required
- `crosses_midnight` defaults to `false`, must be `true` whenever `end_time < start_time` (same rule as `shift_patterns`, §17A.6)
- `surcharge_percentage` required, must be greater than 0 (a 0% "surcharge" is just the base rate and doesn't need a rule row)
- `is_active` defaults to `true`

Indexes:

- index on `is_active` (used when computing shift cost - only active rules are evaluated)

### 17A.6 Shift Patterns

Constraints:

- `start_time` and `end_time` required
- `crosses_midnight` defaults to `false`, must be `true` whenever `end_time < start_time`
- no restriction on how many shift patterns can exist - the UI must allow adding new start/end time combinations freely, since real data shows far more than 6 fixed shift times

Indexes:

- index on `is_active`

### 17A.7 Schedules

Constraints (revised from the original single-schedule-per-week design, §17.7): more than one `Schedule` row may share a `week_start_date` (parallel draft scenarios), but `ScheduleService::approve()` rejects approval if another schedule for the same week is already `approved` - enforced at the application layer, not a DB unique constraint, since "unique while approved" isn't expressible as a plain column uniqueness rule.

- `status` defaults to `draft`
- `approved_by`/`approved_at` must both be null until `status = approved`
- `was_approved_before` defaults to `false`, and the application layer never writes it back to `false` once `true`
- `version` defaults to `1`, only ever incremented (never decremented) by `approve()`

Indexes:

- index on `week_start_date` (not unique)
- foreign key on `created_by` and `approved_by` referencing `users`

### 17A.8 Shift Assignments

Constraints:

- `status` defaults to `proposed`
- `source` required, defaults to `auto_suggested` when created by the suggestion engine
- a given `(employee_id, work_date)` should not have two **station**-role assignments with overlapping effective time ranges (`starts_at`/`ends_at` if set, otherwise the linked `shift_pattern`'s full start/end time) - enforced at the application layer, since overlap depends on resolving each row's effective time range, not a simple column comparison; **secondary_task** assignments are explicitly exempt from this check, including when they overlap their own underlying station assignment (§11a.3b)
- if `role_id` refers to a line-specific role, its `line_id` must match the assignment's own `line_id` - enforced at the application/validation layer, not a DB constraint, since it's a cross-table conditional check
- a **secondary_task** assignment requires at least one overlapping **station** assignment for the same employee and day to already exist - enforced at the application layer at creation time

Indexes:

- foreign key on `schedule_id` with cascade delete
- foreign key on `employee_id` with cascade delete
- foreign key on `line_id` with `restrictOnDelete`
- foreign key on `shift_pattern_id` with `nullOnDelete`
- foreign key on `role_id` with `nullOnDelete`
- index on `(employee_id, work_date)`
- index on `(schedule_id, line_id, work_date)`
- index on `(schedule_id, line_id, role_id, work_date)` (used when checking headcount/candidates for a specific role slot)

### 17A.9 Leave Requests

Constraints:

- `start_date <= end_date`
- `status` defaults to `pending`
- `approved_by` must be null until `status = approved`

Indexes:

- foreign key on `employee_id` with cascade delete
- foreign key on `leave_type_id` with `restrictOnDelete`
- index on `(employee_id, start_date, end_date)`
- index on `status`

### 17A.9b Time Clock Entries

Constraints:

- `clock_out` must be after `clock_in` - a row failing this at import time is rejected as a per-row import error (§13a.4), never silently corrected or dropped
- `break_minutes` defaults to `0`, must be non-negative, and must not exceed the total clock-in-to-clock-out span
- `source` required

Indexes:

- foreign key on `employee_id` with cascade delete
- foreign key on `shift_assignment_id` with `nullOnDelete` (an entry survives its planned assignment being edited/removed - actual attendance history must remain stable)
- index on `(employee_id, work_date)` (used both to look up an employee's actual hours for a given day, and to auto-match new imports against existing `shift_assignments`)

### 17A.9c Time Clock Breaks

Constraints:

- `break_end` must be after `break_start`
- both must fall within the parent entry's `clock_in`/`clock_out` span

Indexes:

- foreign key on `time_clock_entry_id` with cascade delete

### 17A.9a Push Subscriptions

Constraints:

- `endpoint` must be unique (the same browser subscription should never be stored twice)
- `is_active` defaults to `true`

Indexes:

- unique index on `endpoint`
- foreign key on `employee_id` with cascade delete
- index on `(employee_id, is_active)` (used when fetching an employee's active subscriptions to push to, §20.2)

### 17A.10 Referential and Deletion Rules

- an employee is normally soft-deleted. Deleting one permanently cascades to all their own rows - `shift_assignments`, `employment_terms`, `leave_requests`, `employee_scheduling_roles`, `employee_unavailabilities`, `employee_role_exclusions`, `shift_notices`, `time_clock_entries`, `push_subscriptions`, `schedule_acknowledgments` and `employee_fairness_scores` (historical schedule data for other employees must remain intact)
- deleting a line must not be allowed while active `shift_assignments` reference it (`restrictOnDelete`) - deactivate instead of deleting; deleting a line does cascade-delete its line-specific `scheduling_roles` (and, transitively, their `employee_scheduling_roles`), since a role scoped to a deleted line no longer means anything
- deleting a shift pattern should not destroy historical assignment records; prefer `nullOnDelete` so history remains stable
- deleting an agency must not cascade-delete its employees; use `nullOnDelete` on `employees.agency_id` and require the admin to reassign or deactivate those employees explicitly
- deleting a role should not destroy historical assignment records that reference it; prefer `nullOnDelete` on `shift_assignments.role_id` (the assignment's line/date/employee stays meaningful even if the specific role label is later removed)

### 17A.11 Migration Rule

Base schema migrations should contain canonical final table definitions wherever possible for this greenfield build.

Avoid:

- long chains of `add_*` migrations for stable fields in the initial build
- schema drift created by repeated patch-style migrations before the first release

Use later additive migrations only for true versioned evolution after the initial release (e.g. activating a new rule engine field, adding a `company_rules` table).

---

## 18. API Specification

Every endpoint is under `/api/v1` (`backend/routes/api.php`), its controller in its module (`App\Modules\<Module>\Http\Controllers`). All need a Sanctum token except login and completing an invitation. The `/me/...` endpoints are for any logged-in account linked to an employee (403 when none is linked); the rest need the `admin` or `super_admin` role, and a few `super_admin` alone (marked). Paths below leave out the `/api/v1` prefix.

### 18.1 Authentication & Users

- `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`
- `PUT /auth/locale` - `locale`, one of the six (§21a.4); any logged-in account, admin or employee, answers with the user
- `POST /auth/complete-invitation` - public: `token` (from the invitation email), `password` + `password_confirmation`, `locale` (§10A.6a)
- `POST /users/invite` - `name`, `email`, optional `employee_id` to link right away; sends `UserInvited`
- `POST /users/{user}/activate` - activates an account that has set its password
- `GET /users` - `unlinked=true` (no employee linked yet - the link-account picker, §10A.3), `pending_activation=true` (password set, waiting for activation), `search` (name or email); at most 20 results
- `PUT /users/{user}/visibility-scope` (§15.2)

### 18.2 Staff & Agencies

- `GET|POST /agencies`, `GET|PUT|DELETE /agencies/{agency}`
- `GET|POST /employees`, `GET|PUT|DELETE /employees/{employee}` - `DELETE` soft-deletes
- `DELETE /employees/{employee}/permanent` - deletes the employee and their data for good (§17A.10)
- `GET|PUT /employees/{employee}/employment-terms`
- `PUT /employees/{employee}/user` - link an existing user account to this employee (§11.2a); body `{ "user_id": 42 }`
- `DELETE /employees/{employee}/user` - unlink the currently linked account, if any
- `PUT /employees/{employee}/unavailability` - `unavailable_slots: [{ day_of_week, slot_type }]`, replacing the current ones (§17.5d)
- `PUT /employees/{employee}/role-exclusions` - `scheduling_role_ids`, replacing the current ones (§17.5e)
- `PUT /employees/{employee}/notes` - `notes` (at most 5000 characters)
- `PUT /employees/{employee}/qualified-roles` - see §18.3

The unavailability, role-exclusion and notes endpoints answer with the whole employee.

#### Example: `GET /employees`

Query params:

- `employee_type` (`vast` | `uitzendkracht`)
- `agency_id`
- `line_id` (matches `default_line_id`)
- `is_active`
- `has_account` (`true`|`false` - filters by whether `user_id` is set; `false` powers both the staff list badge and the dashboard count from §11.2b)

Response example (one employee, shortened):

```json
{
  "data": [
    {
      "id": 12,
      "first_name": "Ahmet",
      "last_name": "Yilmaz",
      "phone": null,
      "email": null,
      "employee_type": "uitzendkracht",
      "agency": { "id": 3, "name": "VZM", "code": "VZM" },
      "pay_type": "hourly",
      "hourly_rate": "18.50",
      "monthly_salary": null,
      "contracted_hours_per_week": "40.00",
      "default_line_id": 2,
      "employment_terms": { "min_weekly_hours": 40, "max_weekly_hours": 40 },
      "has_account": false,
      "user_id": null,
      "is_active": true,
      "is_shift_lead": false
    }
  ]
}
```

The detail (`GET /employees/{employee}`) also carries `qualified_role_ids`, `preferred_role_ids`, `unavailable_slots`, `excluded_role_ids` and `notes`.

### 18.3 Lines, Roles & Shift Patterns

- `GET|POST /lines`, `GET|PUT|DELETE /lines/{line}` - `DELETE` deactivates; `DELETE /lines/{line}/permanent` deletes (§17A.10)
- `GET|POST /roles`, `GET|PUT|DELETE /roles/{role}` - `DELETE` deactivates; `DELETE /roles/{role}/permanent` deletes
- `PUT /employees/{employee}/qualified-roles` (replace an employee's qualified roles, §11a.3: `role_ids`, and optionally `preferred_role_ids` - stations among them; left out, the preferred ones stay as they are). The current ones come with `GET /employees/{employee}` as `qualified_role_ids` and `preferred_role_ids`
- `GET|POST /shift-pattern-groups`, `GET|PUT|DELETE /shift-pattern-groups/{group}` - a group is saved with its three shifts at once: `name`, and `slots.day`, `slots.afternoon`, `slots.night`, each with `start_time`, `end_time`, `crosses_midnight` (§17.6)
- `GET|POST /shift-patterns`, `GET|PUT|DELETE /shift-patterns/{shiftPattern}`
- `GET|POST /pay-rate-surcharge-rules`, `GET|PUT|DELETE /pay-rate-surcharge-rules/{payRateSurchargeRule}` (§11.2c)

#### Example: `POST /pay-rate-surcharge-rules`

Request example:

```json
{
  "name": "Weekend",
  "days_of_week": [6, 7],
  "start_time": "00:00",
  "end_time": "23:59",
  "surcharge_percentage": 25
}
```

A night-hours example spanning midnight:

```json
{
  "name": "Night hours",
  "days_of_week": [1, 2, 3, 4, 5],
  "start_time": "18:00",
  "end_time": "06:00",
  "surcharge_percentage": 50
}
```

#### Example: `POST /roles`

Request example:

```json
{
  "name": "Dough Prep - Line 3",
  "line_id": 3,
  "role_kind": "station",
  "requires_coverage": true,
  "min_headcount": 1
}
```

`requires_coverage` is rejected by validation if `role_kind` is `"secondary_task"` (§17A.5a) - a secondary task is never independently mandatory. Optional too: `allows_second_person` (§17.5a), `fairness_weight` (0.1-9.99, §12.6 item 7), `is_active`.

#### Example: `POST /roles` (line-attached secondary task)

Request example:

```json
{
  "name": "Silo Watch - Line 3",
  "line_id": 3,
  "role_kind": "secondary_task",
  "attachment_type": "line"
}
```

A `station`-attached example would instead set `"attachment_type": "station"` and `"attached_station_role_id": 9` (referencing an existing station role, whose `line_id` must match if the station has one); an `unattached` example (e.g. "Shift Supervisor") would omit `line_id` entirely and set `"attachment_type": "none"`.

### 18.4 Leave

- `GET|POST /leave-types`
- `GET|POST /leave-requests`, `GET|PUT|DELETE /leave-requests/{leaveRequest}`
- `POST /leave-requests/{leaveRequest}/approve`
- `POST /leave-requests/{leaveRequest}/reject`

An employee's own requests are `/me/leave-requests` (§18.7).

### 18.4a Push Subscriptions

- `POST /me/push-subscriptions` - register a subscription for the current employee (§20.2a)
- `DELETE /me/push-subscriptions/{pushSubscription}` - explicitly unregister one (e.g. from a "disable notifications" control in settings)

#### Example: `POST /me/push-subscriptions`

Request example (the shape returned by the browser's `PushSubscription.toJSON()`):

```json
{
  "endpoint": "https://fcm.googleapis.com/fcm/send/...",
  "keys": {
    "p256dh": "BN4G...",
    "auth": "k8Jd..."
  }
}
```

### 18.4b Time & Attendance

- `POST /time-clock-imports/preview` - multipart: `file` (csv, txt, xlsx or xls, at most 10 MB) and `shape` (`simple`|`detailed`); answers `{ "import_token": "...", "headers": ["Personeelsnummer", "Datum", "Tijd", "Type"] }` so the admin can map the columns (§13a.4)
- `POST /time-clock-imports/commit` - `import_token`, `shape` and `column_mapping`
- `GET|POST /time-clock-entries` (filters `employee_id`, `date_from`, `date_to`), `GET|PUT|DELETE /time-clock-entries/{timeClockEntry}` (manual review/correction, §13a.4)

#### Example: `POST /time-clock-imports/commit`

Request example:

```json
{
  "import_token": "<from the preview>",
  "shape": "detailed",
  "column_mapping": {
    "employee_identifier": "Personeelsnummer",
    "work_date": "Datum",
    "event_time": "Tijd",
    "event_type": "Type"
  }
}
```

The `simple` shape maps `clock_in`, `clock_out` and optionally `break_minutes` instead of `event_time`/`event_type`.

Response example:

```json
{
  "data": {
    "imported_count": 214,
    "error_count": 2,
    "errors": [
      { "row": 47, "error_code": "...", "message": "No employee found matching identifier \"9981\"." },
      { "row": 112, "error_code": "...", "message": "clock_out is before clock_in." }
    ]
  }
}
```

### 18.5 Scheduling

- `GET|POST /schedules` - every plan; create an empty draft (`week_start_date`, optional `label`, `note`)
- `GET|PUT|DELETE /schedules/{schedule}` - `PUT` changes `label`/`note`; only a draft can be deleted
- `POST /schedules/suggest`, `GET /schedules/suggest/{run}` - generate, on the queue (§28.11)
- `POST /schedules/{schedule}/submit`; `POST /schedules/{schedule}/approve`, `/reject` (`note` required), `/unlock` (optional `note`) - super_admin only (§12.3d)
- `GET /schedules/{schedule}/acknowledgments` - who has seen the current version (§12.7)
- `GET /schedules/{schedule}/export/pdf`, `GET /schedules/{schedule}/export/excel` - the plan to print, one row per person; optional `locale` (§12.8)
- `GET /schedules/{schedule}/alternative-candidates` - who could take a slot (§12.2a)
- `POST /shift-assignments`, `PUT|DELETE /shift-assignments/{assignment}`, `PATCH /shift-assignments/{assignment}/move` (§27.4)

A schedule (`GET /schedules/{schedule}`) carries `id`, `week_start_date`, `label`, `note`, `status`, `created_by`, `approved_by`, `approved_at`, `generated_scope`, `was_approved_before`, `version`, `rejection_note`, `unfilled_slots` (computed live on every read: each open slot, `blocking` when it is a mandatory station - §12.3b) and `assignments`.

#### Example: `POST /schedules/suggest`

Request example:

```json
{
  "week_start_date": "2026-11-15",
  "schedule_id": 30,
  "line_ids": [1, 2],
  "slot_types": ["day", "afternoon", "night"],
  "role_ids": null,
  "ranking_mode": "fair",
  "line_slot_exclusions": [{ "line_id": 2, "day_of_week": 6, "slot_type": "day" }],
  "role_slot_exclusions": [{ "role_id": 18, "day_of_week": 7, "slot_type": null }]
}
```

- `schedule_id` regenerates that draft (its manual assignments stay, §27.1); without it a new draft is created
- `role_ids` limits generate to these roles; null means all
- `ranking_mode` is `"fair"` or `"cost"` (§28.10)
- `line_slot_exclusions`: a line's shift that doesn't run that weekday (ISO 1-7); `role_slot_exclusions`: a role not needed that weekday, on one shift or (`slot_type` null) all day

Response (202):

```json
{ "run": { "id": "<uuid>", "status": "queued", "message": null, "schedule": null } }
```

`GET /schedules/suggest/{run}` answers the same shape: `running`, then `completed` with `schedule` (rendered like `GET /schedules/{schedule}`), or `failed` with the reason in `message`. A run is kept for an hour; after that it answers 404.

#### Example: `PUT /shift-assignments/{assignment}` (manual time-split)

Request example (`PUT` takes the whole assignment):

```json
{
  "employee_id": 12,
  "line_id": 1,
  "shift_pattern_id": 4,
  "work_date": "2026-11-18",
  "role_id": 11,
  "starts_at": "08:00",
  "ends_at": "10:00"
}
```

This narrows an existing 08:00-16:00 assignment down to its first two hours, freeing the employee to hold a different station for the remainder of the shift via a second assignment row (§11a.3b) - rejected by validation if it would overlap another station assignment for the same employee and day. `POST /shift-assignments` takes the same fields plus `schedule_id`; `PATCH .../move` takes `line_id`, `shift_pattern_id` and `work_date`. Each also accepts `notes` and `confirm_override`, and answers:

```json
{
  "assignment": { "id": 5894, "...": "..." },
  "rule_results": [
    { "rule_key": "max_weekly_hours", "status": "violation", "message": "..." }
  ]
}
```

A violation never blocks the write (§27.3).

#### Example: `GET /schedules/{schedule}/alternative-candidates`

Query params: `line_id`, `shift_pattern_id` (null for a flexible-hours role), `work_date`, `role_id`, `ranking_mode` (`fair`|`cost`), and optionally `starts_at`/`ends_at` (the hours a flexible-hours role, or overridden hours, would get).

Response example:

```json
{
  "data": [
    {
      "employee": { "id": 12, "first_name": "Ahmet", "last_name": "Yilmaz" },
      "score": 202,
      "qualified": true,
      "rule_compliant": true,
      "exclusion_reason": null,
      "violates_employee_constraint": false,
      "week_hours": 32,
      "contract_hours": { "min": 40, "max": 40 }
    },
    {
      "employee": { "id": 27, "first_name": "Elif", "last_name": "Demir" },
      "score": null,
      "qualified": false,
      "rule_compliant": true,
      "exclusion_reason": "Not qualified for Dough Prep - Line 3",
      "violates_employee_constraint": false,
      "week_hours": 24,
      "contract_hours": { "min": 32, "max": 40 }
    }
  ]
}
```

Every active employee is listed, the eligible ones first, by `score` then employee id; the others follow with their `exclusion_reason` so the planner knows exactly what they'd be overriding (§11a.4). `score` is the fairness points in fair mode (§17.11b) or this shift's cost with surcharges in cost mode, and null for a candidate who isn't eligible. `week_hours` is what this plan already gives them this week, a shift and its tasks counted once; `contract_hours` comes from their employment terms. Whoever already holds that exact slot is left out.

### 18.6 Reports

- `GET /reports?start_date=...&end_date=...` - headcount and cost for the period (§14)
- `GET /reports/export/pdf?start_date=...&end_date=...`
- `GET /reports/export/excel?start_date=...&end_date=...`

### 18.7 Employee Self-Service (`/me`)

- `GET /me/schedule` - optional `week_start_date` (default: this week) and `weeks` (1-6, for the month view); answers `visibility_scope`, the `weeks` of the range with their state (`published`/`updating`/`unplanned`, §15.6), the approved-plan `assignments` of the range by that scope, and the employee's own approved `leave_days` and `shift_notices`
- `GET /me/profile`
- `GET /me/company-settings` - the same settings as `GET /company-settings`; the PWA uses the week start, notice periods and emergency number
- `GET|POST /me/leave-requests` - own requests; a new one is always Vakantie (§13.6)
- `GET /me/shift-notices/eligibility?shift_assignment_id=...`, `POST /me/shift-notices` (§13b)
- `GET /me/pending-acknowledgments`, `POST /me/schedules/{schedule}/acknowledge` (§12.7)
- `POST /me/push-subscriptions`, `DELETE /me/push-subscriptions/{pushSubscription}` (§18.4a)

#### Example: `POST /me/shift-notices`

```json
{ "shift_assignment_id": 5894, "type": "late", "delay_minutes": 30, "note": "Train delayed" }
```

Refused (422 on `shift_assignment_id`) when the shift is less than `shift_notice_min_notice_hours` away.

### 18.8 Shift Notices, Dashboard & Company Settings

- `GET /shift-notices` - filters `status`, `employee_id`, `type`; paginated, submitted ones first (§13b)
- `POST /shift-notices/{shiftNotice}/acknowledge`
- `GET /dashboard/summary` - the counts, pending items, this week's plans and who is on leave (§10A.1)
- `GET /dashboard/planning-calendar?weeks_before=...&weeks_after=...` - each week's plans (defaults 4 and 4, at most 52; the dashboard asks 2 and 6)
- `GET|PUT /company-settings` - week start, notice periods, emergency number
- `PUT /company-settings/fairness-weights`, `PUT /company-settings/planner` - super_admin only (§17.11a, §28.10)

---

## 19. Rule Engine Implementation Specification

### 19.1 Goals

- keep every scheduling constraint isolated and independently testable
- allow future Dutch ATW rules to be added without touching existing rule code
- keep violations visible, never silently blocking

### 19.2 Evaluation Pipeline

The backend should support, per candidate assignment:

1. build an `EmployeeScheduleContext` (the employee, their `employment_terms`, their existing assignments for the week, the candidate new assignment)
2. run every `enabled` rule from `config/scheduling_rules.php` against that context
3. collect all `RuleResult`s
4. surface violations to the planner (schedule grid) and/or the suggestion engine (as a filter)

### 19.3 Provider-Style Abstraction

The product should not hardcode which rules are active in code paths outside config:

- rule interface (`SchedulingRule`)
- concrete rule implementations (one class per rule)
- a config file toggling which are enabled
- the `RuleEngine` orchestrator, which knows nothing about individual rule logic

### 19.4 Frontend Rule Display Rules

- every violation returned by the API must be shown against the specific cell/employee/day it applies to
- the planner must be able to approve a schedule that still has open (acknowledged) violations - this is a deliberate design choice, not an oversight

---

## 20. Notification Specification

### 20.1 Trigger Rules

- `ShiftAssignmentService` calls `notifyAssignmentChanged()` on every create, edit, move and delete, which sends `ScheduleChanged` only when the schedule is **approved**. Since only a draft can be edited (§12.3d), it doesn't fire in practice: a change to a published week reaches its employees as `ScheduleCorrected` when it is approved again (§12.7)
- fires once at the moment a schedule transitions to `approved` (for every employee with an assignment in it) - `ScheduleChanged` on a schedule's first-ever approval, or the distinct `ScheduleCorrected` notification (names the version number, links to the acknowledgment flow - §12.7) when `schedules.was_approved_before` was already true, i.e. this is a correction being re-approved. Never both for the same approval.
- does **not** fire for draft/proposed edits
- the account invitation (`UserInvited`, §10A.6a) is the only other notification, and goes by email only. Leave decisions and shift notices send none - employees see their leave on the PWA, and admins see shift notices on the dashboard (§13b)

### 20.2 Channels

- **Email**: Laravel's built-in mail (`Notification` with `toMail`). Recipients on `MAIL_BLOCKED_DOMAINS` (the made-up addresses of demo accounts) are dropped before sending by `BlockedMailDomainFilter`, a `MessageSending` listener, so they never bounce; a message left without recipients isn't sent
- **Push**: Web Push (the standard browser/OS push protocol), via a custom notification channel built on the `web-push` PHP library (VAPID-authenticated, no third-party notification vendor or account required), queued

Both channels fire together for every notification; there is no per-employee channel preference in the initial build. Email always fires if the employee has one on file. Push fires to every active push subscription the employee has registered (potentially more than one, if they installed the PWA on more than one device) - see §20.2a.

### 20.2a Push Subscription Lifecycle

- when an employee installs the PWA and grants notification permission (prompted from within the app, not on first load - see §21.2), the frontend registers a **push subscription** (endpoint + keys) with the backend via `POST /v1/push-subscriptions` and stores it against that employee
- an employee can have multiple active subscriptions (one per installed device/browser); a notification is pushed to all of them
- a subscription that the push service reports as expired or invalid (e.g. the browser returns a 410 Gone on send) is deactivated automatically - no admin action needed, and it does not affect email delivery for that employee
- revoking notification permission in the browser, or uninstalling the PWA, naturally stops that subscription from receiving pushes; the backend lazily deactivates it on the next failed send rather than requiring an explicit "uninstall" signal from the browser (which isn't reliably available)

### 20.3 UX Requirements

- the planner sees a confirmation that notifications were queued after approving/editing an approved schedule
- a failed send on either channel (push or email) must be logged and retryable independently, without blocking or failing the other channel for the same notification
- the PWA prompts for notification permission at a meaningful moment (e.g. right after first successful login, with a plain-language explanation of why), not silently or immediately on page load, per standard Web Push UX guidance

### 20.4 Acceptance Criteria

- approving a new schedule sends one email, plus one push notification per active subscription, per affected employee
- editing a single assignment in an already-approved schedule sends a notification only to the employee(s) whose assignment changed
- notification sending never blocks or slows down the approval/edit HTTP response (queued)
- a push send failure (e.g. expired subscription) does not prevent the email for the same notification from being sent, and does not surface as an error to the planner
- an employee who has never installed the PWA still receives the email side of every notification

---

## 21. PWA Specification

### 21.1 Goals

- installable to a phone home screen directly from the browser
- usable for viewing the current cached week while offline
- feels like a lightweight native app, not a website

### 21.2 Requirements

- `vite-plugin-pwa` integrated into the frontend build
- a web app manifest (name, icons, theme color matching §7.2)
- a service worker caching the employee schedule view and its current week's data
- updates: `registerType: 'prompt'`, with no update prompt yet - a new deploy only shows once every tab and the installed app are closed, or after a hard reload (§26)
- a service worker `push` event handler that displays a system notification when a `ScheduleChanged` push arrives (§20), and a `notificationclick` handler that opens the app to the affected week
- a notification-permission prompt shown once, after first login, with plain-language copy explaining what it's for (§20.3) - not on page load, and not repeated if the employee dismisses or denies it (a manual "enable notifications" control remains available in settings for someone who wants to opt in later)

### 21.2a Install Prompt at Account Creation

Rather than waiting for the employee to discover installation on their own, the account-creation screen itself (the same screen where they pick their `locale`, §21a.4) prompts them to install the PWA, with platform-specific handling since browsers differ in what they allow:

- **one sentence explaining why**, shown regardless of platform, before either flow below: something like "Install this app on your phone to get notified the moment your schedule changes." (translated per §21a.3, since this is UI copy like any other)
- **Android / Chrome (and other browsers supporting the installation API)**: an "Add to Home Screen" button is shown directly on the account-creation screen. The frontend listens for the browser's `beforeinstallprompt` event; if it has fired (meaning the browser is willing to install this PWA), clicking the button calls the browser's native install flow immediately - the account-creation screen triggers it itself rather than waiting for the employee to find it in a browser menu.
- **iOS / Safari**: Safari does not expose a `beforeinstallprompt` event and does not allow a webpage to trigger installation programmatically - Apple restricts this to a manual, user-driven action. When an iOS Safari user agent is detected, the account-creation screen instead shows a short, visual step-by-step guide in place of the button: "Tap the Share icon, then 'Add to Home Screen'" (with an icon/screenshot illustrating the Safari share icon), since this is the only way iOS supports the install flow.
- neither flow blocks account creation - both are presented alongside the registration form as a recommended next step, and account creation itself succeeds whether or not the employee installs the PWA in that moment; the manual "enable notifications" / install entry point in settings (§21.2) remains available afterward for anyone who skips this step

### 21.3 Acceptance Criteria

- the employee schedule view can be added to a phone's home screen
- the most recently loaded week remains viewable without a network connection
- opening the installed PWA does not show a browser address bar
- granting notification permission registers a push subscription with the backend; denying it leaves the app fully usable, with email as the sole notification channel
- on Android/Chrome, the account-creation screen's install button triggers the native install prompt directly, without the employee needing to find it in a browser menu
- on iOS/Safari, the account-creation screen shows the manual Share → Add to Home Screen instructions instead of a button, and does not attempt to auto-trigger an install
- skipping installation at account creation does not block or interrupt registration

---

## 21a. Internationalization (i18n) Specification

### 21a.1 Goal

Make the entire product usable, for both the `admin` and `user` roles, in any of six languages, chosen once at registration and changeable at any time afterward.

### 21a.2 Supported Languages

- English (`en`)
- Turkish (`tr`)
- Dutch (`nl`)
- Spanish (`es`)
- Romanian (`ro`)
- Ukrainian (`uk`)

This set is chosen to match the factory's actual workforce composition (a mixed permanent and temp-agency staff drawn from multiple nationalities), not just the admin's language.

### 21a.3 Scope of Translation

Everything user-facing must be translatable, not just static labels:

- all frontend UI strings (admin desktop screens and the employee PWA), via `react-i18next` (or equivalent) with one JSON resource file per locale
- backend-generated content that reaches a person directly: rule-violation messages (§16.4), the `ScheduleChanged` notification content across all three channels (§20), and validation error messages returned by the API, via Laravel's built-in localization (`lang/{locale}/*.php`)
- day names, dates, and hour formats must be locale-aware where displayed (e.g. day-of-week headers in the schedule grid)

Not required to be translated: raw data the admin enters themselves (employee names, agency names, notes/free-text fields) - only the product's own generated text.

### 21a.4 Locale Selection Flow

- **at registration**: the account-creation screen requires an explicit language selection before the account can be created - there is no silent default (this applies to both an admin creating their own account and an admin creating an employee's `user` account, or a future self-registration flow if one exists). This same screen also carries the PWA install prompt described in §21.2a, since both are one-time, first-run setup steps that belong together.
- **after registration**: a locale switcher is available from the profile/settings area for both `admin` and `user` roles at any time; changing it takes effect immediately for the current session and is persisted to `users.locale` (§17.1) for all future sessions and all future notifications
- **as built (2026-11-22):** the language menu (`LanguageSelect`) sits at the bottom of the admin sidebar (and in the admin's mobile header) and in the employee app's top bar. A pick switches the UI at once and saves it with `PUT /auth/locale` (any logged-in account). After login the UI follows `users.locale`; before login, the language last picked on that device, else the browser's, else English. Dates (dayjs) follow it too. The API answers in the user's language (`UseRequestLocale` middleware: `users.locale`, or `Accept-Language` before login, which the app sends as its current language)

### 21a.5 Notification Content Localization

Both notification channels (§20) are plain, freely-authored content controlled entirely by this product - unlike the earlier WhatsApp-based design, there is no third-party template pre-approval process to plan around. The `ScheduleChanged` notification's `toMail` and push-payload content are both rendered from the same Laravel `lang/{locale}/*.php` strings used elsewhere (§21a.3), in the recipient's stored `locale`, with no per-language external approval step or timeline dependency.

### 21a.6 Acceptance Criteria

- a new account cannot be created without explicitly picking one of the six languages
- switching language in settings immediately changes the UI language without requiring logout
- a rule-violation message, and an email/push notification, are generated in the recipient's stored `locale`, not the admin's or the sender's
- adding a UI string without a translation entry for all six locales should be caught in code review/CI (e.g. a lint step comparing locale JSON key sets), not discovered by a user seeing an untranslated key

### 21a.7 Known Issues (Resolved)

- ~~**The UI doesn't follow the user's language.**~~ - **Resolved 2026-11-22:** the language menu, `PUT /auth/locale` and the API's locale middleware (§21a.4).
- ~~**Much of the text isn't translated yet.**~~ - **Resolved 2026-11-22:** the 154 keys per language that were English copies in `frontend/src/locales/*/common.json`, and the backend's `validation.php` (with the common field names under `attributes`), `auth.php`, `passwords.php`, `pagination.php` and the leftover module messages are now translated in all five other languages. Words that are the same in a language stay so (e.g. Dutch "Dashboard", "Status").
- ~~**Some screens still have hard-coded English text.**~~ - **Resolved 2026-11-24:** the schedule grid, the assignment form, the "who else" panel, the weekly summary, the company and planner settings, time & attendance, and the smaller components now take every word from the locale files (about 190 keys more). The backend's own messages followed: schedule review and editing errors (`lang/*/scheduling.php`), rule warnings, the candidate list's reasons, and the report's PDF/Excel headings (`lang/*/reporting.php`). Form validation messages come from zod's own translations, switched with the UI language. A generate run is a queued job with no request of its own, so it carries the language of the admin who started it, and a failure reaches them in it.

---

## 22. Non-Functional Requirements

### Performance

- generating a full-week suggestion across 3 lines/3 shifts should complete in a few seconds for a normal-sized workforce
- the admin schedule grid should remain responsive when editing a single cell (no full-grid reload per edit)

### Reliability

- schedule approval must be idempotent - re-approving an already-approved schedule must not re-send duplicate notifications for unchanged assignments
- notification failures must be logged, not silently swallowed

### Accessibility

- the schedule grid must remain usable with keyboard navigation for power users (the planner)
- color-coded statuses (approved/violation/leave/sick) must not be the *only* signal - use icons/labels alongside color

### Maintainability

- backend code organized by domain/service, not by generic CRUD-only controllers
- rule logic isolated from suggestion-generation logic from notification logic
- no hidden scheduling rules embedded directly in controllers or Blade/React views

---

## 23. QA and Acceptance Checklist

### Staff & Agencies

- an employee of either type can be created, edited, deactivated
- an agency can be created and linked to uitzendkracht employees
- `employment_terms.max_weekly_hours` can be changed without losing the prior value's history
- an employee can be created with no linked user account, and remains fully schedulable
- an admin can link an existing user account to an employee, then unlink it, without deleting either record
- a user account already linked to one employee cannot also be linked to a second one
- an admin can create a pay rate surcharge rule (days, time window, percentage) applicable to both hourly and monthly employees
- a shift that only partially overlaps a surcharge rule's time window is costed at the surcharge rate only for the overlapping hours, base rate for the rest
- when two active surcharge rules overlap the same time segment, only the higher percentage applies to that segment - they never stack

### Lines & Shift Patterns

- a new shift pattern with an arbitrary start/end time can be added without a code change
- deactivating a line does not delete historical shift assignments

### Roles & Competency Matching

- a role can be created as line-specific (tied to exactly one line) or line-independent
- a role is created as a station or a secondary task, and `requires_coverage` is only ever configurable for stations
- an employee qualified for a line-specific role on one line is never treated as qualified for the identically-named role on a different line
- an admin can view and edit an employee's qualified roles from the staff detail screen
- an employee's preferred stations keep them on that station, or its line, when generating; they still work elsewhere when a shift would go uncovered, or to keep one shift type a week or fill their contract hours
- an admin can still manually assign an unqualified employee to a slot, with a required, visible confirmation step
- a mandatory-coverage station left unfilled blocks schedule approval, with the blocking slot(s) clearly identified
- an employee can be manually given a time-split across two different stations within one shift, and can hold a secondary task alongside a station, but can never be double-booked on two overlapping stations
- a station can have more than one employee manually assigned to it, even though auto-suggestion only ever fills it with one
- a secondary task can be created as station-attached, line-attached, or fully unattached, and this choice is unavailable when creating a station instead
- suggestion generation only assigns a line-attached secondary task to an employee already working a station on that same line that shift
- suggestion generation distributes secondary tasks by each employee's total secondary-task count across all task types, not per task type
- an admin creating a new line-specific station before any employees exist, and only afterward qualifying employees for it, works without any ordering error in the UI

### Leave & Sick

- an approved Vakantie/ziek record removes the employee from the suggestion pool for every day in range
- a day with no assignment ("vrij") requires no approval workflow

### Time & Attendance

- a Simple-shape and a Detailed-shape file for the same underlying data produce equivalent stored attendance entries
- an entry auto-links to a matching `shift_assignment` when one exists, and imports successfully unlinked when one doesn't
- a row with an unmatched employee or an invalid time range is reported as a specific per-row error, not silently dropped
- an admin can manually edit an imported entry's employee match, date, or times after the fact
- cost calculations use break-adjusted actual hours when attendance data exists for an employee/date, and planned shift duration when it doesn't, without erroring on partial coverage

### Weekly Scheduling

- suggestion generation never proposes a slot for someone on approved leave that day
- suggestion generation never proposes a slot that violates `MaxWeeklyHoursRule` (unless later manually overridden)
- suggestion generation never automatically proposes an employee for a line-specific role they are not qualified for on that exact line
- a slot with no qualified, rule-compliant candidate is flagged as unfilled and surfaces a ranked alternative-candidates list, rather than being silently left blank
- a manual edit re-evaluates rules immediately and updates the violation panel
- approving a schedule is a single explicit, auditable action
- dragging an assignment card to a new line/shift/day cell persists the move and re-validates it immediately
- dragging or manually assigning an unqualified employee into a role slot requires an explicit confirmation before it commits

### Reporting

- headcount and cost reports reflect only approved `shift_assignments`
- cost breakdown correctly separates vast vs. uitzendkracht, with per-agency subtotals
- PDF and Excel exports open correctly

### Employee View & Notifications

- a new employee defaults to `own`-only visibility
- an admin changing visibility scope takes effect immediately for that employee
- an approved-schedule change sends an email, and a push notification to every active subscription, for the affected employee
- an employee who never installed the PWA still receives the email
- the schedule PWA installs to a phone home screen and works offline for the cached week

### Internationalization

- registration cannot be completed without an explicit language choice
- changing language in settings applies immediately, without logout, for both admin and employee roles
- a rule-violation message and a schedule-change notification (email/push) are rendered in the recipient's stored locale, never the sender's
- all six locales have complete, non-empty translation coverage for every UI string and notification template
- on Android/Chrome, the account-creation screen's install button successfully triggers the browser's native PWA install flow
- on iOS/Safari, the account-creation screen shows the manual install instructions instead of a non-functional button
- account creation succeeds whether or not the employee acts on the install prompt

### Backend

- controllers remain thin
- rule engine can be extended with a new rule class + config entry, with zero changes to existing rule classes
- notification sending is queued and does not block the triggering request

---

## 24. Build Order

**Status: complete.** All 9 steps below shipped and the system has been extended well beyond them since (§12.6, §12.3c, §12.7, §13.5, §27) - this section is kept as the historical build sequence, not a current to-do list.

Recommended implementation order:

1. project skeleton: Laravel API setup, PostgreSQL, Sanctum, `spatie/laravel-permission` + role/visibility-scope seeding, React+Vite+TS skeleton, `react-i18next` + Laravel localization wired in from the start with `locale` on registration (§21a), login. The account-creation screen's layout (identity fields + language selector) is built here, but its install-prompt section (§21.2a, §10A.6a) is a placeholder until step 7 - a working `beforeinstallprompt` listener needs the PWA manifest that doesn't exist yet, so wire it up properly in step 7 rather than half-building it twice.
2. staff & agencies module (employees, employment terms, agencies) - migrations, models, controllers, resources, admin frontend screens
3. lines, roles & shift patterns module - migrations, models, controllers, resources, admin frontend screens, including `scheduling_roles` (station vs. secondary task, `requires_coverage`) and `employee_scheduling_roles` (§11a), the qualified-roles editor on the staff detail screen, and `pay_rate_surcharge_rules` (§11.2c) with its admin screen
4. leave & sick tracking module - migrations, models, controllers, approval flow, admin frontend screens
5. weekly scheduling core: `schedules`, `shift_assignments` (including `starts_at`/`ends_at` time-split support, §11a.3b), rule engine (`MaxWeeklyHoursRule` + disabled skeletons), `ScheduleSuggestionService` (with `ranking_mode`: fair/cost, and role-qualification filtering per §12.2), suggest/approve endpoints, mandatory-coverage approval blocking (§12.3b), admin schedule grid with drag-and-drop (§12.3a), unfilled-slot flagging and the alternative-candidates lookup (§12.2a, §12.2b)
6. time & attendance module (§13a): `time_clock_entries`/`time_clock_breaks` migrations/models, the Simple and Detailed CSV/Excel import parsers, employee/date auto-matching against `shift_assignments`, the import screen with column mapping and per-row error reporting, and manual-correction editing
7. reporting & export: headcount and cost reports, PDF/Excel export, with cost figures preferring actual `time_clock_entries` data over planned shift duration where available (§14.2)
8. employee schedule view (PWA) + notifications: `visibility_scope`-aware view, `vite-plugin-pwa` setup, VAPID key generation, push-subscription registration (§20.2a), `ScheduleChanged` notification (email + Web Push), all rendered per the recipient's `locale` - this is also where the account-creation screen's install prompt (§21.2a) becomes fully functional, once the manifest and `beforeinstallprompt` plumbing it depends on exist
9. frontend polish: unified visual system across admin and employee views, UX refinement, full translation coverage audit across all six locales

Step 5 depends on steps 2-4 (the suggestion service reads staff/line/role/shift-pattern and leave data). Step 6 depends on step 5 (attendance entries auto-match against `shift_assignments`). Step 7 depends on step 6 (cost reporting reads attendance data). Step 8 depends on step 5 (notifications trigger off `shift_assignments` changes). This ordering must be preserved. Localization (step 1) is foundational, not additive - every screen and notification built in steps 2-8 must use the translation system from the start rather than having strings retrofitted later. Unlike an earlier version of this plan that used WhatsApp/SMS, Web Push requires no third-party account, external approval process, or per-language template review - step 8 has no external dependency to wait on.

---

## 25. Final Success Criteria

The build is successful when:

- a planner can generate a rule-aware weekly draft across 3 lines and 3 shifts in a few clicks, instead of building it by hand in Excel
- every rule violation is visible before approval, and approval remains a deliberate, explicit action
- every employee, by default, can see only their own schedule on their phone, installable as a PWA
- an approved schedule change reliably reaches the affected employee by email, and by push notification on any device where they've installed the PWA
- permanent vs. agency cost and headcount are clearly separated in every report
- the rule engine can grow to cover more Dutch ATW constraints later without a rewrite
- any admin or employee can use the product entirely in their own language, chosen at registration and changeable anytime, across all six supported languages
- nobody is ever automatically scheduled into a line-specific position they aren't qualified for, and every case where the system couldn't find a qualified person is surfaced, ranked, and actionable rather than silently dropped
- a schedule can never be approved with a mandatory work station left completely uncovered, while every other constraint in the system remains an overridable warning

---

## 26. Open Items (Require a Follow-Up Decision, Do Not Block Build Start)

- ~~**Employee self-service leave requests**~~ - **Resolved, built.** Employees request annual leave (Vakantie) from the PWA at least `annual_leave_min_notice_days` ahead (§13.6), and report sick or late for one shift with a shift notice (§13b); Ziek and Short Excuse date ranges are entered by an admin. §13.5 layers an additional creation-time restriction on top for Vakantie against an already-approved week.
- ~~**Required headcount per line/shift/role/day**~~ - **Resolved, built.** `scheduling_roles.min_headcount` (§17.5a) is a per-role field, admin-set from the Roles screen - not a per-week configurable input.
- **Notification scope for `line`/`company`-visibility employees**: still open - whether a change to a colleague's shift (not the viewing employee's own shift) should also trigger a notification to employees with `line`/`company` visibility, or whether notifications stay strictly "your own assignment changed."
- **Bulk qualification assignment**: still open - whether roles can only be granted one employee at a time from the staff detail screen, or whether a "assign this role to multiple employees at once" screen is needed for faster onboarding.
- ~~**Roster planner weekend policy (§28.4)**~~ - **Resolved:** a super_admin setting (`planner_weekend_policy`, §28.10), defaulting to `fair`.
- **PWA update prompt**: still open - whether the app shows "a new version is available - reload" after a deploy (`onNeedRefresh` plus a `SKIP_WAITING` message in `sw.ts`), instead of waiting for every tab to close (§21.2).

---

## 27. Scheduling Algorithm - Implementation Reference

This section was previously a separate document (`docs/scheduling-algorithm.md`), folded in here per the "one document" rule in §1. It's a code-level companion to §12 (what the algorithm does) and §12.6 (the fairness/rotation layer specifically) - §12/§12.6/§12.3c/§12.7 are the authoritative behavior spec; this section explains *where in the code* that behavior lives and names a few implementation details (file paths, exact method names) that are useful for anyone changing the algorithm but aren't product requirements in their own right.

**Primary files:** `backend/app/Modules/Scheduling/Services/ScheduleSuggestionService.php` (the `generate()` engine), `SlotCandidateRanker.php` (candidate ranking), `MandatoryCoverageChecker.php` (§12.3b), `LeaveConflictChecker.php` (§12.3c), `EmployeeFairnessScoreService.php` / `RoleRotationService.php` (§12.6), `ShiftAssignmentService.php` (manual create/update/move/delete), `ScheduleService.php` (§12.3d/§12.7's status machine), `ScheduleAcknowledgmentService.php` (§12.7). All scoped under `app/Modules/Scheduling`, `Lines`, `Staff`, `CompanySettings`.

### 27.1 Generate Suggestion - Step by Step

1. **Check the draft to regenerate** (`regenerableSchedule()`), if `scheduleId` is given. It must still be editable and `canBeGenerated()`: §17.7's `was_approved_before` never resets, so a once-approved schedule fails this permanently. Nothing is changed yet.
2. **Resolve concrete shift patterns** per line via `shift_pattern_group_id` (§17.6) into a `"lineId|slotType"` map.
3. **Split roles** into station vs. secondary-task collections for the selected lines/scope.
4. **Ask the roster planner** (`RosterPlanner::planWeek()`, §28.9) for `planner_horizon_weeks` weeks of lead shifts (`openShiftLeadShifts()`) and stations (`openStationSlots()`).
   - When it can't answer, `RosterPlannerUnavailableException` stops generate here. The run is reported as failed with the reason (§28.11), and an existing draft keeps every assignment.
5. **Prepare the draft** (`prepareDraft()`): delete the previous `auto_suggested` rows of the draft being regenerated (manual ones survive), or create a new `draft`.
6. **Seed `$fairScores`** from `EmployeeFairnessScoreService::recentScoresByEmployee()` (8-week lookback, approved-only), and role rotation when `role_rotation_enabled`. Here both only spread secondary tasks.
7. **Day loop** (7 calendar days):
   - `assignFlexibleRoles()` (day-specific-hours roles, once/day);
   - `placePlannedShiftLeads()` (the planned leads, second leads included);
   - then for each selected `slotType`:
     - `stationsRunning()`: each station that runs;
     - its planned operators placed by `placeStationAssignment()`, `status=proposed`, `source=auto_suggested`;
     - secondary tasks for that slot (`assignSecondaryTask()`), riding whoever already holds a lead or station assignment this slot, per §11a.2's `attachment_type`. A line-independent task takes its holder's own line hours (§27.5 item 4).
8. **Result**: the refreshed `Schedule`. What the planner left short isn't collected here: `ScheduleResource` reports it live through `MandatoryCoverageChecker` (§12.3b), and `AlternativeCandidateService` offers the alternatives.

### 27.2 SlotCandidateRanker - Alternatives

One entry point: `rankAllForRole()`. It scans the *entire* active workforce regardless of qualification, annotated with exclusion reasons. It serves the alternatives generate attaches to an open slot and the manual alternative-candidates lookup (§12.2a).

`evaluateCandidate()`'s elimination chain, in order: qualified? -> role-excluded? (§17.5e) -> unavailable? (§17.5d) -> `RuleEngine` violation? (§27.3) -> score. `CandidateData::isEligible()` requires all four gates to pass.

`sortCandidates()`: eligible candidates first, by score - in cost mode the shift's surcharge-aware cost (§11.2c) with recent workload breaking ties, in fair mode the recent weighted workload - then `employee_id` ascending (§12.6 item 3). The excluded candidates follow in their incoming order.

### 27.3 RuleEngine

Directory: `app/Modules/Scheduling/RuleEngine/`. `RuleEngine` itself knows no rule class names - it reads `config/scheduling_rules.php`'s `rules` map and resolves `enabled: true` entries from the container, so adding a rule is a new class + one config line, zero changes to `RuleEngine` itself.

- **`MaxWeeklyHoursRule`** (enabled) - this week's existing assignments + the candidate slot's hours must not exceed `employment_terms.max_weekly_hours` (default 40).
- **`MinRestBetweenShiftsRule`** (enabled) - at least 11 hours between any two shifts (the Dutch ATW's "once a week, reducible to 8 hours" exception is deliberately *not* implemented - user-confirmed fixed 11 hours), checked only against the candidate's nearest neighbor shifts, independent of which `Schedule` row they belong to (so a Sunday-night-into-Monday-morning gap spanning two different weeks' schedules is still caught correctly).
- **`ConsecutiveNightShiftsRule`**, **`WeeklyMandatoryRestDayRule`** - skeletons only (`evaluate()` throws if ever called), `enabled: false` in config, reserved for future rules.

**RuleEngine is never a hard block except inside `SlotCandidateRanker::evaluateCandidate()`** (automatic station/lead assignment). `ShiftAssignmentService::create/update/move` always runs it and returns `rule_results`, but never refuses the write - purely informational (`RuleViolationBanner`, §16.4). `assignSecondaryTask()` never calls it at all (§27.5's first known limitation).

### 27.4 Manual Edit Validation Layer

`ShiftAssignmentService` (`create`/`update`/`move`/`delete`) - every call: `assertScheduleIsEditable()` (must be `draft` - §17A.8/§12.3), `assertRoleLineConsistency()`, then branches by role kind: a **station** role gets `assertNoStationOverlap()` (no two overlapping station assignments same employee/day); a **secondary_task** with `attachment_type !== 'line'` gets `assertSecondaryTaskHasStation()` (must have an overlapping station assignment that day - `attachment_type = line` is exempt, since that kind of task was never meant to require one). `confirmOverride` on the request DTO is carried through but **never enforced server-side** - a purely frontend UX convention (`ManualAssignmentFormModal`/`AlternativeCandidatesPanel` show a confirm dialog before sending it for a non-eligible candidate), not a security boundary.

### 27.5 Known Limitations

1. **Secondary-task assignment never runs through `RuleEngine`.** `assignSecondaryTask()` picks by "fewest secondary tasks taken this slot so far," not `MaxWeeklyHoursRule`/`MinRestBetweenShiftsRule` - an employee already at 40 hours via station assignments can still pick up unlimited secondary tasks with nothing checking or counting those extra hours anywhere.
2. ~~**Overlapping same-shift assignments are each counted as a full separate shift for hours purposes**~~ - **Resolved.** `MaxWeeklyHoursRule` counts hours through `EffectiveWorkedHoursCalculator`, which merges same-day overlapping assignments, so a station taken during a shift the employee already works (e.g. a lead's own shift) adds no hours - only the part outside it counts (a Line 2 night station, 02:00-10:00, on a lead working 00:00-08:00 adds 2 hours). A separate bug made it look unresolved: `SlotCandidateRanker::contextFor()` built the week with `endOfWeek(weekStartsOnCarbonDay())`, which runs a day into the next week (Carbon's argument is the day the week ends), so a lead at 40 hours whose next week's draft starts with a Sunday shift was shown as 8 hours over. Fixed with `CompanySetting::endOfWeekFor()`, which every week end should use.
3. **`LineOperatingClosure` has no admin UI.** The data model and `ScheduleSuggestionService` integration (§17.5's `isClosedOn()`) are fully wired, but setting which day/shift combinations a line is closed on is migration/tinker-only - no Lines-page UI exists for it yet.
4. ~~**A line-independent secondary task took the first present person's line hours.**~~ - **Fixed (found by `GenerateScheduleTest`).** `assignSecondaryTask()` resolved a task without a line (e.g. silo watch) to the line of whichever assignment was listed first that slot, then gave it to someone who might work another line. With Line 2's shifts two hours later than Line 1's, a Line 1 lead got silo watch on Line 2 hours and was booked 10 hours that day (42 a week). Each entry of the slot's present people now records its line (a lead's borrowed line included), and such a task takes its holder's own line's hours. Whether it's already filled is matched by slot type, not by one line's pattern.

---

## 28. Roster Planner (CP-SAT) - Shift Leads and Operators

**Status: the only schedule generator, for shift leads and station operators - the `planner` Docker Compose service, called by `ScheduleSuggestionService::generate()` (§28.9). The rule-based generator it replaced was removed in 2026-10.**

The rule-based engine it replaced (§12.6) decided one slot at a time and could only hold a weekly pattern through ranking preferences; it never looked weeks ahead. The roster planner solves the whole horizon at once with Google OR-Tools' CP-SAT solver. It replaces hand-made rotation templates (such as a fixed 5-week lead cycle): every run re-solves from the data, so a lead leaving, a new hire, a contract change or new availability needs no code change - only a new *kind* of rule does. It plans shift leads and station operators; secondary tasks stay rule-based.

### 28.1 Scope

For an N-week horizon (`planner_horizon_weeks`, 8 by default, §28.10) it decides who works which open shift. For shift leads that yields, per lead per week, one shift type and the exact days; for operators, also the station each shift. Generate uses it for the week being generated (§28.9). When the service isn't usable, generate refuses with the reason instead of staffing anyone another way.

### 28.2 Priority Order (user-approved)

| Tier | Rule | Kind |
|---|---|---|
| 1 | Personal limits (recurring unavailability such as day-only or never-Monday, approved leave), roles (a station only goes to its qualified, non-excluded operators; a lead shift only to leads), max weekly hours (no overtime), minimum rest between shifts (11h, §27.3), max shifts per day (so one station per person per shift) | Hard - never relaxed |
| 2 | Every shift gets its minimum staffing (one lead) | Penalty |
| 3 | One shift type per person per week; when someone has to mix types, the mixed weeks are shared out evenly | Penalty (the share is a tie-break right after the total, so it never adds a mixed week) |
| 4 | Contract hours filled, and no shift above its maximum (two leads); whatever contract time can't be filled is shared out evenly | Penalty, summed in minutes; on a tie the maximum wins (rather short hours than an over-full shift), then the shortfall is shared |
| 5 | Rotation direction (day -> afternoon -> night -> day) | Penalty |
| 6 | Preferred stations (§11a.3): an operator stays on a preferred station, or else on a preferred station's line - another station of that line costs 1 per shift, another line 3, so people move within their line before anyone changes line. Then spare leads on the shifts with an open station (§28.9). Then fairness (nights, Sundays, Saturdays, rotation breaks) and the weekend policy (§28.4); in cost mode labour cost comes right after the spare leads, before fairness (§28.10) | Penalty (preference added 2026-11-09, moved behind rotation 2026-11-11; spare leads added 2026-11-15) |

Tiers are solved lexicographically: each stage is minimised (proven optimal, or best found within its time limit), then pinned, before the next one starts - a lower tier can never cost a higher one anything. Because only tier 1 is hard, the model is always feasible: there is always a plan, and the response lists every relaxed rule with its tier (an uncovered shift is reported, not a failure).

### 28.3 Rules Derived From Data (nothing hard-coded)

- **Rotation exemption:** a person who can work only one type of the cycle (e.g. day only) is exempt; for everyone else "next type" skips the types that person can't work.
- **Fairness is proportional to contract hours** (minimum hours, or maximum hours when there is no minimum), history included; a person only counts for a dimension if they can work at least one matching shift (a day-only lead isn't compared on nights). Each dimension's max-minus-min spread is weighted and summed.
- **Contract target is capped by availability:** a week with leave lowers that week's target automatically.
- **Rest conflicts come from real start/end times,** so custom times (§12.2a) and per-line hours work, and `previous_shifts` carries the rule across the horizon start.

### 28.4 Weekend Policy

`fair` (default): fairness is optimised before weekend second leads are minimised - everyone gets an even share of Sundays and Saturdays, at the cost of some weekend shifts with two leads. `single_staffed`: weekend shifts are kept at their minimum first and fairness comes after - fewer weekend doubles, but whoever is forced into weekends by availability (a lead who never works Mondays works every Sunday of a day/afternoon week) ends up with more of them. It's the `planner_weekend_policy` company setting (§28.10), `fair` by default.

### 28.5 Contract

The `planner` Compose service (`roster/server.py`, image `docker/planner/Dockerfile`, code mounted from `./planner`) listens on the internal network only, with no host port and no authentication: `POST http://planner:8000/plan` takes the problem below and returns the plan, `GET /health` returns `{"status": "ok", "busy": bool}`. Errors come back as `{"status": "error", "message": ...}`: 400 unreadable JSON, 413 body over 10 MB, 422 malformed problem (checked before queueing), 500 solver failure. One plan is solved at a time, because a solve already uses all its worker threads, so concurrent requests wait their turn; callers need a timeout of a few minutes. The same body also works offline: `python -m roster < problem.json > plan.json`, with exit code 2 for malformed input. Weekdays are ISO (1 = Monday .. 7 = Sunday); times are local without a timezone, and a shift ending at midnight ends at 00:00 of the next day.

```json
{
  "horizon_start": "2026-11-01",
  "weeks": 12,
  "shift_types": ["night", "day", "afternoon"],
  "rotation": ["day", "afternoon", "night"],
  "rules": {"min_rest_hours": 11, "max_shifts_per_day": 1, "weekend_policy": "fair", "weekend_weekdays": [6, 7], "mode": "fair"},
  "fairness": {
    "dimensions": [
      {"key": "night", "types": ["night"], "weight": 1},
      {"key": "sunday", "weekdays": [7], "weight": 3},
      {"key": "saturday", "weekdays": [6], "weight": 3}
    ],
    "rotation_break_weight": 3
  },
  "shifts": [
    {"id": "2026-11-01/night", "date": "2026-11-01", "type": "night", "start": "2026-11-01T00:00", "end": "2026-11-01T08:00", "min": 1, "max": 2}
  ],
  "employees": [
    {
      "id": 12, "name": "Erdal", "min_hours": 40, "max_hours": 40, "hourly_cost": 25.0,
      "unavailable": [{"weekday": 1, "type": "night"}],
      "absences": [{"date": "2026-11-10"}],
      "week_hours": {"2026-11-08": {"min_hours": 32}},
      "previous_type": "day",
      "previous_shifts": [{"start": "2026-10-31T00:00", "end": "2026-10-31T08:00"}],
      "history": {"hours": 320, "counts": {"night": 0, "sunday": 3, "saturday": 0, "rotation_breaks": 0}}
    }
  ],
  "solver": {"stage_seconds": {"fairness": 60}, "workers": 8}
}
```

`unavailable`/`absences` entries without a `type` block the whole day. A shift with a `role` only goes to people whose `roles` list contains it (e.g. `"role": "station:16"` on a station, `"roles": ["station:16", "station:18"]` on an operator); a shift without one goes to anyone. A shift's optional `spare_for` lists other shifts' ids: its people beyond its `min` stand by for theirs, and the `spare` stage puts them where those shifts are short (a second lead on the shift with an open station). A shift's optional `paid_hours` (its hours with surcharges applied) and an employee's `hourly_cost` price it in cost mode (`rules.mode`: `fair` or `cost`). An employee's `group` (default empty) scopes fairness and the shares: people are only compared within their own group, and the group spreads are summed. An employee's optional `preference_penalties` (`{"station:17": 1, "station:39": 3}`) is the penalty for each shift worked in a role; roles not listed cost nothing, and the `preference` stage minimises the total. Everything except `horizon_start`, `shift_types`, `shifts`, `employees` and each employee's `id`/`max_hours` is optional. `solver.stage_seconds` caps each stage, in solve order (defaults in seconds): `coverage` 10, `single_type` 10, `mixed_share` 10, `contract` 10, `over_max` 10, `short_share` 10, `rotation` 30, `preference` 10, `spare` 10, then `fairness` 60 and `weekend` 30 (swapped under `single_staffed`). A stage that proves its optimum stops early. With the defaults, today's six leads take about 90 seconds for 12 weeks, because the fairness and weekend stages run to their limits; the seventh-lead case takes about 140.

The answer: `status` (`ok`, or `partial` when a stage found no solution in its time limit and the remaining tiers were left unoptimised), `summary` (`coverage_missing`, `extra_shift_types`, `hours_short`, `over_max_hours`, `preference_penalty`, `rotation_breaks`, `unbacked_gaps` (missing people on `spare_for` shifts with nobody spare standing by), `weekend_extras`), `stages` (value, proven-optimal flag, seconds per stage), `relaxed` (one entry per relaxed rule: `coverage` tier 2, `single_type` tier 3, `contract_hours`/`max_per_shift` tier 4, `rotation` tier 5, `preference` tier 6 (one per shift worked off preference, with its penalty), each with the shift or the employee and week it concerns), `totals` (per person: hours, each fairness count and, for anyone with preferences, `off_preference` shifts) and `weeks` (per week, per person: shift types, hours and the shifts themselves). The report is rebuilt from the assignments alone and re-checks every tier-1 rule, so a modelling bug can't silently produce an illegal plan.

### 28.6 Verified Scenarios

The test suite (`planner/tests/test_leads.py`) runs the same solver over 12 weeks from week 45 (Sunday-Friday three shifts, Saturday night only: 19 lead shifts a week, 1-2 leads each, every lead 40h). Each tier value below is a lower bound worked out by hand, so reaching it means optimal. The solver also proves it on its own in every case except the seventh lead: that argument is a pigeonhole (seven leads, three types, two per type), which CP-SAT doesn't prove within its time limit. It finds the value within seconds, then spends the rest of the contract and shortfall-share stages' limits (10 seconds each by default) trying to prove it.

Tier 6's fairness and weekend stages usually stop at their time limit with the best plan found, not a proven one. The parallel search also makes repeated runs differ slightly. For today's six leads, nights (25/20 - nights come in weeks of five, and twelve weeks don't split evenly over five leads), Sundays (8 each) and Saturdays (4 each) came out at their optimum in every run. Rotation breaks per lead differed by 1, and once by 2. CP-SAT's deterministic mode (`interleave_search`) was measured and rejected: it reproduces the same plan every time, but fairness got much worse (nights 30/20, rotation breaks 1-5). Repeatability belongs to the stability step in §28.8 instead.

| Team | Uncovered | Mixed weeks | Contract hours short | Rotation breaks | Why |
|---|---|---|---|---|---|
| Today's six (Erdal day only, Sander never Monday) | 0 | 0 | 0 | 12 | Erdal pins the other five to 1 day / 2 afternoon / 2 night every week, which forces one break a week |
| One fewer (Kars gone) | 0 | 12 | 0 | 15 | Single types would need a fifth rotating lead; coverage outranks single type, so one lead a week works two types. The four rotating leads take three mixed weeks each (a three-week block apiece); without the share all 12 fell to Sander |
| One more (a seventh lead) | 0 | 0 | 96h | - | A type fits at most two leads (night: 7 x 2 = 14 lead shifts); one lead shift a week can't be placed, and the tie-break keeps the two-lead maximum. The six rotating leads are 16h short each (Erdal is never on nights, where the extra lead lands) |
| Erdal without his day-only limit | 0 | 0 | 0 | 2 | Six leads split 2/2/2 and the cycle keeps that forever; only the first week breaks it |

### 28.7 Running the Tests

```
docker compose exec planner python -m pytest -q -p no:cacheprovider
```

The suite runs in about 2.5 minutes; `tests/test_server.py` covers the HTTP layer and `tests/test_roles_groups.py` roles, preferred roles (kept unless coverage or the rotation needs otherwise), groups, and spare people standing by on the shifts they back up. The Laravel suite runs on a separate PostgreSQL database, `personnelplanner_test` in the Compose `postgres` service, because three migrations use PostgreSQL-only SQL that SQLite can't run. To create it once: `docker compose exec postgres psql -U personnelplanner -c "CREATE DATABASE personnelplanner_test"`. Then run `docker compose exec backend php artisan test --compact`, about 15 seconds.

Safeguards:
- `tests/TestCase.php` refuses any database whose name doesn't end in `_test`, because feature tests wipe their database.
- `phpunit.xml` blanks `PLANNER_URL` in both `$_ENV` and `$_SERVER`. Compose puts it in `$_SERVER`, which Laravel reads first, so blanking only `$_ENV` let tests call the real service.

The tests:
- **`tests/Feature/RosterPlannerTest.php`** (no database): the problem built from loaded models, settings, cost mode and preference penalties, reading the answer, and the HTTP fallbacks.
- **`tests/Feature/EmployeeQualifiedRolesTest.php`:** preferred stations are saved with the qualified roles, kept when left out, and only a qualified station can be one.
- **`tests/Feature/GenerateScheduleTest.php`:** generate end to end on a small bakery built by `tests/Support/BuildsBakery.php` (2 lines with Line 2 two hours later, 3 stations, 6 leads, 8 operators plus a part-timer; 19 lead and 57 station shifts against 42 operator shifts):
  - the planner's answer placed exactly, using a simple valid stand-in answer;
  - only the ticked stations and tasks planned, and a station or task left out on the shifts unticked for it (no shift, no placement, no gap);
  - the real planner service, skipped when unreachable: all 19 lead shifts covered, exactly the 15 unavoidable station gaps, everyone at contract hours on one shift type, and an operator who prefers the Line 2 machine kept on it;
  - the 11 second leads on shifts with an open station, all but one: the leads split 2/2/2, so 4 day, 4 afternoon and 3 night shifts have a second lead, and open stations under all of them would need at most 7 operators on those types where 8 work one type each;
  - by hand (`tests/Feature/ManualAssignmentTest.php`), a second lead is offered for the open station on their shift and given it without a violation;
  - when the service is down, generate refuses and an existing draft keeps every assignment;
  - without a configured planner, no draft is created;
  - the generate endpoint queues a run that reports the regenerated schedule, or why the planner could not answer, or that the schedule is locked; an unknown run is a 404.

  Every result goes through `assertValidSchedule()`, which re-checks the hard rules from the stored rows: weekly hours, 11h rest, one station at a time, qualifications, unavailability, and no lead on a station.

### 28.8 Next Steps

1. ~~HTTP service and Docker Compose entry~~ - done (§28.5).
2. ~~Laravel client~~ - done (§28.9); its business settings are company settings (§28.10).
3. A 12-week preview screen.
4. Stability on re-solve: a stage that keeps already-shown weeks as close to the previous answer as possible.
5. ~~Operators~~ - done (§28.9).

### 28.9 Laravel Integration

`ScheduleSuggestionService::generate()` plans shift leads and station operators in one solve. `PLANNER_URL` must be set: Compose sets `http://planner:8000` for the backend and queue containers, and `phpunit.xml` empties it.

1. `openShiftLeadShifts()` lists every lead shift of the horizon: each day and slot type that at least one in-scope line runs (not closed, not excluded, has a pattern), with that line's hours. `openStationSlots()` lists every station that runs, with its own line's hours, `min_headcount` people, and one more on an `allows_second_person` station. Both repeat this week's lines, slot types and exclusions over the lookahead weeks.
   - **Stations and tasks per shift (user decision, 2026-11-09):** under each line's day/shift grid in the generate form, "Stations & tasks" opens a grid per station and task of that line. The roles with no line (shift leading, company-wide tasks, flexible-hours roles with one row of days) are one more entry in the "Lines" box, "Line-independent", with its own day/shift grid and list, on by default so a new week never loses its leads. Roles are ticked wherever their line (or the line-independent grid) runs; ticking a line, or one of its cells, ticks them there again. A line-independent role's off cells are sent as exclusions too, since there's no line exclusion to cover them, and the form reads the line-independent grid back from them. Unticked cells go out as `role_slot_exclusions` (`[{role_id, day_of_week, slot_type}]`, a null `slot_type` for a flexible role's whole day), are kept in `generated_scope` and restored in the form, and repeat over the lookahead weeks like the line exclusions. On those shifts the role is left out everywhere: no slot for a station, no lead shift when every shift-lead role is out, no secondary task, no copied flexible role, and no gap in `MandatoryCoverageChecker`. `role_ids` (whole roles in scope, null for all) is applied the same way to leads and flexible roles, but the form doesn't send it.
2. `RosterPlanner::planWeek()` loads the active shift leads (group `leads`, role `shift_lead`) and the active non-lead operators qualified for an in-scope station (group `operators`, one role `station:<id>` per qualified, non-excluded station, and `preference_penalties` from their preferred stations - 1 for another station of a preferred station's line, 3 for another line or a station with no line, none for someone without a preferred station), and builds the problem (`buildProblem()`, no database access):
   - contract minimum/maximum from `employment_terms`, with the configured default maximum when there's no contract;
   - recurring unavailability;
   - approved leave as absences;
   - last week's most-worked type as `previous_type`, from the latest schedule of the previous week, whatever its status;
   - last week's final two days as `previous_shifts`;
   - night/Sunday/Saturday counts and hours from the last 8 approved weeks as `history`;
   - each lead shift needs one lead per shift-lead role, with at most `max_leads_per_shift` leads, and is `spare_for` the stations of its date and slot type.
3. `RosterPlannerClient` posts it, waiting up to `planner.timeout` (260 s). Generate runs on the queue (§28.11), not in the web request.
   - A missing URL, no connection, a timeout, an error status or an unusable answer is logged as a warning and thrown as `RosterPlannerUnavailableException`.
   - Generate asks before touching the draft, so nothing changes. The run fails with the reason, and the page shows it.
4. Only the first week of the answer is kept (`RosterWeekPlanData`):
   - `placePlannedShiftLeads()` places each planned lead (the n-th lead of a shift on the n-th shift-lead role, any extra one on the first);
   - the station loop places each planned operator through `placeStationAssignment()`;
   - a lead role or station the planner left short shows as unfilled through `MandatoryCoverageChecker`;
   - secondary tasks are assigned by simple rules, riding whoever holds the shift.

The planner never covers a station with spare capacity elsewhere - no lead on a station, no one holding two stations, no overtime (user decision: those stay manual). What no qualified operator can take stays unfilled for the planner to handle by hand.

**Spare leads stand by on the open stations' shifts (user decision, 2026-11-15).** Six 40-hour leads have 30 shifts for 19 lead shifts, so 11 a week are second leads. They used to land on any shift of the lead's type, whether or not a station was open there, so a station could stand open on one shift while another had two leads. Each lead shift is now `spare_for` its date and slot type's stations, and the `spare` stage (right after preference) puts the second leads on the shifts where a station is open. Generate still never puts a lead on a station: the planner gives the open station to the second lead by hand (alternative candidates or a manual assignment), which adds no hours because the two overlap. The leads only lead, so the stage can only move where the second leads stand and which shifts the operators leave open. With single shift types the operators can't always leave an open station under every spare lead. In the test bakery one of 11 has none (§28.7).

A generate call solves 8 weeks (`horizon_weeks`) within `planner.stage_seconds`, 210 seconds at most (240 in cost mode):
- **Time:** for today's 6 leads and 13 operators (760 shifts over 8 weeks), coverage, hours and single types prove within seconds; rotation, fairness and weekends use their full limits. The solve takes about 128 seconds and the whole generate about 130 (measured end to end through nginx), where the removed rule-based path took about 5. The page says it can take two to three minutes while it runs.
- **Budget:** `single_type` gets 20 seconds, double the service default, because everything after it builds on it - cut to 3 seconds it stopped at dozens of mixed weeks where none are needed; it proves 0 in about 7.
- **Shorter budget:** an earlier 45-second budget, sized for nginx's old 60-second limit, gave the same coverage, hours and mixed weeks with about 30% more rotation breaks (24 vs 30-34 over the 8 weeks).
- **Concurrency:** the service solves one plan at a time. Generates run one after another on the queue worker, so a second one waits for the first instead of timing out.

Verified on isolated weeks of the development database:
- **Leads only (three consecutive weeks):**
  - every lead worked one type at 40 hours;
  - all 19 lead shifts were covered, with at most two leads a shift;
  - Sander had no Mondays and Erdal only day shifts;
  - rotation broke exactly once a week (the minimum with Erdal pinned to day);
  - the rest rule held across week boundaries.
- **Leads and operators (one week, same scope as week 48), against the rule-based path before it was removed:**

| | Rule-based | Roster planner |
|---|---|---|
| Operator station shifts placed | 59 | 62 (the operators' whole capacity) |
| Mandatory station gaps | 20 | 14 (the minimum: 76 station shifts a week against 62 operator shifts) |
| Operators below contract hours | 1 (16 of 40) | 0 |
| Mixed weeks | 3 | 0 |

**Operating note:** the planner service loads its code at startup - after changing anything under `planner/roster`, run `docker compose restart planner` before checking through Laravel. The CLI and pytest start fresh processes and don't show a stale server.

### 28.10 Settings and Cost Mode

**Business settings** (company settings, super_admin only):
- **Where:** the Roster Planner panel on Company Settings, saved via `PUT /company-settings/planner`.
- **Fields:**
  - `planner_weekend_policy`: `fair` or `single_staffed`, §28.4.
  - `planner_night_weight`, `planner_sunday_weight`, `planner_saturday_weight`: 0-10 each, defaults 1, 3 and 3. One unit is one shift of difference between the person with the most and the one with the least; 0 ignores that count.
  - `planner_rotation_break_weight`: 0-10, default 3.
  - `planner_rotation_enabled`: whether the weekly day -> afternoon -> night cycle applies.
  - `planner_max_leads_per_shift`: default 2.
  - `planner_horizon_weeks`: 1-12, default 8 - the weeks each generate solves. More weeks mean more lookahead but a slower generate.
- `RosterPlanner::buildProblem()` reads them, so they apply from the next generate.

**Technical settings** stay in `config/planner.php`: the URL, timeout, stage limits, history weeks, rotation order and weekend weekdays.

**Cost mode:** the generate form's Fair / Cost-based choice reaches the solver as `rules.mode`.
- **Fair:** rotation, preferred stations, spare leads, then fairness and the weekend policy.
- **Cost-based:** rotation, preferred stations, spare leads, then **labour cost**, then fairness and the weekend policy as tie-breaks. Rotation stays above cost because it's an explicit user rule.
- **How cost is measured:** each person's `effectiveHourlyRate()` times each shift's paid hours. Paid hours come from `PayRateSurchargeRuleService::computeShiftCost()` with rate 1, the same calculation cost ranking and reports use, and are only sent in cost mode when a surcharge rule is active.
- **When it matters:** contract hours already fix how much everyone works, so cost only changes who takes surcharged shifts and how much anyone without a minimum (e.g. agency staff) is used. With today's data (no surcharge rules, everyone `vast`) both modes give the same coverage and hours.
- **Verified:** a one-week cost-mode plan with week 45's scope solved in 4.7 seconds.

### 28.11 Generate on the Queue

A generate takes about 130 seconds, longer than Cloudflare keeps a proxied request open (100 seconds, then a 524). So it never runs in the web request:

1. `POST /schedules/suggest` validates the form, records a run in `ScheduleSuggestionRuns` (the cache, one hour) as `queued`, dispatches `App\Jobs\GenerateScheduleSuggestion` and answers 202 with the run.
2. The job marks the run `running`, calls `generate()`, then marks it `completed` with the schedule id, or `failed` with the reason when the planner can't answer (`RosterPlannerUnavailableException`) or the draft may not be regenerated (`ScheduleNotRegenerableException`). Anything else fails the job, and `failed()` marks the run with a generic message.
   - `$tries = 1`: a failed run is reported, never silently retried.
   - `$timeout = 300`: the planner's 260 seconds plus building the problem and placing the answer. The Redis queue's `retry_after` (`REDIS_QUEUE_RETRY_AFTER`) must stay above it.
3. `GET /schedules/suggest/{run}` returns the run; once completed it carries the schedule, rendered like `GET /schedules/{id}`.
4. The schedule page polls every 3 seconds while the run is queued or running, then shows the schedule or the reason.

**Operating note:** the queue worker loads code at startup like the planner - after changing generate, run `docker compose restart queue`.

---

## 29. Production Deployment

Production (`https://personnelplanner.sezginyurdakul.com`) runs on the development machine as its own Docker Compose project, `personnelplanner_prod` (`docker-compose.prod.yml`, containers `personnelplanner_*`): PostgreSQL, Redis, backend, queue worker, planner, and nginx serving the built frontend. Nothing is published on a host port. The Cloudflare Tunnel shared with other projects (`cf-tunnel`) joins the stack's network and forwards to nginx; its configuration lives outside this repository and is edited by the user.

- **Settings:** `backend/.env.production`, copied from `backend/.env.production.example`. It is gitignored, with file mode 600. Mail goes out through Resend (`MAIL_PASSWORD` is its API key), and `MAIL_BLOCKED_DOMAINS` keeps demo addresses from being mailed (§20.2).
- **Deploy:** `./scripts/deploy-prod.sh`.
  - It refuses to start when SMTP is on with an empty mail key.
  - It builds every image from the working tree, committed or not, pulling the newest base images first (`build --pull`, so PHP and the other bases get their security fixes), starts the stack and waits for a healthy backend.
  - It runs the migrations and connects `cf-tunnel` to `personnelplanner_prod_network`.
- **Planner:** the planner image contains its code, so the same script deploys planner changes. Backend and planner always go out together: the backend sends the planner's stage limits, and a planner without a stage it is sent rejects the problem.
- **After a deploy:** browsers keep showing the old app until every tab and the installed app are closed, or after a hard reload (§21.2).
