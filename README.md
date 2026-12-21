# Habit Tracker

A full-stack web app to build and track daily habits with friends: five fixed daily tasks (reading, photo, weight, sport, mobility), a day that locks at midnight, and a friends view with daily progress.

> 🚧 Work in progress: project setup is done, features follow pull request by pull request.

Built as a self-directed, AI-assisted project (Claude Code) following professional web development practices: separated frontend/backend, REST API, tests, CI/CD and deployment.

## Tech stack

| Part | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, TanStack Query |
| Backend | NestJS 12, TypeScript, Prisma 7 |
| Database | PostgreSQL 17 |
| Tests | Vitest, Testing Library, Supertest |
| CI | GitHub Actions |

## Project structure

```
frontend/   React app
backend/    NestJS REST API + Prisma schema and migrations
docs/       Project description and architecture decisions
```

## Getting started

Requirements: Node.js (version in [`.node-version`](.node-version), e.g. via [fnm](https://github.com/Schniz/fnm)) and a PostgreSQL database: either a free [Neon](https://neon.tech) database or Docker (`docker compose up -d`).

```bash
# Backend
cd backend
cp .env.example .env   # set DATABASE_URL, JWT_ACCESS_SECRET and (for photos) STORAGE_*
npm install
npm run db:migrate
npm run admin:create   # first admin account (asks for the password)
npm run invite:create -- <admin-username>   # invite code for a new user (admins can also do this in the app: Account → Einladungscode)
npm run start:dev      # http://localhost:3000/health

# Frontend (second terminal)
cd frontend
cp .env.example .env
npm install
npm run dev            # http://localhost:5173
```

Useful scripts (in `frontend/` and `backend/`): `npm run lint`, `npm test`, `npm run build`. The backend also has `npm run test:e2e` and `npm run typecheck`. The e2e tests that need a database only run when `TEST_DATABASE_URL` is set; they empty all tables, so point it at a throwaway database (CI does this with a Postgres container).

## Documentation

- Project description and MVP scope: [docs/PROJECT.md](docs/PROJECT.md)
- Architecture and decisions (ADRs): [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Deployment (Vercel, Render, Neon): [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)
- Changelog (what was built, per PR): [docs/CHANGELOG.md](docs/CHANGELOG.md)
