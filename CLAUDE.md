# CLAUDE.md – Arbeitsregeln für dieses Projekt

## Kontext
- Die App heißt **Vanarun** (früher „Habit Tracker“). Repo, Pakete, URLs und Speicher-Schlüssel behalten `habit-tracker`; „Five Habits“ ist nur noch der Name der Habit-Auswahl.
- Projektziel und Features: [docs/PROJECT.md](docs/PROJECT.md)
- Architektur und Tech-Stack: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Deployment und Betrieb: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)
- Was bisher gebaut wurde (pro PR): [docs/CHANGELOG.md](docs/CHANGELOG.md)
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

## Design
- Quelle der Wahrheit sind die Wireframes im claude.ai-Artifact „Habit Tracker – Wireframes“: https://claude.ai/artifact/HhT4xSzc6z4u4cLV4jYwbJ (Slug `873808d2-93c2-4c27-9916-e4c6db9d1d35`). Vor jeder UI-Arbeit `project/canvas.json` und die betroffenen Boards neu lesen – der Inhaber ergänzt und ändert dort laufend Screens.
- Look: minimalistisch, Inter, viel Weißraum, ein Akzent Violett `#9400D3` (Tokens in `frontend/src/index.css`). UI-Texte auf Deutsch.
- Hell und dunkel (ADR-18): Farben nur über die Tokens (`bg-card`, `text-ink`, `border-field` …), nicht `bg-white` oder `zinc-*`. Text, Symbole und Linien in Violett nutzen `accent-ink`, Flächen mit weißer Schrift `accent`. Neue Screens in beiden Ansichten prüfen.
- Weicht die Umsetzung bewusst vom Wireframe ab (z. B. weil es bei 390 px nicht passt), im PR und in der Antwort nennen.
- Bei unklaren Abläufen, die das Wireframe nicht zeigt: nachfragen statt raten.

## Live-Betrieb
- App: https://habit-tracker-seven-alpha-11.vercel.app (Vercel, Root `frontend`). Adressen mit Hash (`…-<hash>-hurimons.vercel.app`) sind durch Vercel Authentication gesperrt und taugen nicht zum Testen.
- API: https://habit-tracker-api-g4hb.onrender.com (Render Free, Frankfurt). Vercel leitet `/api/*` und `/health` dorthin weiter (ADR-10).
- Datenbank und Fotos: Neon (Postgres + Object Storage, Branch `production`). Lokal und live nutzen dieselbe Datenbank.
- Jeder Merge nach `main` deployt beides automatisch. Render schläft im Free-Plan ein; ein externer Cronjob bei cron-job.org (Konto des Inhabers) ruft alle 10 Minuten `/health` auf (ADR-14). Ein zweiter löst zur vollen Stunde (5–11 und 17–23 Uhr) die Push-Erinnerungen aus (ADR-17).
- Die App ist als Homescreen-App (PWA) auf dem iPhone installiert; nach einem Deploy die App einmal ganz schließen.

## Zusammenarbeit mit Claude
- Konten anlegen, Passwörter eingeben und Geheimnisse in Dashboards (Render, Vercel, Neon) eintragen macht der Inhaber selbst. Claude tippt keine Passwörter, auch nicht für Tests in der Live-App.
- Geheimnisse (DB-Connection-String, Storage-Schlüssel, JWT-Secret) stehen nur in `backend/.env` bzw. in Render – nie im Repo, nie im Chat. Das Repo ist öffentlich.
- Git-Identität ist repo-lokal gesetzt; nichts an der globalen Git-Konfiguration ändern.
- E2E-Tests leeren Tabellen (`TRUNCATE`) und laufen nur in CI gegen einen Postgres-Container, nie gegen Neon.
- Laufende Dev-Server des Inhabers (Vite auf 5173, Backend auf 3000) nicht beenden. Für eigene Checks andere Ports nutzen.
- UI-Änderungen ohne Login prüfen: kleines Mock-Backend (Node-`http`, z. B. Port 3999) plus Vite mit eigener Config, die `/api` dorthin weiterleitet (z. B. Port 5199), im Browser bei 390 × 844 ansehen; danach beides wieder stoppen und Temp-Dateien löschen.
- Merge erst, wenn CI grün ist und der Inhaber „mergen“ gesagt hat.

