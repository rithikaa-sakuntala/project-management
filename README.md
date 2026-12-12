# Revolte PM

Project management and client handling for small teams. Each workspace has its own clients, projects and tasks. Team members sign in with their mobile number and either a password or a one-time code (SMS). Clients get a read-only portal login to see their own projects.

## Stack

- Next.js 16 (App Router, server actions), TypeScript
- SQLite via better-sqlite3 (file at `data/app.db`)
- Tests with Vitest

## Setup

```bash
npm ci
cp .env.example .env   # optional, see variables below
npm run dev            # http://localhost:3000
```

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Production server (`PORT` defaults to 3000) |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit tests against a temporary SQLite file |

## Variables

| Name | Purpose |
| --- | --- |
| `DATABASE_PATH` | SQLite file location. Defaults to `data/app.db`. |
| `DEV_OTP` | Set to `1` to show one-time codes on the verify page. Development only. |

## SMS codes

Codes are sent through `src/lib/sms.ts`. The current implementation only logs them to the server console. Replace `sendSms` with an SMS provider (for example Twilio) before real users sign in by code. Keep `DEV_OTP` unset in production.

## Layout

- `src/lib/` data access and rules (`db`, `auth`, `otp`, `users`, `clients`, `projects`, `tasks`)
- `src/app/(app)/` staff pages (projects, clients, team)
- `src/app/portal/` client portal
- `src/app/login`, `src/app/signup`, `src/app/verify` sign-in and signup flows
- `tests/` Vitest suites
