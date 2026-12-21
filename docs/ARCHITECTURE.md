# Architektur

> Status: **v0.6** (Grundgerüst steht) – Entscheidungen werden hier festgehalten, sobald sie getroffen sind.

## Überblick
```
┌─────────────┐   HTTPS / JSON (REST)   ┌─────────────┐        ┌────────────┐
│  Frontend   │ ──────────────────────▶ │   Backend   │ ─────▶ │ PostgreSQL │
│ React + TS  │ ◀────────────────────── │  REST-API   │        │            │
└─────────────┘                          └─────────────┘        └────────────┘
```
Frontend und Backend sind strikt getrennt und kommunizieren ausschließlich über eine dokumentierte REST-API (OpenAPI/Swagger).

## Tech-Stack
| Schicht | Technologie | Status |
|---|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, TanStack Query, React Router | ✅ eingerichtet |
| Backend | NestJS 12 (TypeScript, ESM), @nestjs/config | ✅ eingerichtet |
| Datenbank | PostgreSQL 17 + Prisma 7 (ORM, Driver-Adapter `pg`) | ✅ Schema + erste Migration |
| Auth | JWT (Access + Refresh Token), Passwörter mit bcrypt/argon2 | vorgeschlagen |
| Tests | Vitest + Testing Library (FE), Vitest + Supertest (BE), Playwright für E2E (später) | ✅ eingerichtet |
| Lokal | Docker Compose für Postgres (optional, siehe ADR-6) | ✅ eingerichtet |
| CI | GitHub Actions: Lint, Typecheck, Tests, Build, Migration gegen frische DB | ✅ eingerichtet |
| Datei-Speicher | Supabase Storage oder Cloudflare R2 (S3-kompatibel), hinter eigener Schnittstelle | vorgeschlagen (ADR-5) |
| Hosting | Vercel (FE), Render Free (BE), Neon Free (DB) | vorgeschlagen (ADR-5) |

## Repo-Struktur (Monorepo)
```
habit-tracker/
├── frontend/              React-App (Vite)
│   └── src/lib/api.ts     API-Client
├── backend/               NestJS-API
│   ├── prisma/            Schema + Migrationen
│   └── src/
│       ├── health/        GET /health (ohne DB-Zugriff)
│       └── prisma/        PrismaService (globales Modul)
├── docs/
├── docker-compose.yml     lokale Postgres-DB (optional)
├── .node-version          Node-Version für fnm und CI
└── .github/workflows/     CI
```

## Datenmodell
Umgesetzt in [`backend/prisma/schema.prisma`](../backend/prisma/schema.prisma).
Die 5 Aufgaben sind fest. Deshalb gibt es pro Nutzer:in und Tag **einen** Eintrag mit festen Feldern statt frei konfigurierbarer Habits.

- **User**: id, email *(eindeutig)*, username *(eindeutig, 4–20 Zeichen, für die Freundesuche)*, password_hash, avatar_key *(Profilbild im Objektspeicher, optional)*, role (`user` / `admin`), created_at
- **DailyEntry**: id, user_id, date *(eindeutig pro user_id + date)*, created_at, updated_at
  - `pages_read` (int, null = offen)
  - `photo_key` (Verweis auf das Bild im Objektspeicher, null = offen)
  - `weight_kg` (decimal, null = offen)
  - `sport_type` (text), `sport_minutes` (int > 0)
  - `mobility_minutes` (int, null = offen)
- **InviteCode**: id, code *(eindeutig)*, created_by (User), used_by (User, null = unbenutzt), expires_at, created_at
- **Friendship**: id, requester_id, addressee_id, status (`pending` / `accepted` / `declined`), created_at *(eindeutig pro Paar)*

Ob eine Aufgabe erledigt ist, ergibt sich daraus, ob ihr Feld ausgefüllt ist. „Tag geschafft“ heißt: alle 5 Felder sind gesetzt. Dieser Status wird berechnet und nicht separat gespeichert.

Ein „Tag“ richtet sich nach der Zeitzone der Nutzer:in (MVP: Europe/Berlin).

## Wichtige Regeln im Backend
- **Tagessperre:** Das Backend akzeptiert Änderungen nur für den *heutigen* Tag (nach Serverzeit in Europe/Berlin). Anfragen für vergangene Tage werden mit `403` abgelehnt. Die Prüfung liegt bewusst im Backend, nicht im Frontend.
- **Registrierung:** Nur mit gültigem, unbenutztem Einladungscode. Der Code wird beim Registrieren als benutzt markiert. Nutzername (4–20 Zeichen) und E-Mail müssen eindeutig sein.
- **Admin:** Einladungscodes erzeugen dürfen nur Accounts mit Rolle `admin` (rollenbasierte Prüfung im Backend). Der erste Admin wird per Seed-Skript angelegt.
- **Freunde-Sicht:** Die API liefert Freund:innen nur die Anzahl erledigter Aufgaben des heutigen Tages (`completedCount` 0–5), keine Kategorien, keine Werte, keine Fotos. Nur bei Status `accepted`.
- **Nutzersuche:** Liefert nur Nutzername (und später Profilbild), nie E-Mail. Genauer Treffer zuerst, danach Namen, die den Suchbegriff enthalten (case-insensitive). Suche erst ab 3 Zeichen; kürzere Anfragen werden mit `400` abgelehnt.
- **Account löschen:** Nur mit erneuter Passwort-Eingabe. Löscht User, Tageseinträge, Freundschaften und alle Fotos (Tagesfotos und Profilbild) im Objektspeicher.
- **Passwort ändern:** Erfordert das aktuelle Passwort; danach werden bestehende Refresh-Tokens ungültig.

## Foto-Speicher
Bilder werden nicht in der Datenbank gespeichert, sondern in einem S3-kompatiblen Objektspeicher (z. B. Cloudflare R2 oder Supabase Storage, beide mit Gratis-Kontingent). Das Backend nimmt den Upload an, verkleinert das Bild und liefert es nur an die Besitzer:in aus (privat, über zeitlich begrenzte Links).

## Architekturentscheidungen (ADR-Log)
| # | Entscheidung | Datum | Begründung |
|---|---|---|---|
| ADR-1 | Backend mit NestJS (TypeScript) | 2026-12-21 | Eine Sprache für Frontend und Backend; strukturierte, modulare Architektur (Module, DI); Open Source und kostenlos |
| ADR-2 | Feste Tagesfelder statt frei konfigurierbarer Habits | 2026-12-21 | Die 5 Aufgaben sind fest vorgegeben; ein Eintrag pro Tag ist einfacher, typsicher und leicht auszuwerten |
| ADR-3 | Tagessperre wird im Backend erzwungen | 2026-12-21 | Nachträgliches Bearbeiten ist nicht erlaubt; nur das Backend kann das verlässlich prüfen |
| ADR-4 | Prisma 7 (stabil) statt Prisma 8 | 2026-12-21 | `prisma@latest` zeigt auf eine Vorabversion (8.0 RC); für ein stabiles Projekt wird die letzte stabile Version 7.10.1 fest gepinnt |
| ADR-5 | Kostenloses Hosting: Vercel, Render Free, Neon Free | 2026-12-21 | Alles dauerhaft kostenlos. Render Free schläft nach ~15 Min.: ein geplanter Job ruft `/health` regelmäßig auf, und das Frontend weckt das Backend beim Öffnen. `/health` greift bewusst nicht auf die DB zu, damit Neon schlafen darf. Upgrade auf bezahlten Plan ohne Code-Änderung möglich. Fotos über eine Speicher-Schnittstelle, damit der Anbieter austauschbar bleibt |
| ADR-6 | Entwicklung ohne Pflicht zu Docker | 2026-12-21 | Auf dem Entwicklungsrechner gibt es keine Admin-Rechte und Docker Desktop ist lizenzrechtlich unklar. Entwicklung gegen eine Neon-Dev-Datenbank; `docker-compose.yml` bleibt als Option für andere Rechner. CI testet Migrationen gegen echtes Postgres |

> Hinweis zu ADR-2: Eigene Aufgaben (nach dem MVP) würden ein flexibleres Modell brauchen, z. B. eine Tabelle `Task` plus Einträge pro Aufgabe. Das wird dann per Migration umgebaut. Für den MVP bleiben die festen Felder bewusst einfach.
