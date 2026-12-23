# Deployment

> Stand: 2026-12-21. Alles läuft in den kostenlosen Plänen (ADR-5).

```
Browser ──► Vercel (Frontend, habit-tracker-….vercel.app)
               │  /api/*, /health  (Rewrite, ADR-10)
               ▼
            Render (Backend, habit-tracker-api-g4hb.onrender.com) ──► Neon (Postgres + Fotos)
               ▲
cron-job.org: ruft alle 10 Minuten /health auf (hält Render wach)
```

## Was im Repo vorbereitet ist

| Datei | Zweck |
|---|---|
| [`render.yaml`](../render.yaml) | Render-Blueprint: Backend-Dienst, Build, Start, Migrationen, Umgebungsvariablen |
| [`frontend/vercel.json`](../frontend/vercel.json) | Weiterleitung von `/api` und `/health` zum Backend, alle anderen Pfade auf die React-App |

Die Datenbank-Migrationen laufen bei jedem Deploy am Ende des Builds (`npm run db:migrate`), weil Render im Free-Plan keine Pre-Deploy-Befehle hat. Schlägt eine Migration fehl, bricht der Build ab und die alte Version läuft weiter.

## Einmalige Einrichtung

### 1. Backend auf Render

1. Bei [render.com](https://render.com) mit GitHub anmelden.
2. **New → Blueprint**, das Repo `habit-tracker` wählen. Render liest `render.yaml`.
3. Render fragt nach den geheimen Werten (`sync: false`). Sie stehen in deiner lokalen `backend/.env`:
   - `DATABASE_URL`
   - `STORAGE_ENDPOINT`, `STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY`

   `JWT_ACCESS_SECRET` erzeugt Render selbst. Er ist damit ein anderer als lokal, das ist gewollt.
4. Nach dem ersten Deploy die Adresse des Dienstes notieren. Ist der Name `habit-tracker-api` frei, lautet sie `https://habit-tracker-api.onrender.com`. Sonst hängt Render ein Kürzel an; dann die Adresse in `frontend/vercel.json` anpassen.
5. Prüfen: `https://<adresse>/health` liefert `{"status":"ok"}`.

### 2. Frontend auf Vercel

1. Bei [vercel.com](https://vercel.com) mit GitHub anmelden (Hobby-Plan).
2. **Add New → Project**, das Repo `habit-tracker` importieren.
3. **Root Directory:** `frontend`. Framework „Vite“ erkennt Vercel selbst.
4. Keine Umgebungsvariablen nötig (`VITE_API_URL` bleibt leer).
5. Deploy. Die Adresse ist `https://<projekt>.vercel.app`.

### 3. Weck-Job

Render Free schaltet den Dienst nach 15 Minuten ohne Anfrage ab. Ein kostenloser Cronjob bei [cron-job.org](https://cron-job.org) hält ihn wach (ADR-14):

1. Konto anlegen, **Create cronjob** wählen.
2. **URL:** `https://<render-adresse>/health`
3. **Zeitplan:** alle 10 Minuten. 15 Minuten sind zu knapp, weil der Dienst dann genau an der Grenze einschläft.
4. Benachrichtigung bei Fehlern einschalten.
5. Prüfen: Unter **History** stehen Läufe mit Status `200 OK`.

Hinweise:
- cron-job.org bricht nach 30 Sekunden ab. Schläft Render gerade, kann ein einzelner Aufruf deshalb fehlschlagen; geweckt wird der Dienst trotzdem.
- Render Free hat 750 Stunden pro Monat und Workspace; ein dauerhaft wacher Dienst braucht höchstens 744. Ein zweiter kostenloser Dienst im selben Workspace passt nicht dazu.

### 4. Erster Account

Lokal (mit der Neon-`DATABASE_URL` in `backend/.env`):

```bash
cd backend
npm run admin:create
npm run invite:create -- <admin-name>
```

Weitere Einladungscodes erzeugst du danach direkt in der App: **Account → Einladungscode** (nur für Admins sichtbar).

Lokale Entwicklung und Produktion nutzen dieselbe Neon-Datenbank (Branch `production`).

### 5. Als App auf dem iPhone

Die App bringt ein Web-App-Manifest und ein Homescreen-Icon mit. In Safari die Produktionsadresse öffnen (ohne Hash, z. B. `habit-tracker-seven-alpha-11.vercel.app`), dann **Teilen → Zum Home-Bildschirm**. Vom Icon gestartet läuft sie im Vollbild ohne Browserleisten. Die Anmeldung muss dort einmal neu erfolgen, weil iOS Homescreen-Apps eigene Cookies gibt.

Ändert sich das App-Icon oder der App-Name, übernimmt iOS das nicht von selbst: Icon vom Home-Bildschirm löschen, die Seite in Safari neu laden und wieder hinzufügen. Die Daten liegen auf dem Server und bleiben erhalten. Danach neu anmelden und die Push-Nachrichten unter Account → Benachrichtigungen wieder einschalten, denn sie gelten pro Installation.

### 6. Push-Nachrichten

1. Schlüssel erzeugen und in `backend/.env` eintragen (Vorlage in `.env.example`):

   ```bash
   cd backend
   npm run push:keys        # VAPID_PUBLIC_KEY und VAPID_PRIVATE_KEY
   openssl rand -hex 32     # CRON_SECRET
   ```

2. Render → Dienst → **Environment**: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (Adresse der App) und `CRON_SECRET` eintragen. Bei einem schon bestehenden Dienst fragt Render neue geheime Werte nicht von selbst ab.
3. Bei cron-job.org einen zweiten Cronjob anlegen:
   - **URL:** `https://<render-adresse>/api/push/reminders`
   - **Zeitplan:** Minute 0 der Stunden 5–11 und 17–23, Zeitzone **Europe/Berlin** (als Crontab: `0 5-11,17-23 * * *`)
   - **Methode:** `POST`, **Header:** `Authorization` = `Bearer <CRON_SECRET>`
   - Benachrichtigung bei Fehlern einschalten.
4. Prüfen: Ein Testlauf antwortet mit `200` und z. B. `{"sent":0,"failed":0}`. `401` heißt: Das Geheimnis stimmt nicht überein.
5. In der App unter **Account → Benachrichtigungen** einschalten (pro Gerät).

Das VAPID-Schlüsselpaar danach nicht mehr ändern: Bestehende Anmeldungen gelten nur für das alte, und jedes Gerät müsste sich einmal ab- und wieder anmelden.

## Laufender Betrieb

- **Deploy:** Jeder Merge nach `main` deployt Backend (Render) und Frontend (Vercel) automatisch.
- **Logs:** Render-Dashboard → Dienst → Logs.
- **Speicher und Datenbank:** Neon Console → Projekt `super-surf-34419661` → Overview.
