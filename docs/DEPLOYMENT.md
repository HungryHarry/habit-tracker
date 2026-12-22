# Deployment

> Stand: 2026-12-21. Alles läuft in den kostenlosen Plänen (ADR-5).

```
Browser ──► Vercel (Frontend, habit-tracker-….vercel.app)
               │  /api/*, /health  (Rewrite, ADR-10)
               ▼
            Render (Backend, habit-tracker-api-g4hb.onrender.com) ──► Neon (Postgres + Fotos)
               ▲
GitHub Actions: ruft alle 10 Minuten /health auf (hält Render wach)
```

## Was im Repo vorbereitet ist

| Datei | Zweck |
|---|---|
| [`render.yaml`](../render.yaml) | Render-Blueprint: Backend-Dienst, Build, Start, Migrationen, Umgebungsvariablen |
| [`frontend/vercel.json`](../frontend/vercel.json) | Weiterleitung von `/api` und `/health` zum Backend, alle anderen Pfade auf die React-App |
| [`.github/workflows/keep-alive.yml`](../.github/workflows/keep-alive.yml) | Weck-Job; läuft erst, wenn die Repo-Variable `BACKEND_URL` gesetzt ist |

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

GitHub → Repo → **Settings → Secrets and variables → Actions → Variables** → neue Variable `BACKEND_URL` mit der Render-Adresse (ohne `/` am Ende). Ab dann ruft der Job alle 10 Minuten `/health` auf.

Hinweise:
- GitHub führt geplante Jobs unzuverlässig aus: In der Nacht vom 21. auf den 22.12.2026 lief der Job nur 3-mal in rund 11 Stunden statt alle 10 Minuten, das Backend schlief also meistens. Der Job allein hält Render nicht wach.
- Zuverlässiger und ebenfalls kostenlos ist ein externer Cron-Dienst, z. B. [cron-job.org](https://cron-job.org): neuer Cronjob auf `https://<render-adresse>/health`, alle 10 Minuten, Benachrichtigung bei Fehlern an. Ein einzelner Fehlschlag beim ersten Aufruf ist normal, weil der Dienst nach 30 Sekunden abbricht und Render zum Aufwachen länger brauchen kann.
- In Repos ohne Aktivität deaktiviert GitHub geplante Jobs nach 60 Tagen. Dann im Reiter **Actions** wieder aktivieren.
- Render Free hat 750 Stunden pro Monat; ein dauerhaft wacher Dienst braucht höchstens 744.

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

## Laufender Betrieb

- **Deploy:** Jeder Merge nach `main` deployt Backend (Render) und Frontend (Vercel) automatisch.
- **Logs:** Render-Dashboard → Dienst → Logs.
- **Speicher und Datenbank:** Neon Console → Projekt `super-surf-34419661` → Overview.
