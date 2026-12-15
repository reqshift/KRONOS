# KRONOS backend

Node.js + Express API for KRONOS (OBS + LMS), modular monolith on one PostgreSQL database.
This is the SCRUM-39 skeleton: configuration, database access, error envelope, JWT middleware,
schema, synthetic seed and a health check. Feature modules are added by their user stories.

## Run

```sh
cp .env.example .env        # set DATABASE_URL and JWT_SECRET
npm install
npm run db:reset            # drops and recreates the 12 tables, loads the synthetic seed
npm run dev                 # http://127.0.0.1:3000/api/health -> {"data":{"status":"ok"}}
npm test                    # needs DATABASE_URL to point at a throwaway database
```

`db:reset` and the tests **drop all tables** in the database they point at. Use a separate database for tests.

## Layout

```
src/server.js            listen on 127.0.0.1:PORT (HOST to override)
src/app.js               builds the Express app, mounts module routers under /api
src/config.js            env: PORT, DATABASE_URL, JWT_SECRET, JWT_TTL=8h, UPLOAD_DIR, MOCK_SSO
src/db.js                pool, query(), withTx(fn): one transaction, rollback on error
src/http.js              ok(), AppError, notFound, errorHandler ({ data } / { error: { code, message, details } })
src/middleware/auth.js   requireAuth (Bearer JWT, HS256), requireRole(...roles), signToken(user)
src/modules/<module>/    routes.js + service.js per module (auth, obs, lms, integration, notifications, admin)
db/schema.sql seed.sql verify.sql
scripts/reset-db.js
test/helpers.js          resetDb, tokenFor(email), as(token)
```

Module rule: a module never writes another module's tables; it calls the other module's `service.js`
(passing the transaction client when inside a transaction). Only integration writes `obs_transcripts`.

## Seed users

All synthetic users share the password `Kronos2026!` (local development only):
`admin@kronos.local` (ADMIN), `professor@kronos.local` (PROFESSOR), `student@kronos.local` (STUDENT).
The full list and what the seed covers are in `db/README.md`. No real person's data is in the seed.
