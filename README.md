# NeuroGrex Webseite

Quelltext von neurogrex.de. Reines HTML und CSS, ohne Build-Schritt und ohne JavaScript.

## Aufbau

- `public/` enthält alles, was ausgeliefert wird
- `public/index.html` ist die Startseite, `public/style.css` das Aussehen
- `public/fonts/` enthält die Schriften Inter und Space Grotesk (SIL Open Font License)
- `public/_headers` setzt die Sicherheits-Header
- `wrangler.jsonc` ist die Konfiguration für Cloudflare Workers

## Lokal ansehen

```sh
npx wrangler dev
```

## Änderungen

Jede Änderung kommt als Pull Request und wird vom Inhaber freigegeben. Dieses Repository ist öffentlich: keine Zugangsdaten, internen Notizen oder Kundendaten ablegen.

## Start

- [x] Impressum und Datenschutzerklärung ausfüllen
- [ ] Postfach kontakt@neurogrex.com einrichten
- [ ] Aussagen auf der Startseite bestätigen
- [x] `noindex` auf der Startseite entfernen (Impressum, Datenschutz und 404 bleiben absichtlich ausgenommen)

## Rechte

Alle Rechte vorbehalten. Für die Schriften gilt ihre eigene Lizenz.
