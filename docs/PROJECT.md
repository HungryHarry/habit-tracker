# Projektbeschreibung: Vanarun

> Status: **v1.2**: MVP-Umfang abgestimmt, Freunde-Sicht und Suche nach Wireframe-Review präzisiert, Akzentfarbe Violett (2026-12-21).

## Vision
Eine minimalistische Web-App, in der Nutzer:innen jeden Tag ihre **5 Habits** abhaken: von Haus aus lesen, Foto, Gewicht, Sport und Mobility, auf Wunsch auch eigene. Ein Tag gilt als geschafft, wenn alle 5 erledigt sind. Am nächsten Tag geht es von vorne los.

Das Projekt dient zugleich als Portfolio-Projekt: komplett selbst umgesetzt, KI-gestützt (Claude Code), nach professionellen Webentwicklungs-Standards (getrenntes Frontend/Backend, Tests, CI/CD, Deployment).

## Zielgruppe
Ich selbst und mein Freundeskreis. Registrieren kann sich nur, wer einen **Einladungscode** vom Admin (mir) hat. Jede Person hat einen eigenen Account. Mit anderen Nutzer:innen kann man sich verbinden und sieht dann, welche Aufgaben sie heute erledigt haben.

## Ablauf (MVP)
1. **Login-Hürde:** Ohne Account kein Zugang. Neue Nutzer:innen registrieren sich mit Einladungscode, E-Mail, Passwort und einem eindeutigen Nutzernamen (4–20 Zeichen). Bestehende melden sich an.
2. **Startseite = heutige To-do-Liste:** Direkt nach dem Login sieht man die 5 Aufgaben des heutigen Tages.
3. **Aufgaben abhaken:** Jede Aufgabe wird mit einer kurzen Angabe abgehakt (siehe unten). Am selben Tag kann man Einträge noch korrigieren oder zurücknehmen.
4. **Tag geschafft:** Sind alle 5 Aufgaben erledigt, ist der Tag als „geschafft“ markiert.
5. **Tagesende um Mitternacht:** Der Tag wird gesperrt. Danach kann nichts mehr nachgetragen oder geändert werden.
6. **Neuer Tag:** Dieselben 5 Aufgaben stehen wieder offen da.
7. **Freunde:** Über den Nutzernamen verbindet man sich mit anderen. In der Freunde-Ansicht sieht man, wie viele Aufgaben sie heute erledigt haben (z. B. 3/5), und per Antippen, welche.

## Die 5 täglichen Aufgaben
| # | Aufgabe | Angabe beim Abhaken | Pflichtfelder |
|---|---|---|---|
| T1 | 📖 Lesen | Anzahl gelesener Seiten | Seiten (Zahl > 0) |
| T2 | 📸 Tagesfoto | Foto von sich selbst hochladen; gespeichert mit violettem Rahmen und „DAY n“ unten rechts | Bild (JPG/PNG/WebP; HEIC vom iPhone kommt als JPEG an) |
| T3 | ⚖️ Gewicht | Heutiges Gewicht; ab dem zweiten Mal mit dem zuletzt eingetragenen Wert vorbelegt und mit + und − in Schritten von 0,1 kg änderbar | kg (Kommazahl) |
| T4 | 🏃 Sport | Sportart und Dauer | Sportart (Text), Minuten (Zahl > 0) |
| T5 | 🧘 Stretching / Mobility | Dauer | Minuten (Zahl > 0) |

Diese 5 sind für alle voreingestellt. Seit F14/F15 lassen sie sich gegen eigene Habits tauschen; es bleiben immer genau 5.

## MVP-Features
| # | Feature | Beschreibung |
|---|---|---|
| F1 | Registrierung & Login | Registrierung nur mit Einladungscode, inkl. eindeutigem Nutzernamen; Login mit E-Mail + Passwort, Logout |
| F2 | Heutige To-do-Liste | Die 5 Aufgaben des Tages mit Status offen/erledigt |
| F3 | Aufgabe abhaken & korrigieren | Pro Aufgabe die passende Eingabe (Zahl, Text, Foto-Upload); am selben Tag änder- und rücknehmbar |
| F4 | Tagesstatus | Fortschritt (z. B. 3/5) und „Tag geschafft“, wenn alle 5 erledigt sind. Dann regnet es einmal Konfetti; über den Knopf im Banner geht das beliebig oft, und bei jedem 7. Antippen fliegt ein Einhorn über den Bildschirm |
| F5 | Tagessperre & Reset | Um Mitternacht wird der Tag gesperrt (kein Nachtragen/Bearbeiten); der neue Tag startet mit 5 offenen Aufgaben |
| F6 | Freunde suchen & verbinden | Suche nach Nutzername: genauer Treffer oben (mit Profilbild), ähnliche Treffer (Name enthält den Suchbegriff) darunter; Anfrage schicken, annehmen oder ablehnen |
| F7 | Freunde-Fortschritt | Übersicht der Freund:innen mit der Anzahl erledigter Aufgaben (z. B. 3/5, „geschafft“ bei 5/5). Antippen öffnet die Details (F21). Ein Profilbild lässt sich antippen und groß ansehen |
| F8 | Einladungscodes (Admin) | Nur der Admin kann Einladungscodes erzeugen und einsehen; in der App unter Account → Einladungscode, mit Kopieren-Knopf |
| F9 | Account-Bereich | Eigener Tab in der unteren Navigation: Profilbild hochladen, Passwort ändern, abmelden, Account löschen (mit Passwort-Bestätigung, löscht alle Daten endgültig) |
| F10 | Vergangene Tage | Jeder Tag seit der Registrierung trägt ein Label „TAG 1“, „TAG 2“ …; der heutige zusätzlich „Heute“. Mit den Pfeilen, durch Wischen (nach rechts: Tag davor, nach links: Tag danach) oder über den Kalender lassen sich vergangene Tage ansehen, nur lesend (Tagesfoto antippen zeigt es). Oben steht in einer kompakten Karte, wie der Tag lief: „Tag geschafft!“, „Tag teilweise geschafft“ oder „Tag nicht getrackt“. Unter der Liste führt „zurück zu Heute“ direkt zum heutigen Tag |
| F11 | Stats | Eigener Tab mit Monatskalender seit der Registrierung: geschafft (alle 5), teilweise (1–4), nichts. Darunter eine Statusleiste mit den Anteilen perfekter (alle 5), guter (1–4) und verpasster Tage und der Marke „Habit-Tipping Point“ bei 80 %. Der Text hängt davon ab, ob perfekte Tage allein über 80 % liegen, nur perfekte und gute zusammen oder keins von beidem (genau 80 % zählt nicht als darüber). Gezählt werden abgeschlossene Tage, heute erst, sobald alles geschafft ist. Darunter die Kategorien (F17) |
| F12 | Tracker zurücksetzen | Account → Gefahrenzone → „Habit-Tracker zurücksetzen“ startet nach Bestätigung eine neue Serie: Alle Einträge (auch heute) und Tagesfotos werden endgültig gelöscht, heute wird TAG 1 und der Stats-Kalender beginnt neu. Profilbild, Freundschaften und Account bleiben |
| F13 | Freund entfernen | Symbol neben jeder Person in der Freundesliste; nach Bestätigung endet die Freundschaft für beide Seiten, und beide verschwinden aus der Liste der anderen Person. Wer wieder befreundet sein will, fragt neu an |
| F14 | Five Habits auswählen | Account → „Five Habits“: genau 5 Habits auswählen, aus den 5 eingebauten und den eigenen. Die neue Auswahl gilt sofort ab heute. Eine Warnung nennt vorher die abgewählten Habits, denn deren Werte werden endgültig gelöscht, auch der Eintrag von heute. Vergangene Tage bleiben im Kalender so geschafft, wie sie waren, und zeigen dort „erledigt“ ohne Wert. Tagesfotos bleiben erhalten |
| F15 | Eigene Habits | Bis zu 5 eigene Habits mit Name und Einheit (Minuten, kg, Stück, km, Schritte oder benutzerdefiniert). Löschen geht nur, solange das Habit nicht ausgewählt ist. Eigene Habits zählen im Kalender und für Freund:innen wie alle anderen und haben eine eigene Karte in den Stats (F17). Ihr Icon ist vorerst immer die Zielscheibe |
| F16 | Tagesfoto-Slideshow | Stats → Karte „Tagesfoto“ mit der Anzahl der Fotos seit TAG 1; ohne Foto keine Karte. Antippen spielt alle Fotos nacheinander ab, 0,5 Sekunden pro Bild, mit Pause, Vor und Zurück. „Video herunterladen“ erstellt daraus ein MP4 im Hochformat 9:16, auf dem Handy zum Sichern oder Teilen. Fotos werden nie zugeschnitten. Fotos bleiben auch dabei, wenn das Habit „Tagesfoto“ inzwischen abgewählt ist |
| F17 | Stats je Kategorie | Stats → „Kategorien“: eine Karte pro Habit mit der Summe seit TAG 1 (z. B. „77 Seiten“). Antippen klappt ein Diagramm auf, das die Werte bis heute zusammenzählt; anfangs sind alle zu. Gewicht zeigt stattdessen den Verlauf: Veränderung seit dem ersten Eintrag (mit dessen Tag, falls es an TAG 1 keinen gibt), Startwert und aktueller Wert, bei nur einem Eintrag einen Punkt. Eigene Habits in kg zeigen ebenfalls den Verlauf, aber neutral als „+2,5 kg“. Das Tagesfoto hat kein Diagramm, sondern die Slideshow (F16). Ohne Eintrag gibt es keine Karte; mit dem Abwählen eines Habits verschwindet sie, weil seine Werte gelöscht werden (außer beim Tagesfoto) |
| F18 | Push-Benachrichtigungen | Account → „Benachrichtigungen“: drei Schalter, anfangs alle aus. „Wakeup Call“ begrüßt morgens mit dem TAG, der „Abendreminder“ nennt die noch offenen Habits; beide kommen zur selbst gewählten vollen Stunde (5–11 bzw. 17–23 Uhr, vorausgewählt 7 und 20 Uhr) und nur, solange noch Habits offen sind. „Freundesanfragen“ meldet neue Anfragen sofort. Antippen öffnet Heute bzw. Freunde. Schalter und Uhrzeiten gelten pro Gerät; Abmelden beendet die Nachrichten auf dem Gerät. Sind Push-Nachrichten nicht möglich (auf dem iPhone nur als Homescreen-App ab iOS 16.4, oder Mitteilungen gesperrt), erklärt ein Hinweis, was zu tun ist |
| F19 | Dark Mode | Account → Schalter „Dark Mode“, anfangs aus. Die Wahl wird am Account gespeichert und gilt auf allen Geräten. Beim Umschalten breitet sich die neue Ansicht wie ein Tintenklecks vom Schalter aus; wer im System weniger Bewegung eingestellt hat, sieht einen direkten Wechsel. |
| F20 | Aktiver Tab | In der unteren Navigation liegt hinter dem aktiven Tab eine violette Blase. Beim Wechsel gleitet sie elastisch zum neuen Tab; mit „Bewegung reduzieren“ springt sie direkt dorthin |
| F21 | Freunde-Details | Antippen einer Person in der Freundesliste zeigt ihren heutigen Tag, nur lesend: wie viele Aufgaben geschafft sind und die 5 Habits mit ihren Werten (z. B. „25 Seiten“, auch Gewicht und eigene Habits) oder „Noch offen“. Beim Tagesfoto steht nur „Hochgeladen“; das Foto selbst bleibt privat. Vergangene Tage sind nicht sichtbar. Ein Hinweis unter der Freundesliste sagt, was Freund:innen sehen |

## Später (nach dem MVP)
Offene Ideen und User Stories sammelt der Inhaber in der Übersicht [Habit-Tracker: Ideen und offene User Stories](https://claude.ai/artifact/MCmi4f2ncXJMECK74PQb3N) (nicht öffentlich). Beschlossene Features kommen von dort in dieses Dokument, gebaute ins [Changelog](CHANGELOG.md).

## User Stories (MVP)
- **US1:** Als neue:r Nutzer:in möchte ich einen Account anlegen, damit meine Einträge gespeichert werden.
- **US2:** Als Nutzer:in möchte ich direkt nach dem Login meine 5 Aufgaben für heute sehen.
- **US3:** Als Nutzer:in möchte ich „Lesen“ abhaken und dabei die Anzahl der Seiten angeben.
- **US4:** Als Nutzer:in möchte ich ein Foto von mir hochladen, um die Aufgabe „Tagesfoto“ zu erledigen.
- **US5:** Als Nutzer:in möchte ich mein Gewicht in kg eintragen.
- **US6:** Als Nutzer:in möchte ich Sport mit Sportart und Dauer eintragen.
- **US7:** Als Nutzer:in möchte ich Stretching/Mobility mit Dauer eintragen.
- **US8:** Als Nutzer:in möchte ich sehen, dass mein Tag geschafft ist, sobald alle Aufgaben erledigt sind
- **US9:** Als Nutzer:in möchte ich einen heutigen Eintrag korrigieren können, falls ich mich vertippt habe.
- **US10:** Als Nutzer:in möchte ich, dass vergangene Tage gesperrt sind, damit niemand nachträglich schummeln kann.
- **US11:** Als eingeladene Person möchte ich mich mit meinem Einladungscode und einem eindeutigen Nutzernamen registrieren.
- **US12:** Als Nutzer:in möchte ich nach einem Nutzernamen suchen und sehe den genauen Treffer oben sowie ähnliche Namen darunter, um der richtigen Person eine Anfrage zu schicken.
- **US13:** Als Nutzer:in möchte ich sehen, wie viele Aufgaben meine Freund:innen heute erledigt haben.
- **US14:** Als Admin möchte ich Einladungscodes erzeugen, um Freund:innen einzuladen.
- **US15:** Als Nutzer:in möchte ich ein Profilbild hochladen, damit mich Freund:innen bei der Suche erkennen.
- **US16:** Als Nutzer:in möchte ich mein Passwort ändern können.
- **US17:** Als Nutzer:in möchte ich meinen Account inklusive aller Daten löschen können.
- **US18:** Als Nutzer:in möchte ich vergangene Tage seit meiner Registrierung ansehen, um zu sehen, was ich an TAG 1, TAG 2 … geschafft habe.
- **US19:** Als Nutzer:in möchte ich in einem Kalender sehen, an welchen Tagen ich alle Aufgaben geschafft habe.
- **US20:** Als Nutzer:in möchte ich meinen Tracker zurücksetzen, um nach einer Pause mit einer neuen Serie bei TAG 1 neu anzufangen.
- **US21:** Als Nutzer:in möchte ich Freund:innen wieder entfernen, damit wir unseren Fortschritt gegenseitig nicht mehr sehen.
- **US22:** Als Nutzer:in möchte ich aus mehreren Habits meine 5 auswählen, die ich jeden Tag absolvieren möchte.
- **US23:** Als Nutzer:in möchte ich eigene Habits mit passender Einheit anlegen und wieder löschen.
- **US24:** Als Nutzer:in möchte ich meine Tagesfotos nacheinander ansehen und als Video sichern oder teilen, um meinen Fortschritt zu sehen.
- **US25:** Als Nutzer:in möchte ich für jede Kategorie sehen, wie viel ich seit TAG 1 geschafft habe, z. B. wie viele Seiten ich gelesen habe.
- **US26:** Als Nutzer:in möchte ich zu selbst gewählten Zeiten an meine offenen Habits erinnert werden und von neuen Freundesanfragen erfahren, ohne die App zu öffnen.
- **US27:** Als Nutzer:in möchte ich die App in dunklen Farben nutzen, und die Einstellung soll auf allen meinen Geräten gelten.
- **US28:** Als Nutzer:in möchte ich durch die Tage wischen, ohne von großen Design-Unterschieden überrascht zu werden.
- **US29:** Als Nutzer:in möchte ich die Profilbilder meiner Freund:innen vergrößern, um sie besser zu erkennen.
- **US30:** Als Nutzer:in möchte ich mit Konfetti gefeiert werden, wenn ich einen Tag komplett geschafft habe.
- **US31:** Als Nutzer:in möchte ich in der Navigation sofort sehen, auf welcher Seite ich bin, und Freude am Wechseln haben.
- **US32:** Als Nutzer:in möchte ich sehen, welche Aufgaben meine Freund:innen heute erledigt haben.

## Design-Richtung
Minimalistisch, ohne weitere Vorgaben. Das Design erarbeiten wir gemeinsam. Mobile-first, weil die App vor allem am Handy genutzt wird (Foto-Upload!).

Stand der Wireframes: helle Flächen, dunkle Schrift, eine Akzentfarbe **Violett** (`#9400D3`) für Hauptbuttons, Fortschritt und erledigte Aufgaben. Der Login sitzt im unteren Bereich des Bildschirms, gut mit dem Daumen erreichbar.

## Offene Fragen
1. ~~Zielgruppe~~ → entschieden: ich und mein Freundeskreis, jede Person mit eigenem Account.
2. ~~Frequenz~~ → entschieden: immer 5 Habits pro Tag; welche, ist seit F14 wählbar.
3. ~~Backend-Sprache~~ → entschieden: NestJS (TypeScript), siehe ADR-1 in [ARCHITECTURE.md](ARCHITECTURE.md)
4. ~~Registrierung~~ → entschieden: nur mit Einladungscode.
5. ~~Nachtragen und Korrigieren~~ → entschieden: nur am selben Tag; ab Mitternacht gesperrt.
6. ~~Streak und Verlauf~~ → entschieden: Streak nicht im MVP; Verlauf (vergangene Tage, Kalender) kam nach dem MVP als F10/F11.
7. ~~Foto-Sichtbarkeit~~ → entschieden: Fotos sieht nur die Person selbst (auch in der Slideshow, F16).
8. ~~Einladungscodes~~ → entschieden: erzeugt nur der Admin. Annahme: jeder Code gilt einmal.
9. ~~Was sehen Freund:innen?~~ → entschieden: in der Liste die Anzahl erledigter Aufgaben, per Antippen die heutigen Habits mit Werten (seit F21; vorher nur die Anzahl). Nie Fotos, nie vergangene Tage.
10. ~~Verbinden~~ → entschieden: über einen eindeutigen Nutzernamen, der bei der Registrierung gewählt wird.
11. ~~Profilbild~~ → entschieden: Upload im MVP, im Account-Bereich. Ohne Bild wird die Initiale gezeigt.
12. ~~Suchregeln~~ → entschieden: Suche ab 3 Zeichen, Groß-/Kleinschreibung egal. Nutzernamen sind 4–20 Zeichen lang.
