# AGENTS.md

Salon Booking System — Express + TypeScript + Prisma (PostgreSQL) + Redis API.

Standard commands live in `package.json` `scripts` and are documented in `README.md`
(`pnpm dev`, `pnpm build`, `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm db:seed`).

## Cursor Cloud specific instructions

### Services (must be running for the app & tests)

PostgreSQL 16 and Redis 7 are installed in the VM image but there is **no systemd**,
so they are started manually (the update script does not start services):

```bash
sudo pg_ctlcluster 16 main start      # PostgreSQL on 127.0.0.1:5432
redis-server --daemonize yes --save "" --appendonly no   # Redis on 127.0.0.1:6379
```

Database role/databases used by `.env` / `.env.test` (create once if missing):

```bash
sudo -u postgres psql -c "CREATE ROLE salon LOGIN PASSWORD 'salon' CREATEDB;"
sudo -u postgres createdb -O salon salon_dev
sudo -u postgres createdb -O salon salon_test
```

### Env files

- `.env.example` and `.env.test` are committed with throwaway dev secrets. `.env` is
  gitignored — create it on a fresh VM with `cp .env.example .env` before `pnpm dev`.
- `src/config/env.ts` validates env with Zod and **exits** if a required var is missing
  or a JWT secret is shorter than 32 chars.
- Tests load `.env.test` via `tests/vitest.setup.ts` (Redis DB index `1`, `salon_test`),
  so the test suite needs no `.env`.

### Running things

- Run migrations before starting: `pnpm prisma migrate dev` (dev) and
  `DATABASE_URL=...salon_test... pnpm prisma migrate deploy` for the test DB.
- The test DB must be migrated separately; tests do **not** auto-migrate. They only
  truncate tables between cases (`tests/helpers.ts`).
- `pnpm dev` uses `tsx watch`. After changing `prisma/schema.prisma` you must re-run a
  migration and `pnpm prisma generate`; the watcher does not regenerate the Prisma client.
- End-to-end smoke test against a running server: `bash scripts/demo.sh`.

### Gotchas

- pnpm v10 blocks dependency build scripts by default. The needed ones are allowlisted
  via `pnpm.onlyBuiltDependencies` in `package.json` (`prisma`, `@prisma/client`,
  `esbuild`); do not run the interactive `pnpm approve-builds`.
- Times/working hours are handled in **UTC** (working hours stored as minutes from
  midnight UTC, `dayOfWeek` 0=Sun..6=Sat). Availability/booking validation is UTC-based.
- Booking creation is serialized per staff member with a Redis lock (`src/lib/lock.ts`)
  plus a DB overlap check, so Redis must be up or booking writes fail.
