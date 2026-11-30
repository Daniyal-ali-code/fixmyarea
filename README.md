# FixMyArea

FixMyArea is a community issue reporting and tracking platform. Residents can report local problems such as potholes, damaged streetlights, garbage, and water leaks, attach photos, choose a location, and follow report progress. Administrators can review reports and record resolution details.

Built as a Final Year Project at Salim Habib University.

## Features

### Public experience
- Browse reports on an interactive map.
- Filter reports by status and category.
- View report details, photos, location, severity, and status history.
- View public user profiles and report activity.

### Registered users
- Register and log in using the application's custom authentication flow.
- Submit reports with descriptions, photos, severity, and a selected location.
- Support or remove support from existing reports.
- Track submitted reports from the dashboard.
- Receive notifications for relevant report activity.
- Request a password reset using an email OTP (SMTP configuration required).

### Administration
- Review, search, filter, and sort reports.
- Update report status.
- Resolve reports with a resolution note and proof photo.
- View report analytics and manage submitted reports.

### Prioritization and duplicate checks
- Check for potentially similar reports using location and text similarity.
- Calculate report priority using severity, support activity, and age.
- Apply Urdu-aware text similarity handling.

## Technology

| Area | Technology |
|---|---|
| Application | Next.js App Router, React |
| Language | JavaScript |
| Styling | Tailwind CSS v4 |
| Maps | Leaflet, React Leaflet, OpenStreetMap tiles |
| Database | PostgreSQL |
| Database access | node-postgres (pg) |
| Authentication | bcrypt password hashing and JWT in an httpOnly cookie |
| Email | Nodemailer over SMTP |
| Package manager | pnpm |

The project uses its own authentication flow; it does not use Supabase Auth. Supabase configuration is present for storage integration, while the current upload implementation also uses the local public/uploads directory. Check the current code and environment before assuming remote storage is configured.

## Requirements

- Node.js 20 or newer.
- pnpm.
- PostgreSQL.
- Git.
- SMTP credentials if you want to test password-reset emails.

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

### 3. Create a PostgreSQL database

Create a database and a user with permission to access it. For example, from a PostgreSQL administrator session:

```sql
CREATE USER fixmyarea_user WITH PASSWORD 'replace-with-a-local-password';
CREATE DATABASE fixmyarea_db OWNER fixmyarea_user;
```

### 4. Create the database tables

From the client directory, apply the checked-in schema:

```bash
psql -U fixmyarea_user -d fixmyarea_db -h localhost -f db/schema.sql
```

### 5. Configure environment variables

Copy the example file:

Linux/macOS:
```bash
cp .env.example .env.local
```

Windows PowerShell:
```powershell
Copy-Item .env.example .env.local
```

Set the values in .env.local, especially DATABASE_URL, JWT_SECRET, and the SMTP settings. The example file documents the Supabase transaction-pooler connection format; use a connection string matching your database setup. Supabase URL and keys are only needed for the configured Supabase storage integration.

Generate a random JWT secret with:

```bash
openssl rand -hex 32
```

Never commit .env.local, database passwords, SMTP credentials, JWT secrets, or Supabase service-role keys.

### 6. Start the development server

```bash
pnpm dev
```

Open the local URL printed by Next.js (normally http://localhost:3000).

### 7. Check a production build

```bash
pnpm build
pnpm start
```

The package also defines pnpm lint for ESLint.

## Project structure

```text
fixmyarea/
├── client/
│   ├── src/
│   │   ├── app/          # Pages, layouts, and API routes
│   │   ├── components/   # Reusable interface components
│   │   └── lib/          # Database, auth, and application services
│   ├── db/
│   │   └── schema.sql    # PostgreSQL schema
│   ├── public/           # Static assets and local uploads
│   ├── .env.example      # Environment variable template
│   └── package.json
└── README.md
```

## Security notes

- Passwords are stored as bcrypt hashes, not as plaintext.
- JWT authentication uses an httpOnly cookie.
- Keep private environment variables on the server.
- Do not expose the Supabase service-role key to browser code.
- Use test accounts and non-sensitive sample data when demonstrating the project.

## Project status and limitations

This is an actively developed academic project. A PostgreSQL database and valid environment configuration are required. Password-reset email delivery depends on working SMTP credentials. The current upload path may use local storage; local uploads are not a substitute for durable production object storage. Supabase storage should be considered configured only after its credentials and upload flow have been tested. No public production deployment is documented here.

## Contributing and feedback

For reproducible issues, include the operating system, Node.js and pnpm versions, the command that failed, and relevant error output. Remove secrets and personal data before sharing logs.

## Project

Developed as a university project at Salim Habib University.
