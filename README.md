# NeuroGrex Webseite

Quelltext von [neurogrex.de](https://neurogrex.de/). Cloudflare liefert die statischen Dateien ohne Build-Schritt aus. Nur die interaktive Skulptur lädt ein lokales JavaScript.

## Aufbau

- `public/` enthält alles, was ausgeliefert wird
- `public/index.html` ist die englische Startseite. `public/de/`, `public/nl/` und `public/fr/` enthalten die drei weiteren Sprachfassungen.
- `public/style.css`, `public/praxis.css` und `public/languages.css` gestalten Seiten und Sprachwahl.
- `public/fonts/` enthält die Schriften Inter und Space Grotesk (SIL Open Font License)
- `public/_headers` setzt die Sicherheits-Header und wird aus `i18n/headers.txt` erzeugt
- `wrangler.jsonc` ist die Konfiguration für Cloudflare Workers

## Sprachen und Seiten pflegen

Englisch ist die Standardsprache unter `/`. Der Globus öffnet die entsprechende Seite auf Deutsch, Englisch, Niederländisch oder Französisch. Die Adresse enthält die Sprachwahl. Cookies, externe Übersetzungsdienste und eine Erkennung der Browsersprache sind nicht nötig. Für fehlerhafte Adressen gibt es je Sprache eine eigene Fehlerseite mit Links zu den vier Startseiten.

| Sprache | Startseite | Praxis und Leitstand | Skulptur |
| --- | --- | --- | --- |
| English | `/` | `/praxis#leitstand` | `/rose` |
| Deutsch | `/de/` | `/de/praxis#leitstand` | `/de/rose` |
| Nederlands | `/nl/` | `/nl/praxis#leitstand` | `/nl/rose` |
| Français | `/fr/` | `/fr/praxis#leitstand` | `/fr/rose` |

Die Texte stehen in `i18n/{en,de,nl,fr}.json`. Für gemeinsame Änderungen die HTML-Vorlagen in `i18n/` bearbeiten. Der deutsche Wortlaut von Impressum und Datenschutzerklärung ist aus jeder Übersetzung verlinkt. Neue Textschlüssel in allen vier Sprachdateien ergänzen.

Nach Änderungen die statischen Seiten mit Python ab 3.9 neu erzeugen, prüfen und zusammen mit den Quellen einchecken. Es sind keine zusätzlichen Python-Pakete nötig.

```sh
python3 i18n/render.py
python3 i18n/render.py --check
python3 -B i18n/test_site.py
```

## Rose der Zeit

Startseite und Leitstand verlinken ein gerendertes Standbild. Erst auf der Kunstseite berechnet `public/rose.js` das Modell im Browser. WebGL 2 zeichnet die Skulptur, bei fehlender Unterstützung übernimmt ein vereinfachter 3D-Renderer auf Canvas 2D. Ohne JavaScript bleiben `public/rose.webp`, die Zahlen und die Erklärung sichtbar. Die Darstellung braucht weder eine Verbindung zum Projekt noch externe Bibliotheken, Cookies oder lokale Speicherung.

Die Skulptur dokumentiert die ersten 81 Tage. `i18n/rose-data.json` enthält nur zusammengefasste Werte.

- `start` und `end` begrenzen den Zeitraum. Index 0 ist der Ausgangszustand am 8. Oktober 2026. Ab Tag 1 entsteht pro Tag eine Porzellanschicht. Derzeit passen bis zu 90 Schichten in die Shader-Tabelle.
- `merges` zählt pro Tag die in den Hauptzweig übernommenen Pull Requests. `decisions` zählt die als entschieden abgeschlossenen Projektentscheidungen am Abschlusstag. Der Regler zeigt die kumulierten Werte bis einschließlich des gewählten Tages. Nur beim Abspielen verteilt die Animation die Zugänge gleichmäßig innerhalb des Tages.
- `petals` gruppiert die Übernahmen in zeitlicher Reihenfolge. Die 42 Blätter werden nach außen größer. Für Blattgrenze k ist x = k / 42 und der kumulierte Anteil 0,29 x + 0,71 x², gerundet auf ganze Übernahmen. Jede Dreiergruppe enthält die Zahl der Adern, den mittleren Größenwert in Zehnteln und den Anteil der Änderungen mit Testdateien in Zehnteln. Die Größenklasse ist der abgerundete Zweierlogarithmus der Anzahl geänderter Dateien, begrenzt auf 0 bis 6. Die beiden gerundeten Werte beeinflussen Breite und Glanz. Sie messen keine Testabdeckung.

Bei Änderungen an `public/rose.js` immer `python3 i18n/render.py` ausführen. Die vier HTML-Dateien und die Content Security Policy in `public/_headers` binden dasselbe Skript über seinen SHA-256-Wert ein. Beim Aktualisieren der Momentaufnahme auch die vier Sprachtexte, die erwarteten Summen in `i18n/test_site.py` und das Standbild aus dem Modell prüfen.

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
- [x] E-Mail-Empfang für `kontakt@neurogrex.com` über Cloudflare Email Routing einrichten und Zustellung im Zielpostfach testen
- [ ] E-Mail-Versand mit `kontakt@neurogrex.com` als Absender einrichten und testen
- [ ] Aussagen auf der Startseite bestätigen
- [x] `noindex` auf der Startseite entfernen (Praxis, Skulptur, Impressum, Datenschutz und 404 bleiben in allen Sprachfassungen ausgenommen)

## Rechte

Alle Rechte vorbehalten. Für die Schriften gilt ihre eigene Lizenz.
