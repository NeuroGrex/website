# NeuroGrex Webseite

Quelltext von [neurogrex.de](https://neurogrex.de/). Cloudflare liefert statisches HTML und CSS ohne Build-Schritt und ohne JavaScript aus.

## Aufbau

- `public/` enthält alles, was ausgeliefert wird
- `public/index.html` ist die englische Startseite. `public/de/`, `public/nl/` und `public/fr/` enthalten die drei weiteren Sprachfassungen.
- `public/style.css`, `public/praxis.css` und `public/languages.css` gestalten Seiten und Sprachwahl.
- `public/fonts/` enthält die Schriften Inter und Space Grotesk (SIL Open Font License)
- `public/_headers` setzt die Sicherheits-Header
- `wrangler.jsonc` ist die Konfiguration für Cloudflare Workers

## Sprachen und Seiten pflegen

Englisch ist die Standardsprache unter `/`. Der Globus öffnet die entsprechende Seite auf Deutsch, Englisch, Niederländisch oder Französisch. Die Adresse enthält die Sprachwahl. Cookies, externe Übersetzungsdienste und eine Erkennung der Browsersprache sind nicht nötig. Für fehlerhafte Adressen gibt es je Sprache eine eigene Fehlerseite mit Links zu den vier Startseiten.

| Sprache | Startseite | Praxis und Leitstand |
| --- | --- | --- |
| English | `/` | `/praxis#leitstand` |
| Deutsch | `/de/` | `/de/praxis#leitstand` |
| Nederlands | `/nl/` | `/nl/praxis#leitstand` |
| Français | `/fr/` | `/fr/praxis#leitstand` |

Die Texte stehen in `i18n/{en,de,nl,fr}.json`. Für gemeinsame Änderungen die HTML-Vorlagen in `i18n/` bearbeiten. Der deutsche Wortlaut von Impressum und Datenschutzerklärung ist aus jeder Übersetzung verlinkt. Neue Textschlüssel in allen vier Sprachdateien ergänzen.

Nach Änderungen die statischen Seiten mit Python ab 3.9 neu erzeugen, prüfen und zusammen mit den Quellen einchecken. Es sind keine zusätzlichen Python-Pakete nötig.

```sh
python3 i18n/render.py
python3 i18n/render.py --check
python3 -B i18n/test_site.py
```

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
- [x] `noindex` auf der Startseite entfernen (Praxis, Impressum, Datenschutz und 404 bleiben in allen Sprachfassungen ausgenommen)

## Rechte

Alle Rechte vorbehalten. Für die Schriften gilt ihre eigene Lizenz.
