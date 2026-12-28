"""Pflegt die statischen Sprachfassungen in public/. Python ab 3.9, keine Pakete."""
import argparse
import json
from html import escape
from pathlib import Path
from string import Template
from urllib.parse import quote

SOURCE = Path(__file__).resolve().parent
PUBLIC = SOURCE.parent / "public"
SITE = "https://neurogrex.de"
NAMES = {"en": "English", "de": "Deutsch", "nl": "Nederlands", "fr": "Français"}
PAGES = ("index", "praxis", "impressum", "datenschutz", "404")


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


def render():
    pages = {name: template(name) for name in PAGES}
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
        for name in ("praxis", "impressum", "datenschutz"):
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
    print(len(NAMES) * len(PAGES), "HTML-Dateien geprüft" if args.check else "HTML-Dateien erstellt")


if __name__ == "__main__":
    main()
