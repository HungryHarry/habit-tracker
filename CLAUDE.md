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
