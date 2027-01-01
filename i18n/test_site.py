"""Regressionstests für die ausgelieferten Dateien, ohne Netz oder Zusatzpakete."""
import base64
import copy
import hashlib
import json
import unittest
from datetime import date, timedelta
from html.parser import HTMLParser
from unittest.mock import patch
from urllib.parse import urljoin, urlsplit

from prepare_traces import prepare
from report import report_fields
from render import CONTACT_EMAIL, PUBLIC, SOURCE, NAMES, PAGES, SITE, sculpture, url
from sculptures import LEVELS, MAX_TRACKS, classes, validate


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
        cls.gallery = json.loads((SOURCE / "sculptures.json").read_text(encoding="utf-8"))
        cls.rose = json.loads((SOURCE / "rose-data.json").read_text(encoding="utf-8"))
        cls.report = json.loads((SOURCE / "report.json").read_text(encoding="utf-8"))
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
            for name in PAGES:
                with self.subTest(lang=lang, page=name):
                    page = self.pages[url(lang, name)]
                    links = [a["href"] for a in page.find("a")]
                    mail = [link for link in links if urlsplit(link).scheme == "mailto"]
                    phone = [link for link in links if urlsplit(link).scheme == "tel"]
                    legal = name in ("impressum", "datenschutz")
                    self.assertEqual(mail, ["mailto:" + CONTACT_EMAIL] if legal else [])
                    self.assertEqual(CONTACT_EMAIL in "".join(page.strings), legal)
                    self.assertEqual(len(phone), 1 if name == "impressum" else 0)
                    self.assertFalse(page.find("form"))

    def test_project_navigation(self):
        for lang in NAMES:
            with self.subTest(lang=lang):
                home = self.pages[url(lang, "index")]
                catalog = json.loads((SOURCE / f"{lang}.json").read_text(encoding="utf-8"))
                self.assertIn(catalog["private_project"], home.strings)
                self.assertEqual([a["href"] for a in home.find("a") if a.get("class") == "knopf"],
                                 ["#ablauf"])
                report = self.pages[url(lang, "praxis")]
                self.assertIn(catalog["reflection_title"].format(art_days=85), report.strings)
                self.assertIn(url(lang, "quality") + "#specialists", [a["href"] for a in report.find("a")])
                article = self.pages[url(lang, "quality")]
                self.assertIn(url(lang, "index") + "#galerie", [a["href"] for a in article.find("a")])
                for page in (home, report, article):
                    fragments = {urlsplit(a["href"]).fragment for a in page.find("a")}
                    self.assertFalse(fragments & {"kontakt", "pilot", "einfuehrung"})

    def test_report_and_dashboard(self):
        for lang in NAMES:
            with self.subTest(lang=lang):
                home = self.pages[url(lang, "index")]
                report = self.pages[url(lang, "praxis")]
                for page in (home, report):
                    self.assertIn("741", page.strings)
                    self.assertEqual([el["datetime"] for el in page.find("time")],
                                     ["2027-01-01T11:48:19+01:00", self.rose["end"]])
                    self.assertNotRegex("".join(page.strings), r"\{\w+\}")
                snapshots = [el for el in report.find("input") if el.get("name") == "zeitpunkt"]
                self.assertEqual([el["aria-controls"] for el in snapshots], [f"p{i}" for i in range(7)])
                self.assertEqual([el["id"] for el in snapshots if "checked" in el], ["z6"])
                sep = {"en": ",", "de": ".", "nl": ".", "fr": "\u202f"}[lang]
                for n in (1562, 20872, 551000, 573000, 332000, 176000, 65000):
                    self.assertIn(f"{n:,}".replace(",", sep), report.strings)
                self.assertIn("78.0%" if lang == "en" else "78,0%",
                              [s.replace("\u2009", "").replace("\xa0", "") for s in report.strings])
                # Die Pfade füllen ganze Reihen und jeweils eine angefangene Reihe.
                paths = [el["d"] for el in report.find("path") if el["d"].startswith("M0 0H528V")]
                self.assertEqual(paths, ["M0 0H528V168H240V180H0Z", "M0 0H528V60H60V72H0Z",
                                         "M0 0H528V84H264V96H0Z", "M0 0H528V132H216V144H0Z",
                                         "M0 0H528V144H468V156H0Z"])
                ranks = [44 * (int(el["y"]) // 12) + int(el["x"]) // 12 + 1
                         for el in report.find("use") if el["href"] == "#raute"]
                self.assertEqual(ranks, [22, 25, 38, 245, 291, 407])

    def test_report_consistency(self):
        def fields(**changes):
            return report_fields(dict(self.report, **changes), self.rose["end"], sum(self.rose["merges"]),
                                 1155, "en", ",", "h", "min")

        values = fields()
        self.assertEqual([values[f"tested_count{h}"] for h in (4, 8, 24, 48)], ["222", "325", "496", "561"])
        self.assertEqual([values[f"later_count{h}"] for h in (4, 8, 24, 48)], ["411", "306", "134", "69"])
        self.assertIn('class="ab48"', fields(unchanged_test_ranks=[503])["diamonds"])
        for invalid in (dict(as_of="2026-12-31T23:59:59+01:00"), dict(sample=0), dict(opened=1561),
                        dict(app_with_tests=685), dict(unchanged_test_ranks=[5, 5]),
                        dict(name="extra"), dict(passed=True), dict(skipped=-1),
                        dict(under_hours={"4": 500, "8": 330, "24": 502, "48": 567})):
            with self.assertRaises(ValueError):
                fields(**invalid)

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

    def test_specialist_roles(self):
        for lang in NAMES:
            with self.subTest(lang=lang):
                home = self.pages[url(lang, "index")]
                article = self.pages[url(lang, "quality")]
                target = url(lang, "quality") + "#specialists"
                self.assertIn(target, [link["href"] for link in home.find("a")])
                # Jede Fachfrage soll beim passenden Beispiel stehen.
                catalog = json.loads((SOURCE / f"{lang}.json").read_text(encoding="utf-8"))
                words = [s.strip() for s in article.strings if s.strip()]
                for role in ("q_safety", "q_sql", "q_brand"):
                    start = words.index(catalog[role])
                    self.assertEqual(words[start + 1:start + 3],
                                     [catalog[role + "_question"], catalog[role + "_case"]])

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
                self.assertEqual((start, end, days), (date(2026, 10, 8), date(2027, 1, 1), 85))
                slider = page.find("input")[0]
                self.assertEqual([slider[k] for k in ("min", "max", "step", "value")],
                                 ["0", str(days), "1", str(days)])
                merges = list(map(int, main["data-merges"].split()))
                choices = list(map(int, main["data-decisions"].split()))
                self.assertEqual((len(merges), len(choices)), (days + 1, days + 1))
                self.assertEqual(merges[:8], [0] * 7 + [4])
                self.assertEqual((sum(merges), sum(choices)), (1562, 741))
                petals = [list(map(int, group.split(","))) for group in main["data-petals"].split()]
                self.assertEqual(len(petals), 42)
                self.assertEqual(sum(group[0] for group in petals), sum(merges))
                catalog = json.loads((SOURCE / f"{lang}.json").read_text(encoding="utf-8"))
                total = {"en": "1,562", "de": "1.562", "nl": "1.562", "fr": "1 562"}[lang]
                self.assertIn(catalog["art_petals"].format(art_total=total), page.strings)
                self.assertEqual({b["data-mode"] for b in page.find("button") if "data-mode" in b},
                                 {"both", "rose", "strata"})

    def test_long_rose(self):
        for length in (91, 365):
            data = copy.deepcopy(self.rose)
            data["end"] = (date.fromisoformat(data["start"]) + timedelta(days=length)).isoformat()
            for field in ("merges", "decisions"):
                data[field].extend([0] * (length + 1 - len(data[field])))
            with self.subTest(days=length), patch("render.json.loads", return_value=data):
                self.assertEqual(sculpture(), (data, length))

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
                self.assertEqual([slider[k] for k in ("min", "max", "step", "value")], ["0", "85", "1", "85"])
                rose = self.pages[url(lang, "rose")].find("main")[0]
                data = page.find("main")[0]
                self.assertEqual(data["data-start"], rose["data-start"])
                self.assertRegex(data["data-records"], r"^[0-9,\[\]]+$")
                rows = json.loads(data["data-records"])
                validate(self.gallery, list(map(int, rose["data-merges"].split())))
                self.assertEqual(rows, self.gallery["days"])
                self.assertEqual(list(map(int, data["data-levels"].split())), list(LEVELS))
                self.assertEqual(page.find("select")[0]["data-grouped"], str(self.gallery["grouped"]))
                filters = [int(el["value"]) for el in page.find("option") if "data-note" in el]
                self.assertEqual(filters, [MAX_TRACKS, MAX_TRACKS + 1, MAX_TRACKS + 2])
                self.assertEqual([el["datetime"] for el in page.find("time")[1:]],
                                 ["2026-10-08", "2026-11-19", "2026-11-20", "2027-01-01"])
                text = " ".join(page.strings).replace(" ", "")
                for label in ("65 / 115", "25 / 98", "57%", "26%"):
                    self.assertIn(label, text)
                self.assertNotRegex(text, r"\{\w+\}|(?i:anonym|anoniem)")
                self.assertEqual([(m["value"], m["max"]) for m in page.find("meter")],
                                 [("20", "172"), ("54", "310"), ("123", "460"), ("90", "213")])

    def test_counts(self):
        rows = self.gallery["days"]
        self.assertEqual(classes(rows[:43]), [(15, 118), (50, 233), (108, 341), (65, 115)])
        self.assertEqual(classes(rows[43:]), [(5, 54), (4, 77), (15, 119), (25, 98)])
        self.assertEqual(len(rows), 86)
        self.assertEqual(sum(bool(day[1]) for day in rows), 76)
        self.assertEqual([sum(col) for col in zip(*(d[0] for d in rows))], [4163, 836, 410, 8, 969])
        sizes, depths = [0] * 5, [0] * 10
        for _, bins, _, _ in rows:
            for size, depth, count in bins:
                sizes[size] += count
                depths[depth] += count
        self.assertEqual(sizes, [407, 172, 310, 460, 213])
        self.assertEqual(depths, [270, 964, 217, 72, 26, 10, 0, 1, 1, 1])
        self.assertEqual(sum(depths[2:]), 328)
        self.assertEqual(sum(i * count for i, count in enumerate(depths)), 1792)
        self.assertEqual(sum((i - 1) * depths[i] for i in range(2, 10)), 500)
        actors = [item for day in rows for item in day[2]]
        pairs = [item for day in rows for item in day[3]]
        self.assertEqual((self.gallery["sources"], self.gallery["grouped"]), (29, 7))
        self.assertEqual((self.gallery["posts"], self.gallery["requests"]), (17361, 115))
        self.assertEqual(len(actors), 721)
        self.assertEqual(sum(a[2] for a in actors), 31)
        self.assertEqual([sum(a[3] == flags for a in actors) for flags in range(4)], [161, 300, 182, 78])
        self.assertEqual((len(pairs), len({(a, b) for a, b, _ in pairs})), (1786, 169))

    def test_prepare_traces(self):
        actors = [[i, 128, 0, 0] for i in range(1, 31)]
        rare = [[31, 5, 3, 1], [32, 3, 1, 2]]
        links = [[1, 31, 4], [1, 32, 2], [31, 32, 1]]
        rows = [
            [[0, 0, 0, 0, 0], [], actors + [[31, 0, 2, 0]], [[1, 2, 1]]],
            [[10, 0, 0, 0, 0], [[4, 10, 1]], actors + rare, links],
        ] + [[[0, 0, 0, 0, 0], [[1, 0, 1]], actors, []]] * 2
        data = prepare(rows, [0, 1, 1, 1])
        self.assertEqual((data["sources"], data["grouped"]), (32, 2))
        self.assertEqual((data["posts"], data["requests"]), (4 * 30 * 128 + 8, 6))
        first, second = data["days"][:2]
        self.assertEqual(len(first[2]), 30)
        self.assertEqual(first[2][0], [1, 7, 0, 0])
        self.assertFalse(first[3])
        self.assertEqual(second[2][-1], [31, 3, 1, 3])
        self.assertEqual(len(second[3]), 1)
        self.assertEqual(second[3][0][1:], [31, 1])
        second[3][0][-1] = 2
        with self.assertRaises(ValueError):
            validate(data, [0, 1, 1, 1])

    def test_rejects_bad_data(self):
        rows = self.gallery["days"]
        merges = self.rose["merges"]
        exposed = copy.deepcopy(self.gallery)
        exposed.update(sources=24, grouped=0)
        exposed["days"][0][2].append([24, 1, 0, 0])
        for invalid in (rows, exposed, dict(self.gallery, extra="name"), dict(self.gallery, grouped=1),
                        dict(self.gallery, sources=True), dict(self.gallery, posts=1),
                        dict(self.gallery, requests=-1), dict(self.gallery, sources=31)):
            with self.assertRaises(ValueError):
                validate(invalid, merges)
        day = next(i for i, d in enumerate(rows) if d[3])
        for field, wrong in (
            (0, [0, 0, 0, 0, True]), (0, [0, 0, 0, 0, 0, "name"]),
            (1, [[4, 100000, 1]]), (1, [[2, 1, 1.5]]), (1, []),
            (2, [[1, 8, 0, 0]]), (2, [[1, 1, 2, 0]]), (2, rows[day][2] * 2),
            (2, [[1, "identifier", 1, 0]]), (2, [[30, 2, 1, 0]]), (2, [[1, 2, 1, 4]]),
            (3, [[1, 1, 1]]), (3, [[1, 30, 1]]), (3, {"a": 1}),
            (3, rows[day][3] * 2),
        ):
            with self.subTest(field=field, value=wrong):
                changed = copy.deepcopy(self.gallery)
                changed["days"][day][field] = wrong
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
