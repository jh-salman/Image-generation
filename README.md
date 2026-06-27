# Salon Booking System

A production-grade REST API for managing a hair/beauty salon: customers, services,
staff, availability and appointment bookings. Built with **Express**, **TypeScript**,
**Prisma**, **PostgreSQL** and **Redis**.

## Features

- **Authentication & authorization** — JWT access tokens + rotating refresh tokens
  (stored hashed), role-based access control (`CUSTOMER`, `STAFF`, `ADMIN`).
- **Services** — admin-managed salon offerings with duration & price; active list
  cached in Redis (cache-aside with automatic invalidation).
- **Staff** — staff profiles, service assignments and weekly working hours.
- **Bookings** — availability computation from working hours minus existing
  appointments, appointment creation with **Redis distributed locks** to prevent
  double-booking, cancellation and status management.
- **Production hardening** — Zod request validation, centralized error handling
  (incl. Prisma error mapping), `helmet`, CORS, gzip compression, structured
  logging (`pino`), Redis-backed rate limiting, health/readiness probes and
  graceful shutdown.
- **Tests** — Vitest + Supertest integration tests covering auth and the booking flow.

## Tech stack

| Concern        | Choice                          |
| -------------- | ------------------------------- |
| Runtime        | Node.js 20+ / TypeScript        |
| HTTP framework | Express 4                       |
| ORM / DB       | Prisma 5 / PostgreSQL           |
| Cache / locks  | Redis (ioredis)                 |
| Validation     | Zod                             |
| Auth           | jsonwebtoken + bcryptjs         |
| Logging        | pino / pino-http                |
| Tests          | Vitest + Supertest              |

## Getting started

### Prerequisites

- Node.js 20+ and [pnpm](https://pnpm.io)
- PostgreSQL 14+ and Redis 6+ (run locally, or via `docker compose up -d`)

### Setup

```bash
pnpm install
cp .env.example .env          # adjust DATABASE_URL / REDIS_URL if needed
pnpm prisma migrate dev       # create the schema
pnpm db:seed                  # optional: demo admin, staff, services
pnpm dev                      # start the API on http://localhost:3000
```

Run the bundled end-to-end demo against a running server:

```bash
bash scripts/demo.sh
```

### Scripts

| Command               | Description                              |
| --------------------- | ---------------------------------------- |
| `pnpm dev`            | Start dev server (tsx watch)             |
| `pnpm build`          | Compile TypeScript to `dist/`            |
| `pnpm start`          | Run compiled server                      |
| `pnpm test`           | Run the test suite (Vitest)              |
| `pnpm lint`           | ESLint                                   |
| `pnpm typecheck`      | Type-check without emitting              |
| `pnpm prisma:migrate` | Create/apply a dev migration             |
| `pnpm db:seed`        | Seed demo data                           |

### Seed accounts

| Role     | Email                 | Password      |
| -------- | --------------------- | ------------- |
| Admin    | `admin@salon.test`    | `Admin123!`   |
| Staff    | `stylist@salon.test`  | `Stylist123!` |
| Customer | `customer@salon.test` | `Customer123!`|

## API overview

Base path: `/api/v1`

### Auth

| Method | Path             | Auth | Description                       |
| ------ | ---------------- | ---- | --------------------------------- |
| POST   | `/auth/register` | —    | Register a customer, returns tokens |
| POST   | `/auth/login`    | —    | Login, returns tokens             |
| POST   | `/auth/refresh`  | —    | Rotate refresh token              |
| POST   | `/auth/logout`   | —    | Revoke refresh token              |
| GET    | `/auth/me`       | Bearer | Current user profile            |

### Services

| Method | Path            | Auth  | Description                |
| ------ | --------------- | ----- | -------------------------- |
| GET    | `/services`     | —     | List services (`?active=true`) |
| GET    | `/services/:id` | —     | Get a service              |
| POST   | `/services`     | Admin | Create a service           |
| PATCH  | `/services/:id` | Admin | Update a service           |
| DELETE | `/services/:id` | Admin | Soft-delete a service      |

### Staff

| Method | Path                       | Auth  | Description                 |
| ------ | -------------------------- | ----- | --------------------------- |
| GET    | `/staff`                   | —     | List active staff           |
| GET    | `/staff/:id`               | —     | Get a staff member          |
| POST   | `/staff`                   | Admin | Create staff profile        |
| PATCH  | `/staff/:id`               | Admin | Update staff profile        |
| POST   | `/staff/:id/services`      | Admin | Assign services             |
| PUT    | `/staff/:id/working-hours` | Admin | Replace weekly working hours |

### Bookings

| Method | Path                       | Auth        | Description                          |
| ------ | -------------------------- | ----------- | ------------------------------------ |
| GET    | `/bookings/availability`   | —           | Open slots for staff/service/date    |
| POST   | `/bookings`                | Bearer      | Create a booking                     |
| GET    | `/bookings`                | Bearer      | List bookings (scoped by role)       |
| GET    | `/bookings/:id`            | Bearer      | Get a booking                        |
| POST   | `/bookings/:id/cancel`     | Bearer      | Cancel a booking                     |
| PATCH  | `/bookings/:id/status`     | Staff/Admin | Update booking status                |

### Health

| Method | Path            | Description                       |
| ------ | --------------- | --------------------------------- |
| GET    | `/health`       | Liveness                          |
| GET    | `/health/ready` | Readiness (PostgreSQL + Redis)    |

## Project structure

```
src/
  app.ts            # Express app factory (middleware, routes)
  index.ts          # Bootstrap + graceful shutdown
  config/env.ts     # Zod-validated environment config
  lib/              # prisma, redis, logger, distributed lock
  middleware/       # auth, validation, error, rate limiting
  modules/          # auth, services, staff, bookings, health
  utils/            # errors, jwt, password, asyncHandler
prisma/             # schema, migrations, seed
tests/              # Vitest + Supertest integration tests
```

## License

MIT
