"""Browser checks for the portfolio. Start the site (npm start), then: python tests/site_check.py"""
import pathlib, sys
from playwright.sync_api import sync_playwright

BASE = "http://localhost:8000/"
SHOTS = pathlib.Path(__file__).parent / "screenshots"
results = []

def check(area, name, ok, detail=""):
    results.append((area, name, bool(ok), "" if ok else str(detail)))

def load(browser, width, height=800, **kw):
    ctx = browser.new_context(viewport={"width": width, "height": height}, **kw)
    page = ctx.new_page()
    page.problems = []
    page.on("console", lambda m: m.type == "error" and page.problems.append(m.text))
    page.on("pageerror", lambda e: page.problems.append(str(e)))
    page.on("response", lambda r: r.status >= 400 and page.problems.append(f"{r.status} {r.url}"))
    page.goto(BASE, wait_until="networkidle")
    page.wait_for_selector(".rl")
    return ctx, page

def scroll_all(page):
    for y in range(0, page.evaluate("document.body.scrollHeight"), 300):
        page.evaluate(f"window.scrollTo({{top:{y},behavior:'instant'}})")
        page.wait_for_timeout(60)
    page.wait_for_timeout(1500)

def layout(browser):
    for width in (360, 390, 768, 1440):
        ctx, page = load(browser, width)
        scroll_all(page)
        area = f"{width}px"
        check(area, "No errors or missing files", not page.problems, page.problems)
        check(area, "All sections loaded", page.locator(".mount-loading:visible").count() == 0)
        wide = page.evaluate("""() => [...document.querySelectorAll('body *')]
            .filter(e => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1 && getComputedStyle(e).position !== 'absolute')
            .slice(0,5).map(e => e.tagName + '.' + e.className)""")
        check(area, "Nothing runs off the side", not wide, wide)
        broken = page.evaluate("[...document.images].filter(i => !i.complete || !i.naturalWidth).map(i => i.src)")
        check(area, "Images load", not broken, broken)
        small = page.evaluate("""() => [...document.querySelectorAll('a.btn, button, summary')]
            .filter(e => e.offsetParent && e.getBoundingClientRect().height < 44)
            .map(e => e.textContent.trim() + ' (' + Math.round(e.getBoundingClientRect().height) + 'px)')""")
        check(area, "Buttons are at least 44px tall", not small, small)
        page.screenshot(path=SHOTS / f"page-{width}.png", full_page=True)
        ctx.close()

def links(browser):
    ctx, page = load(browser, 1440)
    dead = page.evaluate("""[...document.querySelectorAll('a[href^="#"]')].map(a => a.getAttribute('href')).filter(h => !document.getElementById(h.slice(1)))""")
    check("Links", "In-page links have a target", not dead, dead)
    for href in sorted(set(page.eval_on_selector_all('a[href^="assets/"]', "a => a.map(x => x.getAttribute('href'))"))):
        r = page.request.get(BASE + href)
        check("Links", f"Download works: {href}", r.ok and r.body()[:4] == b"%PDF", r.status)
    ctx.close()

def redlines(browser):
    ctx, page = load(browser, 1440)
    rl = page.locator(".rl")
    note, old = rl.locator(".rl-note").first, rl.locator(".rl-old")
    check("Redlines", "Waits 'as found' before being scrolled to", "is-found" in rl.get_attribute("class"))
    rl.evaluate("e => e.scrollIntoView({block:'start', behavior:'instant'})")
    page.wait_for_timeout(4000)
    check("Redlines", "Marks itself up when seen", note.is_visible() and not old.is_visible())
    rl.get_by_role("button", name="As found").click()
    page.wait_for_timeout(900)
    check("Redlines", "'As found' shows the legacy system", old.is_visible() and not note.is_visible())
    page.screenshot(path=SHOTS / "redlines-found.png")
    rl.get_by_role("button", name="As deployed").press("Enter")
    page.wait_for_timeout(2500)
    check("Redlines", "'As deployed' works from the keyboard", note.is_visible() and not old.is_visible())
    page.screenshot(path=SHOTS / "redlines-deployed.png")
    ctx.close()
    ctx, page = load(browser, 1440, reduced_motion="reduce")
    check("Redlines", "Reduced motion opens fully marked up", page.locator(".rl-note").first.is_visible())
    ctx.close()

def controls(browser):
    ctx, page = load(browser, 390)
    menu = page.locator(".nav-toggle")
    menu.click()
    check("Menu", "Opens on a phone", page.locator(".nav-links").is_visible())
    page.keyboard.press("Escape")
    check("Menu", "Closes with Escape", not page.locator(".nav-links").is_visible())
    menu.click()
    page.locator(".nav-links a[href='#work']").click()
    check("Menu", "Closes after choosing a link", not page.locator(".nav-links").is_visible())
    ctx.close()
    ctx, page = load(browser, 1440)
    ctx.grant_permissions(["clipboard-read", "clipboard-write"])
    spec = page.locator("details.more").first
    for label, want in (("opens", True), ("closes", False)):
        spec.locator("summary").click()
        page.wait_for_timeout(700)
        check("Case studies", f"Full specification {label}", spec.evaluate("e => e.open") is want)
    page.locator("#copy-email").click()
    page.wait_for_timeout(300)
    copied = page.evaluate("navigator.clipboard.readText()")
    check("Contact", "Copy email puts the address on the clipboard", copied == page.locator("#copy-email").get_attribute("data-email"), copied)
    ctx.close()

SHOTS.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch()
    for test in (layout, links, redlines, controls):
        try:
            test(browser)
        except Exception as e:
            check(test.__name__, "Test ran to the end", False, str(e).splitlines()[0])
    browser.close()

failed = [r for r in results if not r[2]]
lines = ["# Website test report", "", f"{len(results) - len(failed)} of {len(results)} checks passed, in Chromium.", "",
         "| Area | Check | Result | Detail |", "|---|---|---|---|"]
lines += [f"| {a} | {n} | {'Pass' if ok else '**Fail**'} | {d.replace('|', '/')} |" for a, n, ok, d in results]
(pathlib.Path(__file__).parent / "report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
print("\n".join(lines))
sys.exit(1 if failed else 0)
