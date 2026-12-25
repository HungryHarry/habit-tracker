# Changelog

Was bisher gebaut wurde, nach Pull Requests. Details stehen jeweils im PR auf GitHub, Regeln und Entscheidungen in [ARCHITECTURE.md](ARCHITECTURE.md).

## MVP (21.12.2026)

| PR | Inhalt |
|----|--------|
| #1 | Konzept: Freunde-Sicht, Nutzersuche und Account-Bereich in PROJECT.md festgelegt |
| #2 | Projekt-Setup: React/Vite-Frontend, NestJS-Backend, Prisma + Postgres, CI mit GitHub Actions |
| #3 | Registrierung nur mit Einladungscode, Login, JWT + rotierendes Refresh-Cookie, Admin- und Einladungs-Skripte |
| #4 | Tagesliste mit den 5 Aufgaben, Tagessperre um Mitternacht (Europe/Berlin), untere Navigation |
| #5 | Freunde: Suche ab 3 Zeichen, Anfragen, Freund:innen sehen nur „3/5“ |
| #6 | Account: Passwort ändern (andere Geräte werden abgemeldet), abmelden, Account löschen mit Passwort |
| #7 | Tagesfoto und Profilbild über Neon Object Storage, Bilder werden verkleinert und ohne Metadaten gespeichert (ADR-9) |
| #8 | Deployment: Vercel (Frontend), Render (Backend), API unter der Frontend-Domain (ADR-10), Weck-Job |

## Nach dem MVP (21.12.2026)

| PR | Inhalt |
|----|--------|
| #9 | Vercel-Weiterleitung auf die echte Render-Adresse (`habit-tracker-api-g4hb`) |
| #10 | Homescreen-App (PWA): Manifest, App-Icon, Vollbild ohne Safari-Leisten, Safe-Area-Abstände |
| #11 | Admins erzeugen Einladungscodes in der App (Account → Einladungscode) mit Kopieren-Knopf |
| #12 | Vergangene Tage: „DAY 1“ ab Registrierung, „Heute“-Label, Pfeile, Lese-Ansicht mit Foto; neuer Tab „Stats“ mit Kalender und Zählern (F10, F11) |
| #13 | Kein Logout mehr bei Deploys: Serverfehler werden wiederholt statt abzumelden; 60 s Schonfrist bei Refresh-Wiederverwendung |
| #14 | Projektwissen in CLAUDE.md und dieses Changelog |
| #15 | Tracker zurücksetzen: neue Serie ab DAY 1, alle Einträge und Tagesfotos werden gelöscht (F12, ADR-11) |
| #16 | Untere Navigation: Inhalt verschwindet nicht mehr dahinter; auf dem iPhone sitzt die Leiste tiefer (weniger Leerraum unter den Tabs) |
| #17 | Tagesfoto mit Rahmen und „DAY n“-Label, im Backend ins Bild gezeichnet; Fotos werden immer vollständig angezeigt (Wireframes 9/9b, ADR-12) |
| #18 | Tagesfoto-Sheet: Buttons werden nicht mehr gestaucht (Sheet scrollt stattdessen), Vorschau höchstens 40 % der Bildschirmhöhe |
| #19 | Sofortstart: Die App zeigt beim Öffnen sofort die zuletzt geladenen Daten, während das Backend aufwacht (ADR-13); Anleitung für einen zuverlässigen Weckruf |
| #20 | Stats: Statusleiste mit „Habit-Tipping Point“ bei 80 % statt der drei Zähler; der Text richtet sich nach dem Anteil perfekter und guter Tage, eine Erklärung lässt sich aufklappen (Wireframes 12b–12d) |
| #21 | Stats: Karte „Gewicht“ mit Verlauf, Startwert, aktuellem Wert und Veränderung; die Werte kommen aus der Tagesaufgabe und werden mit dem Kalender geladen (Wireframes 12b–12d) |
| #22 | Gewicht eintragen: Das Feld startet mit dem zuletzt eingetragenen Gewicht, + und − ändern es um 0,1 kg (Wireframe 4b) |
| #23 | Doku: Ideenlisten durch einen Link auf die bearbeitbare Übersicht mit offenen User Stories ersetzt |
| #24 | Weckruf läuft jetzt über cron-job.org; der unzuverlässige GitHub-Actions-Job ist entfernt (ADR-14) |
| #25 | Freunde entfernen: Symbol in der Freundesliste, Bestätigung und Hinweis; die Freundschaft endet für beide Seiten (F13, Wireframes 8/8b) |
| #26 | Zahlenfelder (Seiten, Dauer) lassen sich beim Eintragen ganz leeren; leere Werte und 0 werden beim Speichern mit einer Meldung abgelehnt |
| #27 | Five Habits: unter Account genau 5 Habits auswählen und bis zu 5 eigene mit Einheit anlegen (F14, F15, ADR-15, Wireframes 13–13g) |
| #28 | Tagesfoto-Slideshow in den Stats, auch als Video im Hochformat zum Sichern oder Teilen (F16, ADR-16, Wireframes 10d/10e) |
| #29 | Stats je Kategorie mit aufklappbarem Diagramm, auch für eigene Habits; Gewicht im gleichen Aufbau, neues Waage-Icon, Zielscheibe für eigene Habits (F17, Wireframes 10d/10f) |
| #30 | Neues Logo „Five Habits“ (D4: kursive 5, Blitz als I) als Favicon, Homescreen-Icon und im Login; eigenes Icon mit mehr Rand für Android |
| #31 | Push-Benachrichtigungen: Wakeup Call, Abendreminder und Freundesanfragen, pro Gerät schaltbar mit eigener Uhrzeit (F18, ADR-17); Account-Liste in der Reihenfolge der Wireframes |
| #32 | App heißt jetzt „Vanarun“; neues Logo H8c (Flammen-Monster als U) als Favicon, Homescreen-Icon und Schriftzug im Login. „Five Habits“ bleibt der Name der Habit-Auswahl |
| #33 | Dark Mode: Schalter im Account, am Nutzer gespeichert, mit Tintenklecks-Übergang (F19, ADR-18, Wireframes 11–11c) |
| #34 | „Tag“ statt „Day“ in allen Texten der App und im Wakeup Call; nur der Rahmen der Tagesfotos behält „DAY n“ |
| #35 | Vergangene Tage dezenter: gleiche kompakte Karte für geschaffte, teilweise geschaffte und nicht getrackte Tage; Tag wechseln durch Wischen (F10, Wireframes 3b–3d) |
| #36 | Profilbilder in der Freundesliste antippen, um sie groß zu sehen (F7, Wireframe 8c) |
| #37 | Vergangene Tage: geschaffte Tage im gleichen Layout wie die anderen, Knopf „zurück zu Heute“ unter der Liste (F10, Wireframes 3b–3d) |
| #38 | Konfettiregen, sobald alle 5 Aufgaben erledigt sind, und auf Knopfdruck; bei jedem 7. Antippen fliegt ein Einhorn (F4, Wireframe 7) |
| #39 | Navigation: violette Blase hinter dem aktiven Tab, die beim Wechsel hinübergleitet (F20, Wireframe „Navigation Bubble“) |
| #40 | Freunde-Details: Antippen zeigt die heutigen Habits einer Person mit Werten; Tagesfotos bleiben privat (F21, Wireframes 8d/8e) |
| #41 | Stats: Habit-Score von 0 bis 100 als Tacho statt Statusleiste und Zählern, mit aufklappbarer Erklärung (F11, ADR-19, Wireframes 10–10d) |

## Ideen für später

Siehe [„Später“ in PROJECT.md](PROJECT.md#später-nach-dem-mvp).
