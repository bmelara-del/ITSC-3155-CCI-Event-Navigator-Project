# CCI Career Navigator — Database Setup for Teammates

This guide explains how to run the project with **your own local PostgreSQL database**. You do **not** need anyone else's database password.

## How it works

<<<<<<< HEAD
- **GitHub** stores our React/Express code, Prisma schema, migrations, and seed script.
- **Your computer** runs its own PostgreSQL database and keeps its own private `.env` file.
- **Our shared cloud development database** is used for approved integration tests, not everyday experiments.

**Important:** Cloning GitHub does not copy someone else's database records. Migrations create or update the tables; the seed script adds illustrative sample data.
=======
- **GitHub** stores our React/Express code, Prisma schema, migrations, and curated employer dataset.
- **Your computer** runs its own PostgreSQL database and keeps its own private `.env` file.
- **Our shared cloud development database** is used for approved integration tests, not everyday experiments.

**Important:** Cloning GitHub does not copy someone else's database records. Migrations create/update the tables; the seed script imports the curated employer catalog.
>>>>>>> c97512a75b1bf1ae91171a132b82c3dd9dec9e21

## 1. Install these tools (one time)

- Git and VS Code
- **Node.js 24 or newer** (required by our current backend `package.json`)
- PostgreSQL, including its command-line tools (or pgAdmin)

Check Node and npm in the VS Code terminal:

```powershell
node -v
npm -v
```

## 2. Get the latest project

If you have **not** cloned it yet:

```powershell
git clone YOUR_REPOSITORY_URL
cd ITSC-3155-CCI-Event-Navigator-Project
```

Replace `YOUR_REPOSITORY_URL` with our actual GitHub URL. If you already have the project, save your work and pull the latest changes from the team's agreed branch instead.

## 3. Install backend packages

From the project folder:

```powershell
cd backend
npm ci
```

**Do not** run `npm init` or `npx prisma init`. The backend and Prisma files are already in the repository.

## 4. Create your local PostgreSQL database

Start PostgreSQL. Open **pgAdmin** or **psql** and create a database named:

```text
cci_career_navigator_dev
```

If using `psql`, run:

```sql
CREATE DATABASE cci_career_navigator_dev;
```

Use your **own** PostgreSQL username and password. If the database already exists, skip creation.

## 5. Make your private `.env` file

While in `backend/`, run in PowerShell:

```powershell
Copy-Item .env.example .env
```

Open `backend/.env` and set `DATABASE_URL` to your local PostgreSQL connection. Example:

```dotenv
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/cci_career_navigator_dev"
```

Replace `YOUR_PASSWORD` and, if necessary, `postgres` with **your own** credentials. If your password contains special URL characters (such as `@` or `#`), URL-encode them in the connection string.

**Never commit or share your `.env` file.** The `.env.example` file is safe to commit because it contains placeholders only.

## 6. Set up the database tables and employer catalog

Run these commands from `backend/`:

```powershell
npm run db:generate
npm run db:migrate:deploy
npm run db:seed
```

- `db:generate` prepares Prisma Client.
<<<<<<< HEAD
- `db:migrate:deploy` applies the team's existing migrations to **your local database**.
- `db:seed` adds the sample records defined in `backend/prisma/seed.ts`.
=======
- `migrate deploy` applies the team's existing migrations to **your local database**.
- `db:seed` imports the five-company, six-role career-discovery dataset from the repository-root `companies.json`.
- Re-running the seed updates those stable-slug records and their role matching associations. It deactivates the original development placeholders without deleting companies, roles, shared catalogs, or student matching profiles.
- Dataset roles are preliminary/provisional research, not verified employer requirements or live job availability. `isActive` means catalog-active only.
>>>>>>> c97512a75b1bf1ae91171a132b82c3dd9dec9e21

If a command fails, **stop and share the error with the team**. Don't delete the database or reset migrations to make it work.

> Our Prisma configuration expects `DATABASE_URL`. If you see `Cannot resolve environment variable: DATABASE_URL`, check that `backend/.env` exists and that `prisma.config.ts` loads it. Do not run `prisma init` again.

## 7. Start the application

Open **two terminals** in VS Code.

**Terminal A — Backend:**

```powershell
cd backend
npm run
```

This lists the available scripts. Use the backend start/development command documented by the team once the Express server is implemented. **Do not assume the backend is ready just because Prisma is installed.**

**Terminal B — Frontend:** From the project root:

```powershell
cd frontend
npm ci
npm run dev
```

Open the local address Vite prints (often `http://localhost:5173`). The database-connected feature will work only when the backend and PostgreSQL are running and the frontend is configured to call the backend.

## 8. Test your setup

Once the backend's database feature is implemented:

1. Open the matching questionnaire.
2. Save a **test** matching profile.
3. Check that it was saved in PostgreSQL.
4. Restart the application.
5. Retrieve the profile and check that the answers are still there.

Tell the team which operation worked so we can fill in `docs/database-setup.md` with real results.

## 9. How the shared cloud database works

We will also use **one shared PostgreSQL development database** for team integration checks.

- Keep using your **local database** for normal coding and testing.
- Use the cloud database only when the team agrees to an integration test.
- Get authorized connection settings through a **private, approved channel**—never GitHub Issues, screenshots, or commits.
- Where possible, each person should have their own limited-access account.
- Never run reset or destructive commands against the shared database.

Example integration check: one teammate creates a test record, another retrieves it, a third updates it, and another confirms the update.

## 10. When database models change

If a teammate adds or changes a Prisma model, they should create and commit the new migration with the schema change. After pulling the approved changes, everyone runs from `backend/`:

```powershell
npm ci
npm run db:generate
npm run db:migrate:deploy
```

Don't manually edit the database tables to make them match someone else's computer.

## Updating an Existing Local Database

These steps update an existing local database without replacing its credentials or clearing its records. Run Git commands from the repository root and npm commands from `backend/`.

> **Do not reset your database to update it.** Do not run `prisma migrate reset`, `db push --force-reset`, or manually drop tables. If an update fails, stop and ask for help with the error message; do not remove matching profiles or other records to make a migration pass.

### 1. Get the latest changes

Save or stash any uncommitted work before switching branches.

To update your local `main` branch:

```powershell
git switch main
git pull --ff-only origin main
```

If you are working on a feature branch, fetch the latest `main` and merge it into your branch:

```powershell
git fetch origin
git switch your-feature-branch
git merge origin/main
```

Resolve any reported conflicts before continuing. Follow the team's agreed merge/rebase policy for shared feature branches; do not discard local work to resolve a conflict.

### 2. Install backend dependencies

```powershell
cd backend
npm ci
```

`npm ci` installs the versions recorded in `backend/package-lock.json`. The backend requires Node.js 24 or newer. Keep your existing `backend/.env` and `DATABASE_URL`; confirm it still points to **your local database**. Do not copy over an existing `.env` or use another teammate's credentials.

### 3. Validate, apply migrations, and generate Prisma Client

Run these commands from `backend/`:

```powershell
npm run db:validate
npm run db:migrate:deploy
npm run db:generate
```

- `db:validate` checks that `prisma/schema.prisma` is valid.
- `db:migrate:deploy` applies pending, committed SQL migrations in `backend/prisma/migrations/` to the database selected by `DATABASE_URL`. The current migrations are `20261114000000_init`, `20261114010000_saved_matching_profiles`, `20261128214900_employer_career_metadata`, and `20261202194500_student_profiles`.
- `db:generate` regenerates the Prisma Client in `backend/src/generated/prisma/` from the current schema.

**Creating a migration is different from applying one.** A developer changing `backend/prisma/schema.prisma` creates a new migration with `npm run db:migrate:dev` on their development database, reviews the generated SQL, and commits the schema and migration together. Teammates applying that already committed migration run `npm run db:migrate:deploy`; it applies pending migration files and does not create a new migration. Do not use `db:migrate:dev` just to update an existing local database.

### 4. Rerun the seed

After migrations and Prisma Client generation succeed, run:

```powershell
npm run db:seed
```

The current `backend/prisma/seed.ts` contains illustrative sample companies and roles and uses upserts for its stable slugs and matching relationships. Rerunning it should not duplicate those seeded records. It does not delete matching profiles. Confirm `DATABASE_URL` points to your local database before running it; do not run it against a shared database unless the team has approved that operation.

**Dataset note:** This checkout has no `companies.json`. The seed currently does not import a five-company real-employer dataset; Prisma Studio will show the illustrative data defined in `seed.ts`. Do not treat those sample records as verified employer information.

### 5. Verify the database in Prisma Studio

From `backend/`, start Prisma Studio:

```powershell
npx prisma studio
```

Open the local address it prints. Inspect `Company` and `Role` to confirm the seed records and their company associations. Inspect `RoleSkill`, `RoleCoursework`, and `RoleCareerInterest` for role matching associations, and `MatchingProfile`, `MatchingProfileSkill`, and `MatchingProfileCoursework` to confirm any existing profile records remain present. Do not edit or delete records in Studio unless that change is intentional and approved.

Studio shows the contents of the database configured by `backend/.env`; it does not show another teammate's database. If you expect real employer records, first confirm that the relevant dataset and importing seed changes are present on your branch—this checkout's seed is still illustrative.

### Troubleshooting migrations and seeding

| Error or symptom | Safe next step |
|---|---|
| `DATABASE_URL` is missing or connection is refused | Check that `backend/.env` exists, PostgreSQL is running, and the URL selects your local database. Never paste the URL or password into an issue or chat. |
| `npm ci` or Prisma Client generation fails | Check that you are in `backend/`, use Node.js 24 or newer, and install from the committed lockfile. Then rerun `npm run db:generate`. |
| `db:migrate:deploy` says there are no pending migrations | This is normally expected when the local database is already current. |
| A migration fails or Prisma reports a non-empty/unbaselined database | Stop. Share the exact error with the team (redact credentials) and check migration history before taking action. Do not reset, drop tables, or manually mark a migration as applied. |
| Seed reports a unique-key, foreign-key, or missing-catalog error | Confirm migrations and `db:generate` completed, then check that the seed is targeting the intended local database. Keep profiles and catalog rows intact; share the full error without secrets if it persists. |
| Prisma Studio shows different records than expected | Confirm its `DATABASE_URL`, then check whether the current branch's seed contains the data you expect. Separate local databases are normal. |

## Quick troubleshooting

| Problem | What to check |
|---|---|
| `DATABASE_URL` missing | Is `backend/.env` present? Does Prisma load it? |
| Cannot connect to PostgreSQL | Is PostgreSQL running? Correct username, password, port `5432`, and database name? |
| `npm ci` fails | Are you in `backend/` or `frontend/` with the correct `package-lock.json`? Is Node compatible? |
| Migration fails | Share the exact error; do **not** reset the database without approval. |
| Frontend loads but saving fails | Is the backend running? Is the frontend calling the correct API URL? |
| Data is different from a teammate's | You're probably using separate local databases—that's normal. |

## Before telling the team you're done

- [ ] Node.js and PostgreSQL installed
- [ ] Latest code downloaded
- [ ] Backend dependencies installed
- [ ] Local database created
- [ ] Private `backend/.env` configured (not committed)
- [ ] Prisma Client generated
- [ ] Migrations applied
- [ ] Seed data loaded (when available)
- [ ] Frontend and backend started (when implemented)
- [ ] Successful database operation demonstrated

**Questions or errors?** Share the command you ran and its error message with the team, but **hide passwords and connection strings**.
