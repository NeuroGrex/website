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

Die Website dokumentiert ein privates Entwicklungsprojekt. Die Startseite führt zu Fachrollen, Projektbericht, Skulpturen und Qualitätsartikel. Die Kontaktdaten stehen in Impressum und Datenschutzerklärung. Die Kontaktadresse für alle Sprachen steht als `CONTACT_EMAIL` in `i18n/render.py`. Die Weiterleitung in Cloudflare Email Routing wird separat verwaltet.

Nach Änderungen die statischen Seiten mit Python ab 3.9 neu erzeugen, prüfen und zusammen mit den Quellen einchecken. Es sind keine zusätzlichen Python-Pakete nötig.

```sh
python3 -B i18n/render.py
python3 -B i18n/render.py --check
python3 -B i18n/test_site.py
```

## Artikel zur Qualität

Startseite und Praxisbericht verlinken den Artikel in der gewählten Sprache. In `i18n/quality.html` wechseln zwei Optionsfelder zwischen der ursprünglichen und der korrigierten Spaltenübergabe. Die Darstellung arbeitet mit HTML und CSS, lädt keine externen Inhalte und erzeugt keine Datei. Die Links zu den drei Studien öffnen sich erst auf Wunsch und übertragen keinen Referrer.

Die Preisdaten der Abbildung sind erfunden. Die Zahlen zu den bestandenen Tests beziehen sich auf eine einzelne Ansicht und drei nachgestellte Testläufe. Sie gehören zum beschriebenen Fall und bleiben bei einer Aktualisierung der Galerie unverändert.

## Projektzahlen und Leitstand

Startseite, Praxisbericht und alle drei Skulpturen zeigen den Stand vom 1. Januar 2027 um 11:48 Uhr Berliner Zeit. Seit dem 8. Oktober 2026 sind 85 Tage vergangen. Mit Tag 0 sind es 86 Stände. Das letzte Datum umfasst nur den bis zur Erhebung verstrichenen Teil des Tages.

Die öffentlichen Summen stehen in `i18n/report.json`. Tageswerte für Übernahmen und Entscheidungen kommen aus der Rose, die Zahl der zugeordneten Pakete aus den beiden anderen Skulpturen. Für die Zeitmessung im Bericht zählen davon nur die Pakete mit Anwendungscode. `i18n/report.py` berechnet die Anteile und das Punktdiagramm für alle Sprachfassungen. `unchanged_test_ranks` enthält die ab 1 gezählten Positionen der Rauten in der nach Dauer sortierten Grafik. Die Grenzen gelten jeweils strikt unter 4, 8, 24 oder 48 Stunden.

Für einen neuen Stand alle drei Datendateien gemeinsam aktualisieren. Die Zeitwerte in `report.json` sind auf Minuten gerundet, die Zeilen je Kategorie und insgesamt unabhängig auf Tausender. Die Balken in `public/praxis.css` anhand der ungerundeten PR-Zeiten und der angezeigten Zeilenzahlen prüfen. Den bisherigen Messpunkt in `i18n/praxis.html` und in den Sprachdateien erhalten. Den neuen Messpunkt als Vorauswahl ergänzen. Datum, Prüfverlauf und Aussagen zu den Größenklassen mit den neuen Werten abgleichen.

## Rose der Zeit

Startseite und Leitstand verlinken ein gerendertes Standbild. Erst auf der Kunstseite berechnet `public/rose.js` das Modell im Browser. WebGL 2 zeichnet die Skulptur, bei fehlender Unterstützung übernimmt ein vereinfachter 3D-Renderer auf Canvas 2D. Ohne JavaScript bleiben `public/rose.webp`, die Zahlen und die Erklärung sichtbar. Die Darstellung braucht weder eine Verbindung zum Projekt noch externe Bibliotheken, Cookies oder lokale Speicherung.

`i18n/rose-data.json` enthält nur zusammengefasste Werte.

- `start` und `end` begrenzen den Zeitraum. Index 0 ist die Ausgangslage am 8. Oktober 2026. Ab Tag 1 entsteht pro Tag eine Porzellanschicht. Die Größe des WebGL-Uniform-Blocks folgt der Zahl der Modellteile. Überschreitet er das Gerätelimit, übernimmt Canvas 2D.
- `merges` zählt pro Tag die in den Hauptzweig übernommenen Pull Requests. `decisions` zählt die als entschieden abgeschlossenen Projektentscheidungen am Abschlusstag. Der Regler zeigt die kumulierten Werte bis einschließlich des gewählten Tages. Nur beim Abspielen verteilt die Animation die Zugänge gleichmäßig innerhalb des Tages.
- `petals` gruppiert die Übernahmen in zeitlicher Reihenfolge. Die 42 Blätter werden nach außen größer. Für Blattgrenze k ist x = k / 42 und der kumulierte Anteil 0,29 x + 0,71 x², gerundet auf ganze Übernahmen. Jede Dreiergruppe enthält die Zahl der Adern, den mittleren Größenwert in Zehnteln und den Anteil der Änderungen mit Testdateien in Zehnteln. Die Größenklasse ist der abgerundete Zweierlogarithmus der Anzahl geänderter Dateien, begrenzt auf 0 bis 6. Die beiden gerundeten Werte beeinflussen Breite und Glanz. Sie messen keine Testabdeckung.

Bei Änderungen an `public/rose.js` immer `python3 i18n/render.py` ausführen. Die vier HTML-Dateien und die Content Security Policy in `public/_headers` binden dasselbe Skript über seinen SHA-256-Wert ein. Beim Aktualisieren der Momentaufnahme auch die vier Sprachtexte, die erwarteten Summen in `i18n/test_site.py` und das Standbild aus dem Modell prüfen.

## Schwarmknoten und Nautilus

Der Zusatz `#nautilus` führt direkt zur zweiten Form. Beim Wechsel der Form bleiben Tag und Auswahl erhalten. Die Kamera lässt sich je Form separat einstellen. Die Startseite und der Leitstand verwenden die Standbilder `knot.webp` und `nautilus.webp`. Ohne JavaScript bleiben beide Bilder, die Zählweise und der Größenvergleich verfügbar.

`public/sculptures.js` berechnet für jeden Übernahmetag einen Abschnitt des Knotens und eine Kammer der Spirale. Die 3D-Geometrie entsteht einmal pro Form. Der Regler blendet die bis zum jeweiligen Tag vorhandenen Teile ein. Beide Darstellungen verwenden dieselben Größenklassen und dieselben geprüften Versionen. Farbbänder und Verbindungen zeigen die Aktivität am jeweiligen Tag. Die Position einer Perle erlaubt keine Zuordnung zu einem bestimmten Agenten.

### Datenformat und Grenzen

`i18n/sculptures.json` enthält vier Gesamtsummen und unter `days` dieselben Kalendertage wie die Rose. `sources` zählt die Signaturen mit Beiträgen und `grouped` die davon zusammengefassten Signaturen. `posts` und `requests` zählen alle erfassten Beiträge und Anfragen. Jeder Tag enthält vier Zahlengruppen.

1. Tagessummen für Prüfurteile, explizit markierte Prüfläufe, PRs mit solchen Läufen, Verknüpfungen zu Teilaufgaben und zugeordnete Arbeitspakete unter 24 Stunden.
2. Gruppen aus Größenklasse, Anzahl verschiedener geprüfter Versionen und Anzahl übernommener PRs. Klasse 0 steht für eine fehlende eindeutige Paketzuordnung. Klassen 1 bis 4 stehen für 0–49, 50–249, 250–999 und mindestens 1.000 hinzugefügte und gelöschte Zeilen im abschließenden PR. Maßgeblich sind die im Praxisbeispiel beschriebenen Zuordnungsregeln vor der Eingrenzung auf Anwendungscode. Prüfurteile zählen bis zur Übernahme und nur mit markierter Version. Pro PR zählt jede geprüfte Version einmal, auch wenn zu ihr mehrere Urteile vorliegen. Eine Null bedeutet fehlenden Nachweis. Die ersten beiden Gruppen zählen am Tag der Übernahme.
3. Aktive Spuren mit Nummer, Beitragsstufe, Anfrageindikator und zwei Merkmalen für diesen Tag. Die Stufen 1 bis 7 beginnen bei 1, 4, 8, 16, 32, 64 und 128 Beiträgen. Anfragen ohne eigenen Beitrag der angesprochenen Signatur an diesem Tag zählen nur zur Gesamtsumme. Beim letzten Wert markiert 1 mindestens einen signierten PR-Text, 2 mindestens ein erfasstes Prüfurteil, 3 beides und 0 keines von beidem. Beiträge zählen am Tag der Veröffentlichung, auch bei offenen Vorgängen.
4. Paare aus kleinerer und größerer Spurnummer und der Stufe der Zahl gemeinsamer Vorgänge. Pro Paar und Übernahmetag erscheint höchstens ein Bogen. Bei der Sammelspur ist sein Gewicht stets 1. Gemeinsame Aktivität belegt keine direkte Kommunikation. Tage ohne Übernahme gehen in die Zeitleiste und die Tageszählung der Spuren ein. Sie erzeugen keine 3D-Abschnitte.

Die 29 Signaturen ergeben aktuell 22 Einzelspuren und eine Sammelspur für sieben Signaturen mit höchstens drei aktiven Tagen. Eine Rolle kann mehrere Signaturen verwenden. Die Nummern sind Pseudonyme und wechseln bei der Aufbereitung. Aktivitätsmuster können wiedererkennbar bleiben. Die Reduktion der Daten ändert ältere Veröffentlichungen und Git-Stände nicht.

### Neue Momentaufnahme vorbereiten

Die Quelle bleibt außerhalb des Repositorys. Zuerst die Rose aktualisieren. Dann `python3 -B i18n/prepare_traces.py < /pfad/ausserhalb/tagesgruppen.json` ausführen. Die Eingabe ist eine Liste der vier numerischen Gruppen pro Tag mit lokalen Nummern und exakten Werten vor der Stufenbildung. Eine eingegangene Anfrage ohne eigenen Beitrag hat den Beitragswert 0 und keine Merkmale. Keine Namen, Schlüsselverzeichnisse oder Freitexte übernehmen. Das Werkzeug vergibt neue Nummern, bündelt seltene Signaturen und speichert nur die reduzierte Fassung. Bei genau einer seltenen Signatur kommt die nächstseltene dazu.

`i18n/sculptures.py` prüft die Zahlenstruktur, die Stufen und den Abgleich mit der Rose. Die ersten 64 Filterplätze sind für Spuren reserviert. Die Zahl der geprüften Versionen ist durch die zugehörigen Urteile begrenzt. Die zwei Vergleichszeiträume teilen die Kalendertage einschließlich Tag 0 in zwei Hälften. Bei ungerader Anzahl erhält die zweite Hälfte den zusätzlichen Tag. Bei einer Aktualisierung auch die Aussage über die vier Größenklassen, Zeitangaben, alle drei Standbilder und die Erwartungen der Tests überprüfen.

Nach Änderungen an einem der beiden Skripte erneuert `python3 -B i18n/render.py` die Integritätswerte in allen betroffenen HTML-Dateien und in `public/_headers`. Optional prüft `node i18n/test_geometry.cjs` mit Node ab Version 18 ohne Zusatzpakete die fertigen Modelle einschließlich aller Zeitstufen und der vereinfachten Geometrie für Geräte ohne WebGL.

Für den optionalen Browsertest einmal `python3 -m pip install playwright` und `python3 -m playwright install chromium` ausführen. Danach prüft `python3 -B i18n/test_viewer.py` die Standbilder ohne JavaScript sowie Canvas 2D, Zeitleiste, Filter und Modellwechsel ohne WebGL. Alternativ sind `--browser firefox`, `--browser webkit` oder ein eigener Browserpfad über `--executable-path` möglich. Der Test liefert die lokalen Dateien mit der Sicherheitsrichtlinie aus `_headers` aus und blockiert externe Anfragen.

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
