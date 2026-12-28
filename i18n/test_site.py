"""Regressionstests für die ausgelieferten Dateien, ohne Netz oder Zusatzpakete."""
import base64
import hashlib
import unittest
from datetime import date
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit

from render import PUBLIC, NAMES, PAGES, SITE, url


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.tags = []
        self.feed(path.read_text(encoding="utf-8"))
        self.close()

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))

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
                    if name != "rose":
                        self.assertFalse(page.find("script"))

    def test_sculpture(self):
        digest = hashlib.sha256((PUBLIC / "rose.js").read_bytes()).digest()
        integrity = "sha256-" + base64.b64encode(digest).decode("ascii")
        headers = (PUBLIC / "_headers").read_text(encoding="utf-8")
        self.assertIn(f"default-src 'none'; script-src '{integrity}';", headers)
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
                self.assertEqual({b["data-mode"] for b in page.find("button") if "data-mode" in b},
                                 {"both", "rose", "strata"})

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
