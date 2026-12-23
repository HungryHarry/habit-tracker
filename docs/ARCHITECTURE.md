# Architektur

> Status: **v0.17** (Stats je Kategorie, Tagesfoto-Slideshow, Five Habits, Grundgerüst, Registrierung/Login, Tagesliste, Freunde, Account, Fotos, Deployment, Einladungscodes in der App, vergangene Tage und Stats) – Entscheidungen werden hier festgehalten, sobald sie getroffen sind.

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
| Datenbank | PostgreSQL 18 + Prisma 7 (ORM, Driver-Adapter `pg`) | ✅ Schema + erste Migration |
| Auth | JWT-Access-Token (15 Min.) + rotierendes Refresh-Token im httpOnly-Cookie, Passwörter mit argon2id, Eingaben mit zod geprüft | ✅ Registrierung, Login, Einladungscodes |
| Tests | Vitest + Testing Library (FE), Vitest + Supertest (BE), Playwright für E2E (später) | ✅ eingerichtet |
| Lokal | Docker Compose für Postgres (optional, siehe ADR-6) | ✅ eingerichtet |
| CI | GitHub Actions: Lint, Typecheck, Tests, Build, Migration gegen frische DB | ✅ eingerichtet |
| Datei-Speicher | Neon Object Storage (S3-kompatibel), hinter eigener Schnittstelle; Bildverarbeitung mit sharp | entschieden (ADR-9) |
| Hosting | Vercel (FE), Render Free (BE), Neon Free (DB); API über Vercel-Rewrite unter der Frontend-Domain | entschieden (ADR-5, ADR-10), Anleitung in [DEPLOYMENT.md](DEPLOYMENT.md) |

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
Pro Nutzer:in und Tag gibt es **einen** Eintrag. Die 5 eingebauten Habits haben darin feste Felder, eigene Habits eine Zeile in `HabitValue` (ADR-15).

- **User**: id, email *(eindeutig)*, username *(eindeutig, 4–20 Zeichen, für die Freundesuche)*, password_hash, avatar_key *(Profilbild im Objektspeicher, optional)*, role (`user` / `admin`), created_at, tracker_reset_at *(letzter Tracker-Reset, null = nie; siehe ADR-11)*
- **DailyEntry**: id, user_id, date *(eindeutig pro user_id + date)*, created_at, updated_at
  - `pages_read` (int, null = offen)
  - `photo_key` (Verweis auf das Bild im Objektspeicher, null = offen)
  - `weight_kg` (decimal, null = offen)
  - `sport_type` (text), `sport_minutes` (int > 0)
  - `mobility_minutes` (int, null = offen)
  - `cleared_habits` (Liste; Habits, die an diesem Tag erledigt waren, deren Werte aber beim späteren Abwählen gelöscht wurden)
- **Habit**: id, user_id, name, unit, created_at, deleted_at *(gelöschte behalten ihren Namen für vergangene Tage)*
- **HabitValue**: entry_id, habit_id, value (decimal) *(eindeutig pro Eintrag + Habit)*
- **HabitSelection**: user_id, from_date, habits *(die 5 Habits, die ab diesem Tag gelten; Schlüssel der eingebauten oder Id der eigenen. Ohne Zeile gelten die 5 eingebauten)*
- **InviteCode**: id, code *(eindeutig)*, created_by (User), used_by (User, null = unbenutzt), expires_at, created_at
- **Friendship**: id, requester_id, addressee_id, status (`pending` / `accepted` / `declined`), created_at *(eindeutig pro Paar)*
- **RefreshToken**: id, user_id, token_hash *(SHA-256, eindeutig)*, expires_at, revoked_at, created_at

Ob ein Habit erledigt ist, ergibt sich daraus, ob es einen Wert hat oder in `cleared_habits` steht. „Tag geschafft“ heißt: Alle 5 Habits, die an diesem Tag galten, sind erledigt. Dieser Status wird berechnet und nicht separat gespeichert.

Ein „Tag“ richtet sich nach der Zeitzone der Nutzer:in (MVP: Europe/Berlin).

## Wichtige Regeln im Backend
- **Tagessperre:** Das Backend akzeptiert Änderungen nur für den *heutigen* Tag (nach Serverzeit in Europe/Berlin). Anfragen für andere Tage werden mit `403` (`DAY_LOCKED`) abgelehnt. Die Prüfung liegt bewusst im Backend, nicht im Frontend. Die Uhrzeit kommt über einen austauschbaren `CLOCK`-Provider, damit Tests Mitternacht simulieren können.
- **Tageseintrag:** `GET /api/entries/today` liefert den heutigen Tag mit Werten, `completedCount`, `done`, `dayNumber`, `isToday` und `previousWeightKg` (letztes Gewicht vor heute als Startwert für die Eingabe; bei vergangenen Tagen `null`). `PATCH /api/entries/:date` ändert einzelne Aufgaben; ein weggelassenes Feld bleibt, `null` setzt es zurück. Sport wird nur zusammen gesendet (Sportart + Minuten). Der Eintrag wird beim ersten Speichern angelegt. `habits` enthält die 5 Habits des Tages mit `done`, bei eigenen auch Wert und erlaubte Werte (`rule`). Eigene Habits werden unter `habitValues` (`{ "<id>": 5.5 }`) gesendet. Habits, die heute nicht ausgewählt sind, lehnt das Backend mit `409` (`HABIT_NOT_SELECTED`) ab.
- **Five Habits (F14, F15):** `GET /api/habits` liefert alle Habits mit `selected`; `POST /api/habits` legt ein eigenes an (höchstens 5, Name eindeutig ohne Groß-/Kleinschreibung), `DELETE /api/habits/:id` löscht es, solange es nicht ausgewählt ist (`409`, `HABIT_IN_USE`). `PUT /api/habits/selection` nimmt genau 5 verschiedene Habits, gilt ab heute und löscht in derselben Transaktion die Werte der abgewählten; Tagesfotos bleiben. Anlegen, Löschen, Auswählen und Speichern von Werten sperren die Zeile der Person, damit sich parallele Anfragen nicht überholen.
- **Vergangene Tage:** DAY 1 ist der Tag des letzten Tracker-Resets (`tracker_reset_at`), sonst der Tag der Registrierung (`created_at`), jeweils in Europe/Berlin. `GET /api/entries/:date` liefert jeden Tag von DAY 1 bis heute, nur lesend; davor oder danach gibt es `404` (`DAY_NOT_AVAILABLE`). Das Foto vergangener Tage kommt wie heute als signierter Link.
- **Stats:** `GET /api/entries/history` liefert `firstDay`, `today`, alle Tage mit mindestens einer erledigten Aufgabe, die Zähler `done` (alle 5), `partial` (1–4), `missed` (0) samt `total` und unter `weights` die Gewichte seit DAY 1 mit ihrer DAY-Nummer sowie `photoCount` (Anzahl der Tagesfotos) und `categories` (die Tageswerte der übrigen aktuellen Habits mit Name und Einheit, nur wenn es Werte gibt). Das Zusammenzählen fürs Diagramm macht das Frontend. Die Stats-Seite braucht so nur eine Abfrage. Gezählt werden alle abgeschlossenen Tage seit DAY 1; der heutige erst, sobald er geschafft ist, damit er nicht schon morgens als „nichts geschafft“ zählt. Die Zählung liegt im Backend; das Frontend zeichnet den Kalender und die Statusleiste und wählt aus den Zählern den passenden Text (Tipping Point 80 %, `frontend/src/stats/tipping-point.ts`). Skala und Linie der Gewichtskarte berechnet `frontend/src/stats/weight-chart.ts`. `weights` ist im Frontend optional, damit ältere gespeicherte Daten (ADR-13) und ein noch nicht aktualisiertes Backend weiter funktionieren; die Karte bleibt dann ausgeblendet.
- **Tracker zurücksetzen (F12):** `POST /api/entries/reset` (`204`) löscht in einer Transaktion alle Tageseinträge der Person, frühere Auswahlen und gelöschte Habits und setzt `tracker_reset_at` auf jetzt; die aktuellen 5 Habits bleiben; danach werden alle Tagesfotos unter `users/<user-id>/daily/` gelöscht (erst die Datenbank, damit kein Eintrag auf ein gelöschtes Foto zeigt). Profilbild, Freundschaften und Sitzungen bleiben. Keine Passwortabfrage, nur ein Bestätigungsdialog.
- **Registrierung:** Nur mit gültigem, unbenutztem Einladungscode. Der Code wird beim Registrieren als benutzt markiert. Nutzername (4–20 Zeichen) und E-Mail müssen eindeutig sein.
- **Admin:** Einladungscodes erzeugen dürfen nur Accounts mit Rolle `admin` (rollenbasierte Prüfung im Backend). Der erste Admin wird per Skript angelegt (`npm run admin:create`, das Passwort wird nur im Terminal eingegeben). Einladungscodes haben das Format `XXXX-XXXX` (ohne leicht verwechselbare Zeichen), gelten einmal und standardmäßig 14 Tage. Admins erzeugen sie in der App unter Account → Einladungscode (`POST /api/invites`) und kopieren sie dort mit einem Tipp; der Eintrag ist nur für die Rolle `admin` sichtbar, die Prüfung macht trotzdem das Backend. `npm run invite:create` bleibt als Notlösung im Terminal.
- **Sitzungen:** Login und Registrierung liefern ein kurzlebiges Access-Token (im Speicher des Frontends, nicht im `localStorage`) und setzen ein Refresh-Token als httpOnly-Cookie. Refresh-Tokens werden nur gehasht gespeichert, bei jeder Nutzung ausgetauscht (Rotation) und beim Abmelden gelöscht. Wird ein bereits benutztes Refresh-Token erneut verwendet, werden alle Sitzungen dieser Person beendet – außer in der ersten Minute nach dem Tausch: Dann bekommt die Anfrage eine neue Sitzung, weil die Antwort sehr wahrscheinlich verloren ging (z. B. Neustart beim Deploy) oder zwei Anfragen gleichzeitig liefen. Das Frontend meldet nur bei `401`/`403` ab; ist der Server nicht erreichbar (5xx, Netzfehler), versucht es etwa eine Minute lang erneut und zeigt danach „Erneut versuchen“, ohne die Sitzung zu verwerfen. Während des Wartens zeigt es die Daten vom letzten Besuch, falls vorhanden (ADR-13). Login und Registrierung sind pro IP begrenzt (10 Versuche pro Minute). Falsche E-Mail und falsches Passwort ergeben dieselbe Fehlermeldung.
- **Freunde-Sicht:** `GET /api/friends` liefert Freund:innen nur die Anzahl erledigter Aufgaben des heutigen Tages (`completedCount` 0–5, `done`), keine Kategorien, keine Werte, keine Fotos. Nur bei Status `accepted`. Dazu die offenen Anfragen an mich.
- **Freundschaftsanfragen:** `POST /api/friends/requests` mit Nutzername. Hat die andere Person mich schon angefragt, wird die Freundschaft direkt angenommen. Annehmen/Ablehnen (`POST /api/friends/requests/:id/accept|decline`) darf nur die angefragte Person. Eine Ablehnung bleibt privat: Für die anfragende Person sieht die Anfrage weiter wie „Angefragt“ aus.
- **Freund entfernen (F13):** `DELETE /api/friends/:username` (`204`) beendet die Freundschaft für beide Seiten, egal wer sie angefragt hat. Gelöscht werden alle Zeilen zwischen beiden Personen; danach können sie sich neu anfragen. Die andere Person wird nicht benachrichtigt. Besteht keine Freundschaft (auch bei nur offenen oder abgelehnten Anfragen), kommt `404` (`NOT_FRIENDS`) und nichts ändert sich.
- **Nutzersuche:** `GET /api/users/search?q=` liefert nur Nutzername (und später Profilbild) plus Beziehung (`none`, `requested`, `incoming`, `friend`), nie E-Mail. Genauer Treffer zuerst, danach Namen, die den Suchbegriff enthalten (Namen mit dem Begriff am Anfang zuerst, höchstens 20). Suche erst ab 3 Zeichen; kürzere Anfragen werden mit `400` abgelehnt. Die eigene Person wird nicht gefunden.
- **Account löschen:** `DELETE /api/auth/account` nur mit erneuter Passwort-Eingabe. Löscht User, Tageseinträge, Freundschaften, Sitzungen und selbst erstellte Einladungscodes (Cascade). Vorher werden alle Fotos der Person im Objektspeicher gelöscht (Präfix `users/<id>/`); schlägt das fehl, bleibt der Account bestehen, damit keine verwaisten Fotos übrig bleiben. Ein falsches Passwort ergibt `403` (`WRONG_PASSWORD`), nicht `401`, damit das Frontend es nicht mit einer abgelaufenen Sitzung verwechselt.
- **Passwort ändern:** `PUT /api/auth/password` erfordert das aktuelle Passwort; danach werden alle Refresh-Tokens gelöscht (andere Geräte sind abgemeldet; gelöscht statt nur gesperrt, damit ein altes Token nicht die Wiederverwendungs-Erkennung auslöst und die neue Sitzung mit beendet), und das aktuelle Gerät bekommt eine neue Sitzung.

## Foto-Speicher
Bilder liegen nicht in der Datenbank, sondern in einem privaten Bucket von Neon Object Storage (ADR-9). In der Datenbank steht nur der Schlüssel (`photo_key`, `avatar_key`).

- **Upload:** `PUT /api/entries/:date/photo` (Tagesfoto, nur heute) und `PUT /api/account/avatar` (Profilbild), jeweils als Multipart-Feld `photo`, höchstens 10 MB. `DELETE` auf dieselben Pfade entfernt das Bild.
- **Verarbeitung:** Das Backend dreht das Bild nach der Kamera-Ausrichtung, verkleinert es (Tagesfoto höchstens 1600 px, Profilbild 400 × 400 px quadratisch) und speichert es als JPEG. Dabei fallen alle Metadaten weg, auch der GPS-Standort. Andere Dateien als Bilder ergeben `400` (`UNSUPPORTED_IMAGE`).
- **Rahmen und DAY-Label (Wireframe 9b):** Das Backend zeichnet in jedes neue Tagesfoto einen 3-px-Rahmen in Akzentfarbe und unten rechts das Label „DAY n“ (Maße aus dem Wireframe, bezogen auf 392 px Bildhöhe, skaliert mit der längeren Bildkante). Das Label ist immer gleich breit: „DAY“ steht immer an derselben Stelle, die Ziffern sitzen linksbündig in drei gleich breiten Plätzen (Platz bis DAY 999, Wireframe 9c). Weil libvips Text auf die sichtbaren Pixel zuschneidet und Tabellenziffern (`tnum`) ignoriert, setzt das Backend jede Ziffer einzeln in ihren Platz. Die DAY-Nummer kommt aus dem Backend, nicht vom Client. Der Schriftzug nutzt die mitgelieferte Schrift `backend/assets/fonts/Inter-Bold.ttf` (SIL Open Font License) über eine eigene `fonts.conf`, damit Fontconfig keine Systemschriften durchsucht (sonst mehrere Sekunden beim ersten Bild). Das Frontend zeigt vor dem Speichern dieselbe Vorschau per CSS und Fotos immer vollständig, ohne Zuschnitt. Fotos von vor dieser Änderung bleiben ohne Rahmen (ADR-12).
- **Im Browser:** Das Frontend verkleinert Fotos vor dem Upload (Canvas, JPEG), damit Handyfotos auch mobil schnell hochgehen. iPhones liefern HEIC-Fotos über die Dateiauswahl bereits als JPEG.
- **Schlüssel:** `users/<user-id>/daily/<datum>-<uuid>.jpg` und `users/<user-id>/avatar/<uuid>.jpg`. Jeder Upload bekommt einen neuen Schlüssel, die alte Datei wird danach gelöscht.
- **Auslieferung:** Nur über zeitlich begrenzte, signierte Links (Standard 1 Stunde), die die API mitliefert (`photoUrl`, `avatarUrl`). Das Tagesfoto bekommt nur die Person selbst; das Profilbild sehen auch andere in Suche und Freundesliste.
- **Slideshow und Video (F16):** `GET /api/entries/photos` liefert alle Tagesfotos seit DAY 1 als `{ dayNumber, url }` mit signierten Links, nur für die Person selbst. Das Frontend lädt beim Abspielen höchstens 5 Fotos voraus und jedes Foto nur einmal pro App-Sitzung (im Arbeitsspeicher; Abmelden und Tracker-Reset leeren ihn). Das Video entsteht auf dem Gerät: 1080 × 1920, H.264, 24 Bilder pro Sekunde, 12 pro Foto. Die Bibliothek dafür (Mediabunny) wird erst beim Erstellen geladen. Auf Handys öffnet sich das Teilen-Menü, am Rechner startet ein Download.
- **Ohne Konfiguration:** Fehlen die `STORAGE_*`-Variablen, läuft die App trotzdem; Uploads antworten mit `503` (`STORAGE_DISABLED`).

## Architekturentscheidungen (ADR-Log)
| # | Entscheidung | Datum | Begründung |
|---|---|---|---|
| ADR-1 | Backend mit NestJS (TypeScript) | 2026-12-21 | Eine Sprache für Frontend und Backend; strukturierte, modulare Architektur (Module, DI); Open Source und kostenlos |
| ADR-2 | Feste Tagesfelder statt frei konfigurierbarer Habits | 2026-12-21 | Die 5 Aufgaben sind fest vorgegeben; ein Eintrag pro Tag ist einfacher, typsicher und leicht auszuwerten |
| ADR-3 | Tagessperre wird im Backend erzwungen | 2026-12-21 | Nachträgliches Bearbeiten ist nicht erlaubt; nur das Backend kann das verlässlich prüfen |
| ADR-4 | Prisma 7 (stabil) statt Prisma 8 | 2026-12-21 | `prisma@latest` zeigt auf eine Vorabversion (8.0 RC); für ein stabiles Projekt wird die letzte stabile Version 7.10.1 fest gepinnt |
| ADR-5 | Kostenloses Hosting: Vercel, Render Free, Neon Free | 2026-12-21 | Alles dauerhaft kostenlos. Render Free schläft nach ~15 Min.: ein geplanter Job ruft `/health` regelmäßig auf (seit ADR-14 extern), und das Frontend weckt das Backend beim Öffnen. `/health` greift bewusst nicht auf die DB zu, damit Neon schlafen darf. Upgrade auf bezahlten Plan ohne Code-Änderung möglich. Fotos über eine Speicher-Schnittstelle, damit der Anbieter austauschbar bleibt |
| ADR-6 | Entwicklung ohne Pflicht zu Docker | 2026-12-21 | Auf dem Entwicklungsrechner gibt es keine Admin-Rechte und Docker Desktop ist lizenzrechtlich unklar. Entwicklung gegen eine Neon-Dev-Datenbank; `docker-compose.yml` bleibt als Option für andere Rechner. CI testet Migrationen gegen echtes Postgres |
| ADR-7 | Eigene Auth mit JWT + Refresh-Token-Cookie statt Auth-Dienst | 2026-12-21 | Registrierung per Einladungscode und Rollen sind einfach selbst umzusetzen; kein externer Dienst und keine Kosten. Das Access-Token liegt nur im Speicher, das Refresh-Token als httpOnly-Cookie (`SameSite=Lax`, in Produktion `Secure`; siehe ADR-10) |
| ADR-8 | E2E-Tests mit Datenbank nur gegen Wegwerf-Datenbank | 2026-12-21 | Die Tests leeren alle Tabellen. Sie laufen in der CI gegen einen Postgres-Container; lokal nur, wenn `TEST_DATABASE_URL` gesetzt ist und auf ein eigenes Schema zeigt. Die Neon-Datenbank wird nie dafür benutzt |
| ADR-9 | Fotos in Neon Object Storage | 2026-12-21 | Der Speicher gehört zum bestehenden Neon-Projekt (gleiche Region eu-central-1, kein weiteres Konto, kostenloses Kontingent). Er spricht die S3-API; der Code nutzt das AWS SDK hinter der Schnittstelle `PhotoStorage`, damit ein Wechsel zu R2 oder Supabase nur eine neue Implementierung braucht. Privater Bucket, signierte Links statt öffentlicher URLs, weil Tagesfotos privat sind |
| ADR-10 | API unter der Frontend-Domain (Vercel-Rewrite) | 2026-12-21 | Vercel leitet `/api/*` und `/health` an das Backend auf Render weiter. So ist das Refresh-Cookie ein First-Party-Cookie: Safari und Chrome blockieren Cookies fremder Domains zunehmend, ein Cookie von `onrender.com` auf `vercel.app` würde Nutzer:innen ständig abmelden. Nebeneffekte: kein CORS in Produktion, `SameSite=Lax` reicht. Weil alle Anfragen über Proxys kommen, nutzt das Backend mit `TRUST_PROXY=true` die IP aus `X-Forwarded-For` für die Rate-Limits. Lokal macht der Vite-Proxy dasselbe. Fotos verkleinert das Frontend vor dem Upload, damit sie sicher unter den Größengrenzen von Vercel bleiben |
| ADR-11 | Tracker-Reset über eigene Spalte `tracker_reset_at` | 2026-12-21 | Nach einem Reset soll DAY 1 der Reset-Tag sein. `created_at` zu überschreiben würde das Registrierungsdatum verfälschen. Eine nullable Spalte braucht keine Datenübernahme (null = ab Registrierung zählen), und bestehende Accounts und Tests bleiben unverändert. Die alten Einträge werden gelöscht statt nur ausgeblendet, weil die Nutzer:in ausdrücklich alles löschen will und Fotos sonst ungenutzt Speicher belegen |
| ADR-12 | Rahmen und DAY-Label werden im Backend ins Tagesfoto gezeichnet | 2026-12-21 | Das gespeicherte Foto soll genau so aussehen wie die Vorschau, auch außerhalb der App (z. B. für eine spätere Zeitraffer-Funktion). Im Backend ist die DAY-Nummer verlässlich (der Client könnte sie fälschen), und der Rahmen kommt auch dann, wenn der Browser das Bild nicht vorverkleinern kann. Die Schrift liegt im Repo, weil auf Render nicht sicher ist, welche Schriften installiert sind |
| ADR-13 | Sofortstart mit den zuletzt geladenen Daten | 2026-12-22 | Schläft das Backend, dauerte der Start rund 30 Sekunden mit leerem Bildschirm. Das Frontend merkt sich Profil, Tagesliste und Kalender im `localStorage`, zeigt sie sofort und aktualisiert sie, sobald die Sitzung steht. Anfragen (auch Speichern) warten so lange, statt fehlzuschlagen. Am neuen Tag beginnt die Liste leer mit der nächsten DAY-Nummer; ein Kalender von gestern wird nicht gezeigt. Das ist reine Anzeige, geprüft wird weiter im Backend. Nicht gespeichert werden Tokens, signierte Foto-Links und Daten von Freund:innen. Beim Abmelden, bei abgelaufener Sitzung und beim Löschen des Accounts wird alles entfernt. Kein Service Worker und keine weitere Bibliothek, weil die App für echten Offline-Betrieb nicht gedacht ist |
| ADR-14 | Weckruf über cron-job.org statt GitHub Actions | 2026-12-22 | GitHub führt geplante Workflows bei hoher Last verspätet oder gar nicht aus: Statt alle 10 Minuten lief der Job nur 3-mal in rund 11 Stunden, das Backend schlief also meistens. cron-job.org ist kostenlos, hält den Takt und meldet Fehler. Der Dienst ruft nur das öffentliche `/health` auf und bekommt keine Zugangsdaten oder Nutzerdaten. Nachteil: Der Job liegt außerhalb des Repos und ist deshalb in DEPLOYMENT.md beschrieben. Fällt er aus, überbrückt der Sofortstart (ADR-13) die Wartezeit |
| ADR-15 | Eigene Habits neben den festen Feldern, Auswahl mit Startdatum | 2026-12-23 | Löst ADR-2 teilweise ab. Die eingebauten Habits behalten ihre Spalten, weil Foto, Gewicht und Sport eigene Eingaben und Auswertungen haben; eigene Habits brauchen nur eine Zahl und bekommen eine Tabelle. So ist die Migration rein additiv: keine Datenübernahme, und die alte Version läuft während des Deploys weiter. Die Auswahl steht mit Startdatum in einer eigenen Tabelle, damit vergangene Tage ihre damaligen 5 Habits zeigen. Beim Abwählen werden Werte wirklich gelöscht; `cleared_habits` merkt sich nur, dass das Habit erledigt war, damit sich der Kalender nicht rückwirkend ändert. Tagesfotos sind ausgenommen, weil sie für die geplante Slideshow gebraucht werden. Nachteil: Die Liste der Habits hat keinen Fremdschlüssel; das Backend prüft sie beim Speichern |
| ADR-16 | Slideshow-Video entsteht auf dem Gerät | 2026-12-23 | Ein Video im Backend bräuchte viel Rechenzeit (Render Free) und zusätzlichen Speicher; auf dem Gerät kostet es beides nicht, und die Fotos gehen an keinen weiteren Dienst. Der Browser kodiert mit WebCodecs, Mediabunny (MPL-2.0) schreibt die MP4-Datei. Der Engpass ist der Datenverkehr: Neon Free erlaubt 5 GB im Monat, geteilt mit der Datenbank, und hält sie bei Überschreitung bis zum Monatswechsel an. Deshalb wird jedes Foto nur einmal pro Sitzung geladen und fürs Video wiederverwendet. Reicht das nicht mehr, wären kleinere Vorschaubilder der nächste Schritt. Nachteil: Ältere Browser ohne WebCodecs können kein Video erstellen und zeigen eine Meldung |

> Hinweis zu ADR-2: Eigene Habits kamen nach dem MVP dazu, siehe ADR-15.
