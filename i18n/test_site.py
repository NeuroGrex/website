"""Regressionstests für die ausgelieferten Dateien, ohne Netz oder Zusatzpakete."""
import base64
import copy
import hashlib
import json
import unittest
from datetime import date
from html.parser import HTMLParser
from urllib.parse import parse_qs, urljoin, urlsplit

from render import CONTACT_EMAIL, PUBLIC, SOURCE, NAMES, PAGES, SITE, url
from sculptures import validate


def digest(filename):
    value = hashlib.sha256((PUBLIC / filename).read_bytes()).digest()
    return "sha256-" + base64.b64encode(value).decode("ascii")


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.tags = []
        self.strings = []
        self.table_rows = []
        self.in_cell = False
        self.feed(path.read_text(encoding="utf-8"))
        self.close()

    def handle_data(self, content):
        self.strings.append(content)
        if self.in_cell:
            self.table_rows[-1][-1] += content

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))
        if tag == "tr":
            self.table_rows.append([])
        elif tag in ("th", "td"):
            self.table_rows[-1].append("")
            self.in_cell = True

    def handle_endtag(self, tag):
        if tag in ("th", "td"):
            self.in_cell = False

    def find(self, tag):
        return [attrs for name, attrs in self.tags if name == tag]


class SiteTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pages = {}
        for lang in NAMES:
            for name in PAGES:
                file = PUBLIC / url(lang, "index").lstrip("/") / f"{name}.html"
                cls.pages[url(lang, name)] = Page(file)

    def test_languages(self):
        for lang in NAMES:
            for name in PAGES:
                with self.subTest(lang=lang, page=name):
                    page = self.pages[url(lang, name)]
                    self.assertEqual(page.find("html")[0]["lang"], lang)
                    self.assertEqual(page.find("button")[0]["popovertarget"], "locales")
                    self.assertEqual(len([d for d in page.find("div") if d.get("id") == "locales" and "popover" in d]), 1)
                    choices = [a for a in page.find("a") if "lang" in a]
                    self.assertEqual(len(choices), 4)
                    self.assertEqual([a["lang"] for a in choices if "aria-current" in a], [lang])
                    target = "index" if name == "404" else name
                    self.assertEqual({a["lang"]: a["href"] for a in choices},
                                     {code: url(code, target) for code in NAMES})
                    for choice in choices:
                        self.assertEqual(choice["hreflang"], choice["lang"])
                    if name not in ("rose", "sculptures"):
                        self.assertFalse(page.find("script"))

    def test_contact_links(self):
        for lang in NAMES:
            subject = json.loads((SOURCE / f"{lang}.json").read_text(encoding="utf-8"))["subject"]
            for name in ("index", "praxis", "quality", "impressum", "datenschutz"):
                with self.subTest(lang=lang, page=name):
                    page = self.pages[url(lang, name)]
                    links = [urlsplit(a["href"]) for a in page.find("a") if a["href"].startswith("mailto:")]
                    self.assertEqual([link.path for link in links], [CONTACT_EMAIL])
                    self.assertIn(CONTACT_EMAIL, [text.strip() for text in page.strings])
                    expected = {"subject": [subject]} if name == "praxis" else {}
                    self.assertEqual(parse_qs(links[0].query, keep_blank_values=True), expected)

    def test_quality_article(self):
        for lang in NAMES:
            with self.subTest(lang=lang):
                path = url(lang, "quality")
                for name in ("index", "praxis"):
                    links = [a["href"] for a in self.pages[url(lang, name)].find("a")]
                    self.assertIn(path, links)
                page = self.pages[path]
                self.assertEqual(len(page.find("article")), 1)
                self.assertEqual(len(page.find("h1")), 1)
                self.assertIn(url(lang, "praxis") + "#pruefungen", [a["href"] for a in page.find("a")])
                self.assertEqual([a["rel"] for a in page.find("a") if urlsplit(a["href"]).netloc],
                                 ["noreferrer"] * 3)
                radios = [a for a in page.find("input") if a.get("type") == "radio"]
                self.assertEqual([(a["name"], a["id"], "checked" in a) for a in radios],
                                 [("version", "before", True), ("version", "after", False)])
                self.assertEqual([a["for"] for a in page.find("label")], ["before", "after"])
                # Jede Tabelle gegen die Vorgabe prüfen. Auch zwei identische Tabellen
                # könnten dieselben Spalten vertauschen.
                catalog = json.loads((SOURCE / f"{lang}.json").read_text(encoding="utf-8"))
                headers = [catalog[k] for k in ("q_item", "q_quantity", "price", "q_currency")]
                values = ["A12", "6", "42", "EUR"]
                self.assertEqual(len(page.find("table")), 3)
                self.assertEqual([a.get("scope") for a in page.find("th")], ["col"] * 11)
                self.assertEqual(page.table_rows,
                                 [headers, values, headers[:3], values[:3], headers, values])
                for passed in ("44 / 44", "44 / 45", "45 / 45"):
                    self.assertEqual(page.strings.count(passed), 1)

    def test_script_hashes(self):
        headers = (PUBLIC / "_headers").read_text(encoding="utf-8")
        allowed = " ".join(f"'{digest(file)}'" for file in ("rose.js", "sculptures.js"))
        self.assertIn(f"default-src 'none'; script-src {allowed};", headers)
        self.assertEqual(headers.count("script-src"), 1)

    def test_sculpture(self):
        integrity = digest("rose.js")
        for lang in NAMES:
            with self.subTest(lang=lang):
                path = url(lang, "rose")
                for source in ("index", "praxis"):
                    links = self.pages[url(lang, source)].find("a")
                    self.assertIn(path, [link["href"] for link in links])
                page = self.pages[path]
                self.assertEqual(page.find("script"), [
                    {"src": "/rose.js", "integrity": integrity, "defer": None}])
                self.assertEqual(page.find("img")[0]["src"], "/rose.webp")
                self.assertIn("hidden", page.find("canvas")[0])
                main = page.find("main")[0]
                start = date.fromisoformat(main["data-start"])
                end = date.fromisoformat(page.find("time")[0]["datetime"])
                days = (end - start).days
                self.assertEqual((start, end, days), (date(2026, 10, 8), date(2026, 12, 28), 81))
                slider = page.find("input")[0]
                self.assertEqual([slider[k] for k in ("min", "max", "step", "value")],
                                 ["0", str(days), "1", str(days)])
                merges = list(map(int, main["data-merges"].split()))
                choices = list(map(int, main["data-decisions"].split()))
                self.assertEqual((len(merges), len(choices)), (days + 1, days + 1))
                self.assertEqual(merges[:8], [0] * 7 + [4])
                self.assertEqual((sum(merges), sum(choices)), (1524, 726))
                petals = [list(map(int, group.split(","))) for group in main["data-petals"].split()]
                self.assertEqual(len(petals), 42)
                self.assertEqual(sum(group[0] for group in petals), sum(merges))
                catalog = json.loads((SOURCE / f"{lang}.json").read_text(encoding="utf-8"))
                self.assertIn(catalog["art_petals"], page.strings)
                self.assertEqual({b["data-mode"] for b in page.find("button") if "data-mode" in b},
                                 {"both", "rose", "strata"})

    def test_gallery(self):
        integrity = digest("sculptures.js")
        for lang in NAMES:
            with self.subTest(lang=lang):
                path = url(lang, "sculptures")
                for source in ("index", "praxis", "rose"):
                    links = [a["href"] for a in self.pages[url(lang, source)].find("a")]
                    self.assertIn(path, links)
                    self.assertIn(path + "#nautilus", links)
                page = self.pages[path]
                self.assertEqual(page.find("script"), [
                    {"src": "/sculptures.js", "integrity": integrity, "defer": None}])
                self.assertEqual([el["src"] for el in page.find("img")], ["/knot.webp", "/nautilus.webp"])
                self.assertIn(url(lang, "rose"), [a["href"] for a in page.find("a")])
                slider = page.find("input")[0]
                self.assertEqual([slider[k] for k in ("min", "max", "step", "value")], ["0", "81", "1", "81"])
                rose = self.pages[url(lang, "rose")].find("main")[0]
                data = page.find("main")[0]
                self.assertEqual(data["data-start"], rose["data-start"])
                self.assertRegex(data["data-records"], r"^[0-9,\[\]]+$")
                rows = json.loads(data["data-records"])
                validate(rows, list(map(int, rose["data-merges"].split())))
                self.assertEqual(rows, json.loads((SOURCE / "sculptures.json").read_text(encoding="utf-8")))
                self.assertEqual([(m["value"], m["max"]) for m in page.find("meter")],
                                 [("20", "169"), ("54", "306"), ("122", "446"), ("89", "203")])

    def test_counts(self):
        rows = json.loads((SOURCE / "sculptures.json").read_text(encoding="utf-8"))
        self.assertEqual(len(rows), 82)
        self.assertEqual(sum(bool(day[1]) for day in rows), 72)
        self.assertEqual([sum(col) for col in zip(*(d[0] for d in rows))], [4091, 835, 409, 8, 942])
        sizes, depths = [0] * 5, [0] * 10
        for _, bins, _, _ in rows:
            for size, depth, count in bins:
                sizes[size] += count
                depths[depth] += count
        self.assertEqual(sizes, [400, 169, 306, 446, 203])
        self.assertEqual(depths, [267, 931, 215, 72, 26, 10, 0, 1, 1, 1])
        self.assertEqual(sum(depths[2:]), 326)
        self.assertEqual(sum(i * count for i, count in enumerate(depths)), 1755)
        self.assertEqual(sum((i - 1) * depths[i] for i in range(2, 10)), 498)
        actors = [item for day in rows for item in day[2]]
        pairs = [item for day in rows for item in day[3]]
        self.assertEqual(len(actors), 685)
        self.assertEqual(sum(a[1] for a in actors), 16871)
        self.assertEqual(sum(a[2] for a in actors), 105)
        self.assertEqual([sum(a[3] == flags for a in actors) for flags in range(4)], [148, 285, 174, 78])
        self.assertEqual((len(pairs), len({(a, b) for a, b, _ in pairs})), (1719, 183))
        self.assertEqual(sum(k for _, _, k in pairs), 10045)

    def test_rejects_bad_data(self):
        rows = json.loads((SOURCE / "sculptures.json").read_text(encoding="utf-8"))
        merges = json.loads((SOURCE / "rose-data.json").read_text(encoding="utf-8"))["merges"]
        day = next(i for i, d in enumerate(rows) if d[3])
        for field, wrong in (
            (0, [0, 0, 0, 0, True]), (0, [0, 0, 0, 0, 0, "name"]),
            (1, [[4, 10, 1]]), (1, [[2, 1, 1.5]]), (1, []),
            (2, [[1, "identifier", 1, 0]]), (2, [[30, 2, 1, 0]]), (2, [[1, 2, 1, 4]]),
            (3, [[1, 1, 1]]), (3, [[1, 30, 1]]), (3, {"a": 1}),
            (3, rows[day][3] * 2),
        ):
            with self.subTest(field=field, value=wrong):
                changed = copy.deepcopy(rows)
                changed[day][field] = wrong
                with self.assertRaises(ValueError):
                    validate(changed, merges)

    def test_links_and_controls(self):
        for path, page in self.pages.items():
            with self.subTest(path=path):
                ids = [a["id"] for _, a in page.tags if "id" in a]
                self.assertEqual(len(ids), len(set(ids)))
                for tag, attrs in page.tags:
                    for key in ("aria-controls", "aria-labelledby", "aria-describedby", "for", "popovertarget"):
                        for ref in attrs.get(key, "").split():
                            self.assertIn(ref, ids)
                    for key in ("href", "src", "srcset"):
                        if key not in attrs:
                            continue
                        ref = urlsplit(urljoin(SITE + path, attrs[key]))
                        if ref.scheme in ("mailto", "tel"):
                            continue
                        if ref.hostname != "neurogrex.de":
                            self.assertEqual(tag, "a", "Externe Ressource")
                            continue
                        if ref.path not in self.pages:
                            self.assertTrue((PUBLIC / ref.path.lstrip("/")).is_file(), ref.path)
                        elif ref.fragment:
                            target = self.pages[ref.path]
                            self.assertIn(ref.fragment, [a.get("id") for _, a in target.tags])

    def test_metadata(self):
        for lang in NAMES:
            for name in PAGES:
                with self.subTest(lang=lang, page=name):
                    path = url(lang, name)
                    page = self.pages[path]
                    robots = [a["content"] for a in page.find("meta") if a.get("name") == "robots"]
                    self.assertEqual("noindex" in ",".join(robots), name != "index")
                    if name == "404":
                        continue
                    links = page.find("link")
                    canonical = [a["href"] for a in links if a.get("rel") == "canonical"]
                    self.assertEqual(canonical, [SITE + path])
                    variants = {a["hreflang"]: a["href"] for a in links if a.get("rel") == "alternate"}
                    expected = {code: SITE + url(code, name) for code in NAMES}
                    expected["x-default"] = expected["en"]
                    self.assertEqual(variants, expected)


if __name__ == "__main__":
    unittest.main()
