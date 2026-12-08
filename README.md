# FixMyArea

FixMyArea is a community issue reporting and tracking platform. Residents can report local problems such as potholes, damaged streetlights, garbage, water leaks, and other public infrastructure issues. They can attach photos, select a location, follow report progress, and support reports submitted by others. Administrators can review reports, update their status, and record resolution details.

## Live project

- **Live application:** https://fixmyarea-pk.vercel.app/
- **GitHub repository:** https://github.com/Daniyal-ali-code/fixmyarea

The application is deployed on Vercel. The live site is available for demonstration and testing.

## Features

### Public experience
- Browse community reports on an interactive map.
- Filter reports by status and category.
- View report details, photos, location, severity, and status history.
- View public user profiles and report activity.

### Registered users
- Register and log in using the application's custom authentication system.
- Submit reports with descriptions, photos, severity, and a selected location.
- Edit report details and manage submitted reports.
- Support or remove support from existing reports.
- Track submitted reports from the dashboard.
- Receive notifications for relevant report activity.
- Request a password reset using an email OTP (requires SMTP configuration).

### Administration
- Review, search, filter, and sort reports.
- Update report status.
- Resolve reports with a resolution note and proof photo.
- View report analytics and manage submitted reports.

### Prioritization and duplicate checks
- Identify potentially similar reports using location and text similarity.
- Calculate report priority using severity, support activity, and report age.
- Apply Urdu-aware text similarity handling.

## Technology stack

| Area | Technology |
|---|---|
| Application | Next.js App Router, React |
| Language | JavaScript |
| Styling | Tailwind CSS v4 |
| Maps | Leaflet, React Leaflet, OpenStreetMap tiles |
| Database | Supabase PostgreSQL |
| Database access | node-postgres (pg) |
| Authentication | Custom JWT authentication, bcrypt password hashing, httpOnly cookies |
| Image storage | Supabase Storage |
| Email | Nodemailer over SMTP |
| Package manager | pnpm |
| Deployment | Vercel |

The project uses its own authentication flow; it does not use Supabase Auth. Image uploads are handled server-side through Supabase Storage using the service-role key. The service-role key must remain private and must never be exposed to browser code.

## Requirements

- Node.js 20 or newer.
- pnpm.
- A PostgreSQL database (the deployed project uses Supabase PostgreSQL).
- Git.
- SMTP credentials if you want to test password-reset emails locally.

## Run locally

### 1. Clone the repository

```bash
git clone https://github.com/Daniyal-ali-code/fixmyarea.git
cd fixmyarea/client
```

### 2. Install dependencies

```bash
pnpm install
```

### 3. Configure environment variables

Create a `.env.local` file using the example:

Linux/macOS:
```bash
cp .env.example .env.local
```

Windows PowerShell:
```powershell
Copy-Item .env.example .env.local
```

Configure the following values in `.env.local`:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Secret used to sign the application's authentication tokens |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public anon key, where required by the project |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key used for Supabase Storage uploads |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | SMTP settings for password-reset emails |
| `SMTP_FROM` | Optional sender address for password-reset emails |

The exact variable names and example formats are documented in `.env.example`. Never commit `.env.local`, database passwords, SMTP credentials, JWT secrets, or the Supabase service-role key.

Generate a random JWT secret with:

```bash
openssl rand -hex 32
```

### 4. Set up the database

Create or select a PostgreSQL database, then apply the checked-in schema from the client directory:

```bash
psql -U <database-user> -d <database-name> -h <database-host> -f db/schema.sql
```

Use the connection details for your own database. The deployed application uses its configured Supabase PostgreSQL database.

### 5. Start the development server

```bash
pnpm dev
```

Open the local URL printed by Next.js (normally http://localhost:3000).

### 6. Check a production build

```bash
pnpm build
pnpm start
```

The package also defines `pnpm lint` for ESLint.

## Project structure

```text
fixmyarea/
├── client/
│   ├── src/
│   │   ├── app/          # Pages, layouts, and API routes
│   │   ├── components/   # Reusable interface components
│   │   └── lib/          # Database, auth, storage, and application services
│   ├── db/
│   │   └── schema.sql    # PostgreSQL schema
│   ├── public/           # Static assets
│   ├── .env.example      # Environment variable template
│   └── package.json
└── README.md
```

## Security notes

- Passwords are stored as bcrypt hashes, not as plaintext.
- JWT authentication uses an httpOnly cookie.
- Private environment variables are configured on the server.
- The Supabase service-role key is used only in server-side code and must never be exposed to the browser.
- Use test accounts and non-sensitive sample data when demonstrating the project.

## Project status

FixMyArea is deployed and available at https://fixmyarea-pk.vercel.app/. The application requires a working PostgreSQL database and correctly configured environment variables. Password-reset email delivery depends on valid SMTP credentials.

## Academic project

Developed as a Full Stack Development semester project at Salim Habib University.

## Feedback

For reproducible issues, include the operating system, Node.js and pnpm versions, the command that failed, and relevant error output. Remove secrets and personal data before sharing logs.
