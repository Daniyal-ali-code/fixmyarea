# FixMyArea

> **Live application: https://fixmyarea-pk.vercel.app/**  
> Open the deployed application to explore the platform and test its available features.

FixMyArea is a full-stack community issue reporting and tracking platform. It helps residents document local problems, share their location and photos, follow progress, and support issues reported by others. Administrators can review submissions, manage report statuses, and record completed work.

---

## Table of contents

- [Overview](#overview)
- [Features](#features)
- [Report lifecycle](#report-lifecycle)
- [Technology stack](#technology-stack)
- [Application architecture](#application-architecture)
- [Repository structure](#repository-structure)
- [Database design](#database-design)
- [API overview](#api-overview)
- [Getting started](#getting-started)
- [Environment configuration](#environment-configuration)
- [Database setup](#database-setup)
- [Running the application](#running-the-application)
- [Deployment](#deployment)
- [Security](#security)
- [Known configuration requirements](#known-configuration-requirements)

## Overview

Residents can use FixMyArea to report issues affecting their neighbourhood and public spaces. A report includes a title, description, category, severity, geographic location, and supporting photos. Reports are available through the application's browsing experience and map, allowing the community to follow issues and add support.

The platform includes separate user and administrator experiences. Regular users manage their own reports and account activity. Administrators have tools for reviewing reports, changing statuses, recording resolutions, and viewing platform analytics.

## Features

### Public browsing and discovery

- Browse community reports from the home page and reports section.
- Explore reports on an interactive map.
- Filter reports by category and status.
- Open a report to see its description, location, photos, severity, reporter, support activity, comments, and status history.
- View public user profiles and their reported issues.
- Share report links with others.

### Accounts and authentication

- Register with a name, email address, and password.
- Log in and log out using the application's own authentication system.
- Passwords are hashed with bcrypt.
- Authentication uses signed JWTs stored in httpOnly cookies.
- View and manage account profile information.
- Request a password reset through an email one-time password (OTP) flow.

FixMyArea uses custom authentication. Supabase Auth is not used.

### Issue reporting

- Submit a report with a title and detailed description.
- Select a report category.
- Set severity on a five-level scale.
- Select a geographic point and provide an address.
- Attach report photos.
- Review and edit the details of reports you submitted.
- Delete your own reports.

The seeded categories are **Road**, **Garbage**, **Water**, **Streetlight**, and **Other**.

### Community participation

- Support a report to indicate that the issue affects you too.
- Remove your support when needed.
- Discuss reports through comments.
- See report activity and status history.
- Receive in-app notifications for relevant activity, including report status changes, comments, support activity, and new reports for administrators.

### Report prioritization and duplicate detection

- Every report keeps its original user-selected severity from 1 to 5.
- The displayed priority tier is derived from severity: 1–2 = Low, 3 = Medium, and 4–5 = High.
- Community support and report age order reports within each tier; they do not override the severity tier.
- The legacy numeric `priority_score` remains stored for compatibility, but users and administrators see the simpler priority labels.
- Potential duplicates are identified by comparing reports in the same category, geographic proximity, and text similarity.
- The duplicate check considers unresolved reports within approximately 200 metres and returns the strongest matches for review.

Duplicate detection is a decision-support feature; it identifies potentially similar reports rather than automatically proving that two reports describe the same issue.

### Administration

- Access a protected administrator dashboard.
- Review and paginate through submitted reports in batches of 50; the admin queue opens with the highest severity-based priority tier first.
- Sort the currently loaded page by report details, severity-based priority, support, and date.
- Change report status.
- Resolve reports with a required proof photo and an optional resolution note.
- Review an administrative activity log showing who changed report statuses or user account controls, and who deleted reports.
- View report status timelines with timestamps and the responsible administrator.
- Use report thumbnails in the administrator report list to scan submissions more quickly.
- View report locations in the administrator map.
- Review report analytics, including report and resolution trends.
- View category and severity breakdowns.
- Manage report content and moderate activity where permitted.

## Report lifecycle

Reports use the following statuses:

| Status | Meaning |
|---|---|
| Reported | The issue has been submitted. |
| Under Review | The report is being reviewed. |
| In Progress | Work to address the issue is underway. |
| Resolved | The issue has been marked as resolved. |

Status changes are recorded in the report's status history and shown in a timeline with dates, times, and the responsible administrator. A proof image is required when resolving a report; the resolution note is optional.

## Technology stack

| Area | Technology |
|---|---|
| Framework | Next.js 16 App Router |
| UI library | React 19 |
| Language | JavaScript |
| Styling | Tailwind CSS 4 |
| Maps | Leaflet, React Leaflet, OpenStreetMap tiles |
| Database | Supabase PostgreSQL |
| Database driver | node-postgres (`pg`) |
| Authentication | JSON Web Tokens (`jsonwebtoken`), bcrypt, httpOnly cookies |
| Image storage | Supabase Storage |
| Email | Nodemailer over SMTP |
| Animation | GSAP |
| Deployment | Vercel |
| Package manager | pnpm |

## Application architecture

FixMyArea is implemented as a Next.js application. The pages, server-side application logic, and REST API route handlers are maintained in the same project under `client/`; there is no separate Express backend.

- **Frontend:** Next.js App Router pages and reusable React components.
- **API layer:** Next.js Route Handlers under `src/app/api/`.
- **Authentication:** Server-side validation of the application's JWT cookie.
- **Data layer:** PostgreSQL queries through the `pg` package.
- **Photo storage:** Server-side uploads to the Supabase Storage `report-images` bucket.
- **Email:** SMTP delivery for password-reset messages.
- **Hosting:** Vercel deployment.

The application connects directly to PostgreSQL using `DATABASE_URL`. It does not use Supabase PostgREST as its application data API.

## Repository structure

The repository is organised around the Next.js application in `client/`.

```text
fixmyarea/
├── client/
│   ├── db/
│   │   ├── schema.sql
│   │   ├── migration-2026-12-04.sql
│   │   ├── migrations/          # Incremental schema updates
│   │   ├── seed-admin.mjs
│   │   └── seed-demo.mjs
│   ├── public/
│   │   └── ...                 # Public static assets
│   ├── src/
│   │   ├── app/
│   │   │   ├── api/
│   │   │   │   ├── admin/      # Admin reports and analytics
│   │   │   │   ├── auth/       # Registration, login, password reset
│   │   │   │   ├── reports/    # Reports, images, comments, support
│   │   │   │   ├── categories/
│   │   │   │   ├── notifications/
│   │   │   │   ├── profile/
│   │   │   │   ├── stats/
│   │   │   │   └── users/
│   │   │   ├── admin/          # Admin dashboard
│   │   │   ├── dashboard/      # User dashboard
│   │   │   ├── notifications/
│   │   │   ├── profile/
│   │   │   ├── reports/        # Report listing, details, create, edit
│   │   │   ├── users/          # Public user profiles
│   │   │   ├── login/
│   │   │   ├── register/
│   │   │   ├── forgot-password/
│   │   │   └── reset-password/
│   │   ├── components/         # Shared UI, forms, maps, cards, dialogs
│   │   └── lib/                # Auth, DB, storage, mail, priority logic
│   ├── .env.example
│   └── package.json
└── README.md
```

### Important application modules

| Path | Responsibility |
|---|---|
| `src/lib/db.js` | PostgreSQL connection and query helper |
| `src/lib/auth.js` | Authentication and current-user helpers |
| `src/lib/storage.js` | Supabase Storage upload and cleanup |
| `src/lib/upload.js` | Image type and file-content validation |
| `src/lib/priority.service.js` | Legacy numeric priority-score calculation |
| `src/lib/priority-label.js` | Severity-based priority labels and ordering |
| `src/components/StatusTimeline.js` | Report status history timeline |
| `src/components/AdminActivityLog.js` | Administrator audit log UI |
| `src/lib/duplicate.service.js` | Nearby and text-similar report detection |
| `src/lib/notify.js` | In-app notification logic |
| `src/lib/mail.js` | SMTP email delivery |
| `src/lib/otp.js` | Password-reset OTP handling |
| `db/schema.sql` | Main PostgreSQL schema and seed categories |

## Database design

The main schema is maintained in `client/db/schema.sql`. It creates or adds the tables and indexes required by the application and seeds the five default report categories.

| Table | Purpose |
|---|---|
| `users` | User accounts, password hashes, and roles |
| `categories` | Available report categories |
| `reports` | Report descriptions, locations, severity, status, and resolution details |
| `report_images` | Photos associated with reports |
| `supports` | User support records for reports |
| `status_history` | Audit trail of report status changes |
| `comments` | Comments posted on reports |
| `notifications` | In-app notifications |
| `admin_activity_logs` | Audit records for sensitive administrator actions |
| `password_reset_otps` | Hashed, expiring password-reset codes |

The schema enables Row Level Security on application tables. The application accesses PostgreSQL directly through its configured database connection rather than relying on public client-side database access.

The main schema is designed to be safe to re-run for adding missing schema elements. The older `migration-2026-12-04.sql` file is retained for migration history. Incremental updates are stored in `client/db/migrations/`, including the administrator activity-log and user account-control migrations.

For a fresh database, run `client/db/schema.sql`. For an existing deployment, apply any outstanding SQL files in `client/db/migrations/` in the Supabase SQL Editor before deploying code that depends on them. In particular, the Activity Log requires `2026-12-15-admin-activity-log.sql`; user activation/deactivation requires `2026-12-15-user-account-controls.sql`. These migrations are idempotent and do not delete existing reports or user records.

## API overview

The API is implemented with Next.js Route Handlers. The following is a high-level map of the main route groups.

| Route | Methods | Purpose |
|---|---|---|
| `/api/auth/register` | POST | Create an account |
| `/api/auth/login` | POST | Authenticate a user |
| `/api/auth/logout` | POST | End the current session |
| `/api/auth/me` | GET | Return the current authenticated user |
| `/api/auth/forgot-password` | POST | Request a password-reset OTP |
| `/api/auth/verify-reset-otp` | POST | Verify a password-reset OTP |
| `/api/auth/reset-password` | POST | Set a new password |
| `/api/reports` | GET, POST | List and create reports |
| `/api/reports/[id]` | GET, PATCH, DELETE | Read, edit, or delete a report |
| `/api/reports/[id]/images` | POST | Upload report photos |
| `/api/reports/[id]/comments` | GET, POST | Read and add report comments |
| `/api/reports/[id]/comments/[cid]` | Route-specific | Manage an individual comment |
| `/api/reports/[id]/support` | GET, POST | Read or toggle report support |
| `/api/admin/reports` | GET | Retrieve reports for administration |
| `/api/admin/reports/[id]` | Route-specific | Admin report management |
| `/api/admin/reports/[id]/status` | PATCH | Change report status |
| `/api/admin/analytics` | GET | Retrieve dashboard analytics |
| `/api/admin/activity` | GET | Retrieve the administrator audit log |
| `/api/admin/map-reports` | GET | Retrieve report locations for the admin map |
| `/api/categories` | GET | List report categories |
| `/api/notifications` | GET, PATCH | Read and update notifications |
| `/api/profile` | Route-specific | Read or update the current profile |
| `/api/users/[id]` | Route-specific | Retrieve public user information |
| `/api/stats` | GET | Retrieve public platform statistics |
| `/api/health` | GET | Check application/database health |

Protected endpoints require the appropriate authenticated user or administrator role. The implementation in `src/app/api/` is the source of truth for request validation and supported methods.

## Getting started

### Prerequisites

- Node.js 20.9 or newer (required by Next.js 16).
- pnpm.
- PostgreSQL (the deployed application uses Supabase PostgreSQL).
- Git.
- SMTP credentials if you need to test password-reset email delivery locally.

### 1. Clone the repository

```bash
git clone https://github.com/Daniyal-ali-code/fixmyarea.git
cd fixmyarea/client
```

### 2. Install dependencies

```bash
pnpm install
```

### 3. Create the local environment file

Linux/macOS:

```bash
cp .env.example .env.local
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
```

### 4. Configure PostgreSQL and apply the schema

Create a PostgreSQL database and configure its connection string in `.env.local`. Apply the main schema from the `client/` directory:

```bash
psql -U <database-user> -d <database-name> -h <database-host> -f db/schema.sql
```

Use the database connection details for your own environment. The deployed application uses its configured Supabase PostgreSQL database.

### 5. Configure image storage

Create a Supabase Storage bucket named `report-images` and configure the Supabase environment variables listed below. The application performs uploads server-side using the service-role key. The bucket is used to store report and resolution photos.

### 6. Create an administrator account (optional)

The repository includes `db/seed-admin.mjs` for administrator setup. Review the script and provide its required environment configuration before running it. Do not use a public registration form to grant administrator privileges.

The demo seed script is destructive: it deletes existing reports before inserting sample data. It refuses to run unless `ALLOW_DEMO_SEED=true` and `DATABASE_URL` points to a local database whose name includes `demo`, `test`, or `local`. Never point it at production.\n\n### 7. Start the development server

```bash
pnpm dev
```

Open the local address printed by Next.js, usually [http://localhost:3000](http://localhost:3000).

### 8. Build for production locally

```bash
pnpm build
pnpm start
```

Run ESLint separately with:

```bash
pnpm lint
```

Next.js 16 does not run ESLint automatically during `next build`, so run this command as a separate verification step.

## Environment configuration

The variable names below are defined in `client/.env.example`. Add real values to `.env.local` for local development and to the hosting provider's environment settings for deployment.

| Variable | Required for | Description |
|---|---|---|
| `DATABASE_URL` | Core application | PostgreSQL connection string |
| `JWT_SECRET` | Authentication | Long, random secret used to sign the application's JWTs |
| `NEXT_PUBLIC_SUPABASE_URL` | Image storage | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Image uploads | Private server-side key used by the Storage integration |
| `SMTP_HOST` | Password reset | SMTP server hostname |
| `SMTP_PORT` | Password reset | SMTP server port |
| `SMTP_USER` | Password reset | SMTP username |
| `SMTP_PASS` | Password reset | SMTP password or provider credential |
| `SMTP_FROM` | Password reset | Optional sender address |

Generate a strong JWT secret, for example:

```bash
openssl rand -hex 32
```

**Never commit `.env.local` or real credentials.** In particular, never expose `SUPABASE_SERVICE_ROLE_KEY` or `JWT_SECRET` in client-side code, screenshots, logs, or public repository files. The `NEXT_PUBLIC_` prefix is intended only for values safe to expose to the browser.

## Deployment

The live application is hosted on Vercel:

**https://fixmyarea-pk.vercel.app/**

The Vercel project is connected to the GitHub repository. Updates pushed to the production branch are expected to trigger a Vercel deployment according to the project's deployment configuration.

For a separate deployment, configure the project to build the Next.js application from the `client/` directory, add the required production environment variables, and ensure the production PostgreSQL database and Supabase Storage bucket are available. A production deployment needs valid database, authentication, and storage configuration. Configure SMTP variables if password-reset emails are required.

Do not copy production secrets into the repository. Use Vercel's Environment Variables settings and redeploy after changing values that need to be loaded by a deployment.

## Security

- Passwords are hashed with bcrypt.
- Authentication tokens are stored in httpOnly cookies rather than browser local storage.
- Server-side routes validate authentication and role permissions.
- Image uploads are restricted to supported image formats and validated against file content.
- Report photo uploads enforce per-file, per-request, and per-report limits.
- Supabase service-role credentials are used only in server-side code.
- Database access uses the server-side PostgreSQL connection.
- Password-reset OTPs are stored as keyed HMAC hashes with expiry and attempt tracking.
- The current rate limiter is in-memory and operates per serverless instance; it is best-effort protection, not a distributed rate limit across all Vercel instances.
- Password-reset completion does not currently revoke other JWT sessions already issued to that account; those tokens remain valid until their normal expiry or account deactivation.
- Supabase PostgreSQL connections are encrypted, but the current Node PostgreSQL configuration disables TLS certificate verification. Enable CA/hostname verification when the deployment's connection configuration supports it.

Use non-sensitive test accounts and sample data when demonstrating the project. Never share production credentials or real users' private information.

## Known configuration requirements

- A reachable PostgreSQL database with the latest required schema and migrations is required for reports, accounts, notifications, the administrator activity log, and dashboards.
- Supabase Storage must be configured with the `report-images` bucket and valid server-side credentials for photo uploads.
- Password-reset email delivery requires working SMTP credentials.
- OpenStreetMap map tiles require network access in the browser.
- The public demo may not expose administrator-only functionality to unauthenticated visitors; administrator features require an appropriately provisioned admin account.

---

**FixMyArea** — Report it. Track it. Fix it, together.

**Built and maintained by Daniyal Ali & Muhammad Aaraaf.**
