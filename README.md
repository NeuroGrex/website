# NeuroGrex Webseite

Quelltext von [neurogrex.de](https://neurogrex.de/). Cloudflare liefert die statischen Dateien ohne Build-Schritt aus. Nur die Skulpturseiten laden je ein lokales JavaScript.

## Aufbau

- `public/` enthält alles, was ausgeliefert wird
- `public/index.html` ist die englische Startseite. `public/de/`, `public/nl/` und `public/fr/` enthalten die drei weiteren Sprachfassungen.
- `public/style.css`, `public/praxis.css`, `public/quality.css` und `public/languages.css` gestalten Seiten und Sprachwahl.
- `public/fonts/` enthält die Schriften Inter und Space Grotesk (SIL Open Font License)
- `public/_headers` setzt die Sicherheits-Header und wird aus `i18n/headers.txt` erzeugt
- `wrangler.jsonc` ist die Konfiguration für Cloudflare Workers

## Sprachen und Seiten pflegen

Englisch ist die Standardsprache unter `/`. Der Globus öffnet die entsprechende Seite auf Deutsch, Englisch, Niederländisch oder Französisch. Die Adresse enthält die Sprachwahl. Cookies, externe Übersetzungsdienste und eine Erkennung der Browsersprache sind nicht nötig. Für fehlerhafte Adressen gibt es je Sprache eine eigene Fehlerseite mit Links zu den vier Startseiten.

| Sprache | Startseite | Praxis und Leitstand | Rose | Schwarmknoten und Nautilus | Artikel zur Qualität |
| --- | --- | --- | --- | --- | --- |
| English | `/` | `/praxis#leitstand` | `/rose` | `/sculptures` | `/quality` |
| Deutsch | `/de/` | `/de/praxis#leitstand` | `/de/rose` | `/de/sculptures` | `/de/quality` |
| Nederlands | `/nl/` | `/nl/praxis#leitstand` | `/nl/rose` | `/nl/sculptures` | `/nl/quality` |
| Français | `/fr/` | `/fr/praxis#leitstand` | `/fr/rose` | `/fr/sculptures` | `/fr/quality` |

Die Texte stehen in `i18n/{en,de,nl,fr}.json`. Für gemeinsame Änderungen die HTML-Vorlagen in `i18n/` bearbeiten. Der deutsche Wortlaut von Impressum und Datenschutzerklärung ist aus jeder Übersetzung verlinkt. Neue Textschlüssel in allen vier Sprachdateien ergänzen.

Die Kontaktadresse für alle Sprachen steht als `CONTACT_EMAIL` in `i18n/render.py`. Die Weiterleitung in Cloudflare Email Routing wird separat verwaltet.

Nach Änderungen die statischen Seiten mit Python ab 3.9 neu erzeugen, prüfen und zusammen mit den Quellen einchecken. Es sind keine zusätzlichen Python-Pakete nötig.

```sh
python3 -B i18n/render.py
python3 -B i18n/render.py --check
python3 -B i18n/test_site.py
```

## Artikel zur Qualität

Startseite und Praxisbericht verlinken den Artikel in der gewählten Sprache. In `i18n/quality.html` wechseln zwei Optionsfelder zwischen der ursprünglichen und der korrigierten Spaltenübergabe. Die Darstellung arbeitet mit HTML und CSS, lädt keine externen Inhalte und erzeugt keine Datei. Die Links zu den drei Studien öffnen sich erst auf Wunsch und übertragen keinen Referrer.

Die Preisdaten der Abbildung sind erfunden. Die Zahlen zu den bestandenen Tests beziehen sich auf eine einzelne Ansicht und drei nachgestellte Testläufe. Sie gehören zum beschriebenen Fall und bleiben bei einer Aktualisierung der Galerie unverändert.

## Rose der Zeit

Startseite und Leitstand verlinken ein gerendertes Standbild. Erst auf der Kunstseite berechnet `public/rose.js` das Modell im Browser. WebGL 2 zeichnet die Skulptur, bei fehlender Unterstützung übernimmt ein vereinfachter 3D-Renderer auf Canvas 2D. Ohne JavaScript bleiben `public/rose.webp`, die Zahlen und die Erklärung sichtbar. Die Darstellung braucht weder eine Verbindung zum Projekt noch externe Bibliotheken, Cookies oder lokale Speicherung.

Die Skulptur dokumentiert die ersten 81 Tage. `i18n/rose-data.json` enthält nur zusammengefasste Werte.

- `start` und `end` begrenzen den Zeitraum. Index 0 ist der Ausgangszustand am 8. Oktober 2026. Ab Tag 1 entsteht pro Tag eine Porzellanschicht. Derzeit passen bis zu 90 Schichten in die Shader-Tabelle.
- `merges` zählt pro Tag die in den Hauptzweig übernommenen Pull Requests. `decisions` zählt die als entschieden abgeschlossenen Projektentscheidungen am Abschlusstag. Der Regler zeigt die kumulierten Werte bis einschließlich des gewählten Tages. Nur beim Abspielen verteilt die Animation die Zugänge gleichmäßig innerhalb des Tages.
- `petals` gruppiert die Übernahmen in zeitlicher Reihenfolge. Die 42 Blätter werden nach außen größer. Für Blattgrenze k ist x = k / 42 und der kumulierte Anteil 0,29 x + 0,71 x², gerundet auf ganze Übernahmen. Jede Dreiergruppe enthält die Zahl der Adern, den mittleren Größenwert in Zehnteln und den Anteil der Änderungen mit Testdateien in Zehnteln. Die Größenklasse ist der abgerundete Zweierlogarithmus der Anzahl geänderter Dateien, begrenzt auf 0 bis 6. Die beiden gerundeten Werte beeinflussen Breite und Glanz. Sie messen keine Testabdeckung.

Bei Änderungen an `public/rose.js` immer `python3 i18n/render.py` ausführen. Die vier HTML-Dateien und die Content Security Policy in `public/_headers` binden dasselbe Skript über seinen SHA-256-Wert ein. Beim Aktualisieren der Momentaufnahme auch die vier Sprachtexte, die erwarteten Summen in `i18n/test_site.py` und das Standbild aus dem Modell prüfen.

## Schwarmknoten und Nautilus

Der Zusatz `#nautilus` führt direkt zur zweiten Form. Beim Wechsel der Form bleiben Tag und Auswahl erhalten. Die Kamera lässt sich je Form separat einstellen. Die Startseite und der Leitstand verwenden die Standbilder `knot.webp` und `nautilus.webp`. Ohne JavaScript bleiben beide Bilder, die Zählweise und der Größenvergleich verfügbar.

`public/sculptures.js` berechnet für jeden Übernahmetag einen Abschnitt des Knotens und eine Kammer der Spirale. Die 3D-Geometrie entsteht einmal pro Form. Der Regler blendet die bis zum jeweiligen Tag vorhandenen Teile ein. Beide Darstellungen verwenden dieselben Größenklassen und dieselben geprüften Versionen. Farbbänder und Verbindungen zeigen die Aktivität am jeweiligen Tag. Die Position einer Perle erlaubt keine Zuordnung zu einem bestimmten Agenten.

### Datenformat und Grenzen

`i18n/sculptures.json` enthält dieselben Kalendertage wie `rose-data.json` in Berliner Zeit ab Tag 0. Jede Zeile enthält vier Zahlengruppen. Die Aufbereitung der Quelldaten und die Zuordnung der zufällig vergebenen Spurnummern bleiben außerhalb dieser Website.

1. Tagessummen für Prüfurteile, explizit markierte Prüfläufe, PRs mit solchen Läufen, Verknüpfungen zu Teilaufgaben und zugeordnete Arbeitspakete unter 24 Stunden.
2. Gruppen aus Größenklasse, Anzahl verschiedener geprüfter Versionen und Anzahl übernommener PRs. Klasse 0 steht für eine fehlende eindeutige Paketzuordnung. Klassen 1 bis 4 stehen für 0–49, 50–249, 250–999 und mindestens 1.000 hinzugefügte und gelöschte Zeilen im abschließenden PR. Maßgeblich sind die im Praxisbeispiel beschriebenen Zuordnungsregeln vor der Eingrenzung auf Anwendungscode. Prüfurteile zählen bis zur Übernahme und nur mit markierter Version. Pro PR zählt jede geprüfte Version einmal, auch wenn zu ihr mehrere Urteile vorliegen. Eine Null bedeutet fehlenden Nachweis. Die ersten beiden Gruppen zählen am Tag der Übernahme.
3. Aktive Spuren mit Nummer, Beiträgen, eingegangenen Anfragen und zwei Merkmalen für diesen Tag. Der Wert 1 markiert mindestens einen signierten PR-Text, 2 mindestens ein erfasstes Prüfurteil, 3 beides und 0 keines von beidem. Gezählt werden markierte Beiträge an Aufgaben und PRs einschließlich noch offener Vorgänge am Tag der Veröffentlichung. 29 Spuren entsprechen 22 dokumentierten Rollen und sieben weiteren Signaturen. Mehrere Signaturen können zu derselben Rolle gehören.
4. Paare aus kleinerer und größerer Spurnummer und der Zahl gemeinsamer Vorgänge an diesem Tag. Jedes Paar erhält höchstens einen Bogen pro Tag, auch wenn beide Seiten mehrfach denselben Vorgang kommentieren. Gemeinsame Aktivität belegt keine direkte Kommunikation.

Beim Aktualisieren Tagesgruppen, Sprachtexte, Standbilder und Tests zusammen prüfen. `i18n/sculptures.py` prüft die Zahlenstruktur und gleicht jeden Tag mit der Rose ab. Die aktuelle Darstellung erwartet 29 Spuren, bis zu neun dokumentierte Versionen pro PR und Spuraktivität an den Übernahmetagen. Bei Abweichungen das Modell überprüfen. Keine Beiträge verwerfen, um die Prüfung zu umgehen.

Nach Änderungen an einem der beiden Skripte erneuert `python3 -B i18n/render.py` die Integritätswerte in allen betroffenen HTML-Dateien und in `public/_headers`. Optional prüft `node i18n/test_geometry.cjs` mit Node ab Version 18 ohne Zusatzpakete die fertigen Modelle einschließlich aller Zeitstufen und der vereinfachten Geometrie für Geräte ohne WebGL.

## Lokal ansehen

```sh
npx wrangler dev
```

## Änderungen

Jede Änderung kommt als Pull Request und wird vom Inhaber freigegeben. Dieses Repository ist öffentlich: keine Zugangsdaten, internen Notizen oder Kundendaten ablegen.

## Start

- [x] Impressum und Datenschutzerklärung ausfüllen
- [x] `neurogrex.de` als Hauptdomain in Betrieb nehmen
- [x] `neurogrex.com` mit und ohne `www` per HTTP 301 auf `https://neurogrex.de` weiterleiten und Pfad sowie Abfrageparameter erhalten
- [x] Cloudflare Email Routing einrichten und Zustellung für die bisherige Kontaktadresse testen
- [ ] Zustellung für die neue Kontaktadresse im Zielpostfach bestätigen
- [ ] E-Mail-Versand mit der Kontaktadresse als Absender einrichten und testen
- [ ] Aussagen auf der Startseite bestätigen
- [x] `noindex` auf der Startseite entfernen (Praxis, Artikel, Skulpturen, Impressum, Datenschutz und 404 bleiben in allen Sprachfassungen ausgenommen)

## Rechte

Alle Rechte vorbehalten. Für die Schriften gilt ihre eigene Lizenz.
