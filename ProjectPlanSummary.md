# PersonnelPlanner — Project Plan Summary

A short overview of [ProjectPlan.md](ProjectPlan.md), which stays the source of truth; the § numbers point into it. Matches the code as of 2026-11-24.

![Project structure](ProjectStructure.svg)

## What it is

A weekly shift-scheduling system for an industrial bakery: 3 lines, 3 shifts a day, permanent (`vast`) and agency (`uitzendkracht`) staff. It replaces the paper/Excel plan: the planner generates a draft, edits and approves it, and every employee sees their week on their phone (§2).

## Users and roles (§15.2)

- **super_admin** – everything an admin does, plus approving, rejecting and unlocking schedules, and the fairness and planner settings
- **admin** – staff, lines, roles, leave, generating and editing plans, submitting them for review
- **user** – an employee on the PWA: their own week (or their line's / the company's, by visibility scope), annual leave requests, sick or late notices

## Modules (§6)

| Domain | Module | In short |
|---|---|---|
| Staff & agencies | `Staff` | employees, employment terms, agencies, unavailability, role exclusions |
| Lines, shifts, roles | `Lines` | lines, shift pattern groups, stations and tasks, qualifications, surcharge rules |
| Leave | `Leave` | Vakantie / Ziek / Short Excuse with approval; employees ask for annual leave 14+ days ahead |
| Shift notices | `ShiftNotices` | an employee reports sick or late for one shift (§13b) |
| Time & attendance | `TimeAttendance` | clock-in/out import (CSV/Excel), used for actual cost |
| Weekly scheduling | `Scheduling` + `planner/` | generate, rule engine, manual edits, review, corrections, printable plan |
| Reporting | `Reporting` | headcount and cost per period, PDF/Excel |
| Notifications | `Notifications` | email (Resend) and Web Push on approval and corrections |
| Settings, dashboard, login | `CompanySettings`, `Dashboard`, `Auth` | week start, notice periods, planner settings; planning calendar; invitations |

## How a week is planned

1. **Generate** (§27.1, §28) – the admin picks lines, shifts and stations; the job runs on the queue (about 2 minutes) and asks the roster planner for 8 weeks at once. Manual assignments survive a regeneration.
2. **Roster planner priorities** (§28.2) – each tier is solved and pinned before the next:
   1. hard limits: availability, leave, qualifications, max hours, 11 hours rest
   2. minimum staffing on every shift
   3. one shift type per person per week
   4. contract hours filled, no shift over its maximum
   5. rotation day → afternoon → night
   6. preferred stations, spare leads on shifts with an open station, then fairness (nights, Sundays, Saturdays) – or cost in cost mode
3. **Edit** (§12.2a, §12.3) – drag and drop or the assignment form; the candidate list shows each person's hours this week against their contract and their fairness points; rule violations warn but never block.
4. **Review** (§12.3d) – draft → submit → proposed → approve (super_admin). Approval is refused while a mandatory station is open (§12.3b) or an assignment clashes with leave or a sick notice (§12.3c).
5. **Publish and correct** (§12.4, §12.7) – approval emails and pushes the employees; a correction is unlock → edit → approve, which bumps the version and asks everyone to acknowledge it.
6. **Print** (§12.8) – PDF or Excel, one row per person, grouped as management, shift leads, then lines.

## Rule engine (§9.3, §16)

On: max weekly hours, 11 hours rest between shifts. Prepared but off: consecutive nights, weekly rest day. On manual edits a violation is a warning; generation keeps these rules inside the planner.

## Data (§17)

25 tables plus framework tables. The core: `employees`, `employment_terms`, `lines`, `shift_pattern_groups`, `shift_patterns`, `scheduling_roles`, `employee_scheduling_roles`, `schedules`, `shift_assignments`, `leave_requests`, `shift_notices`, `time_clock_entries`, `employee_fairness_scores`, `company_settings`.

## Tech stack (§8, §9)

- **Backend:** Laravel 13, PHP 8.3, PostgreSQL 16, Redis (queue, cache), Sanctum, spatie/laravel-permission, dompdf, Laravel Excel
- **Planner:** Python 3.12, OR-Tools CP-SAT, a small HTTP service (`planner/`)
- **Frontend:** React 19, TypeScript, Vite, Tailwind 4, TanStack Query, PWA (`vite-plugin-pwa`), react-i18next (6 languages)
- **Ops:** Docker Compose for dev and prod; prod sits behind a Cloudflare Tunnel; `./scripts/deploy-prod.sh` builds with the newest base images, migrates and connects the tunnel (§29)

## Repository layout

```
backend/    Laravel API – app/Modules/<Module>/{Contracts,DTOs,Http,Models,Services}
frontend/   React PWA – src/{pages,features,components,lib,locales,types}
planner/    roster planner – roster/{problem,model,report,server}.py
docker/     Dockerfiles and nginx configs for dev and prod
scripts/    deploy-prod.sh
```

## Open issues and decisions

- Employees' week also shows plans that aren't approved yet (§15.6)
- The cost report double-counts overlapping assignments (§14.4)
- No screen yet for line closures (§27.5) or an employee's visibility scope (§15.2)
- Still to decide: notifications for line/company scope, bulk qualifications, a PWA update prompt (§26)

## Where to read more

| Topic | Sections |
|---|---|
| Product, users, scope | §2–§5 |
| Architecture and pages | §6–§10A |
| Module specifications | §11–§15 |
| Rules, data, API | §16–§19 |
| Notifications, PWA, languages | §20–§21a |
| Scheduling engine and roster planner | §27, §28 |
| Production | §29 |
