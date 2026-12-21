# CLAUDE.md – Arbeitsregeln für dieses Projekt

## Kontext
- Projektziel und Features: [docs/PROJECT.md](docs/PROJECT.md)
- Architektur und Tech-Stack: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Portfolio-Projekt: Code-Qualität, saubere Historie und Dokumentation sind genauso wichtig wie Features.

## Architektur-Regeln
- Frontend (`/frontend`) und Backend (`/backend`) strikt getrennt; Kommunikation nur über die REST-API.
- Keine Geschäftslogik im Frontend, die das Backend validieren müsste.
- Secrets nur über Umgebungsvariablen (`.env`, nie committen; `.env.example` pflegen).

## Workflow
- Pro Feature ein Branch (`feature/<name>`), Merge über Pull Request.
- Commit-Messages nach Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:` …).
- Neue Features mit Tests; CI muss grün sein.
- Architekturentscheidungen im ADR-Log in `docs/ARCHITECTURE.md` festhalten.

## Sprache
- Code, Commits, Bezeichner: Englisch
- Projektdokumentation (`docs/`): Deutsch

## Technik-Hinweise
- Node-Version steht in `.node-version` (fnm). Vor npm-Befehlen in einer neuen Shell: `eval "$(fnm env)"`.
- Backend ist ESM: relative Importe enden auf `.js`, kein `__dirname` (stattdessen `import.meta.dirname`).
- Tests laufen in Frontend und Backend mit Vitest (`vi.fn()`, nicht `jest.fn()`). Unit-Tests liegen als `*.spec.ts` neben dem Code, E2E-Tests in `backend/test/`.
- Prisma 7 ist fest gepinnt (ADR-4). Der Client wird nach `backend/src/generated/prisma` generiert (`npm install` macht das automatisch, nicht committen). Schema-Änderungen immer mit Migration.
- `GET /health` darf keine DB-Abfrage machen (ADR-5).
- Keine externen Telemetrie- oder Bezahldienste einbauen; das Projekt soll kostenlos betreibbar bleiben.
- Vor jedem PR lokal: `npm run lint`, `npm test`, `npm run build` (Backend zusätzlich `typecheck` und `test:e2e`).
