"""Optionaler Offline-Browsertest. Installation und Aufruf siehe README."""
import argparse
import mimetypes
from pathlib import Path
from urllib.parse import urlsplit

PUBLIC = Path(__file__).resolve().parents[1] / "public"
ORIGIN = "https://neurogrex.invalid"
HEADERS = dict(line.strip().split(": ", 1) for line in
               (PUBLIC / "_headers").read_text(encoding="utf-8").split("\n\n")[0].splitlines()[1:])
NO_GL = """
const get = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = function(type, ...parameters) {
    return type.startsWith("webgl") ? null : get.call(this, type, ...parameters);
};
"""


def check(browser, javascript):
    errors = []

    def serve(route):
        url = route.request.url
        path = urlsplit(url).path.lstrip("/")
        file = (PUBLIC / (path if "." in path else path + ".html")).resolve()
        if not url.startswith(ORIGIN + "/") or PUBLIC not in file.parents or not file.is_file():
            errors.append(url)
            return route.abort()
        route.fulfill(body=file.read_bytes(), headers=HEADERS,
                      content_type=mimetypes.guess_type(file)[0] or "application/octet-stream")

    context = browser.new_context(java_script_enabled=javascript, service_workers="block",
                                  viewport={"width": 390, "height": 844})
    context.route("**/*", serve)
    if javascript:
        context.add_init_script(NO_GL)
    page = context.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(12000)
    for name in ("rose", "sculptures"):
        page.goto(ORIGIN + "/de/" + name)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        slider = page.locator("#history")
        if not javascript:
            assert not slider.is_visible() and page.locator("#still").is_visible()
            images = page.locator("main img")
            assert images.count() == (1 if name == "rose" else 2)
            assert images.evaluate_all("imgs => imgs.every(i => i.complete && i.naturalWidth > 0)")
            if name == "sculptures":
                assert page.locator(".periods").is_visible() and page.locator("table").is_visible()
            continue

        page.wait_for_selector("body.ready #model")
        page.wait_for_function("""() => {
            const c = document.querySelector("canvas");
            const ctx = c.getContext("2d");
            return ctx && ctx.getImageData(0, 0, c.width, c.height).data.some(v => v);
        }""")
        slider.press("Home")
        assert page.locator("#day").text_content() == "0"
        page.locator("#next").click()
        assert slider.input_value() == "1"
        slider.press("End")
        # Am Jahreswechsel darf der Regler weder einen Tag auslassen noch lokal umspringen.
        for day, expected in (("85", "2027-01-01"), ("84", "2026-12-31"), ("85", "2027-01-01")):
            if slider.input_value() != day:
                slider.press("ArrowLeft" if day == "84" else "ArrowRight")
            assert slider.input_value() == day and page.locator("#date").get_attribute("datetime") == expected
            pr_count = "#total" if name == "rose" else '[data-count="prs"]'
            assert page.locator(pr_count).text_content() == ("1.551" if day == "84" else "1.562")
        if name == "sculptures":
            trace = page.locator("#trace")
            group = page.locator("#strands option").last
            assert group.text_content() == trace.get_attribute("data-group")
            trace.select_option(value=group.get_attribute("value"))
            page.locator("#prev").click()
            day = slider.input_value()
            page.locator("#to-shell").click()
            assert page.url.endswith("#nautilus") and slider.input_value() == day
            assert trace.input_value() == group.get_attribute("value")
            assert page.locator("#locales a").evaluate_all("links => links.every(a => a.hash === '#nautilus')")
            page.locator("#intersect").click()
            assert slider.input_value() == slider.get_attribute("max")
            assert trace.input_value() == page.locator("#trace option[data-note]").last.get_attribute("value")
            assert "90" in page.locator("#summary").text_content()
            page.locator("#clear").click()
            assert trace.input_value() == "-1"
    if javascript:
        page.goto(ORIGIN + "/de/praxis")
        gallery = page.locator("nav.galerie")
        gallery.scroll_into_view_if_needed()
        page.wait_for_function("""() => [...document.querySelectorAll('nav.galerie img')]
            .every(img => img.complete && img.naturalWidth)""")
        # In WebKit blieben nach Breitenwechseln gelegentlich alte Zeilenhöhen stehen.
        for width in (320, 390, 810, 375):
            page.set_viewport_size({"width": width, "height": 844})
            assert gallery.evaluate("""nav => {
                const end = nav.getBoundingClientRect().bottom;
                return Math.abs(nav.lastElementChild.getBoundingClientRect().bottom - end) < 1;
            }"""), width
    context.close()
    assert not errors, errors


if __name__ == "__main__":
    from playwright.sync_api import sync_playwright

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser", choices=("chromium", "firefox", "webkit"), default="chromium")
    parser.add_argument("--executable-path")
    args = parser.parse_args()
    with sync_playwright() as pw:
        engine = getattr(pw, args.browser)
        with engine.launch(executable_path=args.executable_path) as browser:
            check(browser, javascript=False)
            check(browser, javascript=True)
    print(args.browser, "· Standbilder ohne JavaScript und Bedienung ohne WebGL geprüft")
