"""Pflegt die statischen Sprachfassungen in public/. Python ab 3.9, keine Pakete."""
import argparse
import base64
import hashlib
import json
from datetime import date
from html import escape
from pathlib import Path
from string import Template
from urllib.parse import quote

SOURCE = Path(__file__).resolve().parent
PUBLIC = SOURCE.parent / "public"
SITE = "https://neurogrex.de"
NAMES = {"en": "English", "de": "Deutsch", "nl": "Nederlands", "fr": "Français"}
PAGES = ("index", "praxis", "rose", "impressum", "datenschutz", "404")


def url(lang, page):
    prefix = "/" if lang == "en" else f"/{lang}/"
    return prefix if page == "index" else prefix + page


def template(name):
    return Template((SOURCE / f"{name}.html").read_text(encoding="utf-8"))


def alternates(lang, page):
    links = [f'<link rel="canonical" href="{SITE}{url(lang, page)}">']
    for tag in [*NAMES, "x-default"]:
        target = url("en" if tag == "x-default" else tag, page)
        links.append(f'<link rel="alternate" hreflang="{tag}" href="{SITE}{target}">')
    return "\n".join(links)


def switcher(lang, page, label):
    # Fehlerseiten führen zur Startseite der gewählten Sprache.
    target = "index" if page == "404" else page
    links = []
    for tag, name in NAMES.items():
        here = ' aria-current="true"' if tag == lang else ""
        links.append(
            f'      <a lang="{tag}" hreflang="{tag}" href="{url(tag, target)}"{here}>'
            f'<span aria-hidden="true">{tag.upper()}</span>{name}</a>'
        )
    return template("languages").substitute(
        choose_language=label, current=NAMES[lang], code=lang.upper(), links="\n".join(links)
    ).rstrip()


def sculpture():
    # Nur Tagessummen. Tag 0 ist die Ausgangslage am Projektstart.
    data = json.loads((SOURCE / "rose-data.json").read_text(encoding="utf-8"))
    if set(data) != {"start", "end", "merges", "decisions", "petals"}:
        raise ValueError("Nur Zeitgrenzen, Tagessummen und Blütengruppen sind zulässig.")
    days = (date.fromisoformat(data["end"]) - date.fromisoformat(data["start"])).days
    if not 1 <= days <= 90:
        raise ValueError("Die Geometrie unterstützt bis zu 90 Schichten.")
    for key in ("merges", "decisions"):
        series = data[key]
        if (len(series) != days + 1 or series[0] != 0 or
                any(type(n) is not int or n < 0 for n in series) or sum(series) < 1):
            raise ValueError(f"Ungültige Tagessummen für {key}")
    groups = data["petals"]
    if len(groups) != 42:
        raise ValueError("Die Rose benötigt 42 Blütenblätter.")
    for group in groups:
        if (len(group) != 3 or any(type(n) is not int for n in group) or
                group[0] < 10 or not 0 <= group[1] <= 60 or not 0 <= group[2] <= 10):
            raise ValueError("Ungültige Blütengruppe")
    if sum(g[0] for g in groups) != sum(data["merges"]):
        raise ValueError("Jeder übernommene Pull Request muss genau einer Ader entsprechen.")
    return data, days


def integrity():
    digest = hashlib.sha256((PUBLIC / "rose.js").read_bytes()).digest()
    return "sha256-" + base64.b64encode(digest).decode("ascii")


def render():
    pages = {name: template(name) for name in PAGES}
    data, days = sculpture()
    script_hash = integrity()
    headers = Template((SOURCE / "headers.txt").read_text(encoding="utf-8"))
    yield PUBLIC / "_headers", headers.substitute(art_hash=script_hash)
    required = None
    for lang in NAMES:
        catalog = json.loads((SOURCE / f"{lang}.json").read_text(encoding="utf-8"))
        if required is None:
            required = set(catalog)
        if set(catalog) != required:
            raise ValueError(f"{lang}: Abweichende Textschlüssel {set(catalog) ^ required}")
        if any(not value.strip() for value in catalog.values()):
            raise ValueError(f"{lang}: Leerer Text")
        fields = {k: escape(v, quote=True) for k, v in catalog.items()}
        # Die Überschrift erlaubt Text vor dem Prozentwert. Im Diagramm steht nur der Wert.
        prefix, _, fields["day_label"] = fields["day_label"].rpartition("{day_share}")
        fields["day_prefix"] = f"<small>{prefix}</small>" if prefix else ""
        fields.update(lang=lang, home_url=url(lang, "index"), mail_subject=quote(catalog["subject"]))
        separator = {"de": ".", "nl": ".", "en": ",", "fr": "\u202f"}[lang]
        fields.update(
            art_hash=script_hash, art_start=data["start"], art_end=data["end"],
            art_merges=" ".join(map(str, data["merges"])),
            art_decisions=" ".join(map(str, data["decisions"])),
            art_petals=" ".join(",".join(map(str, group)) for group in data["petals"]),
            art_days=days, art_bins=days + 1,
            art_total=f'{sum(data["merges"]):,}'.replace(",", separator),
            art_total_decisions=f'{sum(data["decisions"]):,}'.replace(",", separator),
        )
        for name in ("praxis", "rose", "impressum", "datenschutz"):
            fields[f"{name}_url"] = url(lang, name)
        for name, page in pages.items():
            original = ""
            if lang != "de" and name in ("impressum", "datenschutz"):
                original = (f'<p class="original"><a href="{url("de", name)}" hreflang="de">'
                            f'{fields["original_link"]}</a></p>')
            html = page.substitute(
                fields, alternates=alternates(lang, name), original=original,
                languages=switcher(lang, name, fields["choose_language"])
            )
            yield PUBLIC / url(lang, "index").lstrip("/") / f"{name}.html", html


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Nur prüfen, keine Dateien ändern")
    args = parser.parse_args()
    stale = []
    for path, html in render():
        if args.check:
            if not path.is_file() or path.read_text(encoding="utf-8") != html:
                stale.append(str(path.relative_to(PUBLIC)))
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(html, encoding="utf-8")
    if stale:
        raise SystemExit("Nicht aktuell in public/: " + ", ".join(stale))
    print(len(NAMES) * len(PAGES), "HTML-Dateien und _headers", "geprüft" if args.check else "erstellt")


if __name__ == "__main__":
    main()
