"""Run with Playwright and Chromium installed. Only touches isolated test storage."""
from urllib.parse import parse_qs, urlsplit
import shutil
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
handler = partial(SimpleHTTPRequestHandler, directory=str(root))
server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
threading.Thread(target=server.serve_forever, daemon=True).start()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"),
                                 args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 375, "height": 667}, has_touch=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""if (!localStorage.getItem('moshimachi.yamashita.1')) {
        localStorage.setItem('moshimachi.yamashita.1',
            JSON.stringify([{x:-163,z:-149,k:4,q:0}]));
        localStorage.setItem('moshimachi.garden.1',
            JSON.stringify([{type:'wood',radius:30,points:[[-80,45]]}]));
    }""")
    page.goto(f"http://127.0.0.1:{server.server_port}/moshi/")

    def state():
        return page.evaluate("""['yamashita','garden'].map(k =>
            JSON.parse(localStorage.getItem('moshimachi.'+k+'.1')))""")

    def ready():
        page.wait_for_selector(".choices button", state="attached")

    ready()
    original = state()
    assert page.locator(".choices img").count() == 5
    page.tap("#build")
    page.get_by_role("button", name="水辺", exact=True).tap()
    assert page.locator(".choices button:visible").count() == 5
    page.get_by_role("button", name="噴水広場", exact=True).tap()
    assert "噴水広場" in page.inner_text("#hint")
    page.get_by_role("button", name="シンボル", exact=True).tap()
    assert page.locator(".choices button:visible").count() == 5
    page.get_by_role("button", name="音楽堂", exact=True).tap()
    page.touchscreen.tap(180, 280)
    page.tap("#home")
    assert page.is_visible("#editor")
    page.tap("#cancel")
    assert state() == original
    page.tap("#build")
    page.tap("#build")
    assert page.locator("#home").bounding_box()["y"] + 44 <= page.locator("#catalog").bounding_box()["y"]
    page.tap("#clearAll")
    page.tap("#keep")
    assert state() == original
    page.tap("#clearAll")
    page.tap("#erase")
    assert state() == [[], []]
    page.reload()
    ready()
    page.tap("#landscape")
    page.tap("#fill")
    assert state()[1]
    page.tap("#undo")
    assert state() == [[], []]
    assert page.inner_text("#undo") == "クリアを取り消す"
    page.tap("#undo")
    assert state() == original
    page.reload()
    ready()
    assert state() == original and page.is_disabled("#undo")
    # Draw in plan view and verify that reset restores both types of path.
    page.tap("#angles")
    page.tap("nav button:last-child")
    page.tap("#landscape")

    def draw(points):
        page.mouse.move(*points[0])
        page.mouse.down()
        for point in points[1:]:
            page.mouse.move(*point, steps=3)
        page.mouse.up()

    page.tap('[data-type="road"]')
    draw([(170, 180), (210, 300)])
    page.tap('[data-type="walk"]')
    page.tap("#routes button:nth-child(2)")
    draw([(210, 190), (160, 220), (160, 250), (170, 320)])
    paths = state()
    road, walk = paths[1][-2:]
    assert road["type"] == "road" and len(road["points"]) == 2
    assert walk["type"] == "walk" and len(walk["points"]) > 2
    page.tap("#routes button:nth-child(3)")
    draw([(170, 180), (210, 300)])
    page.tap("#arcCancel")
    assert state() == paths
    draw([(170, 180), (210, 300)])
    page.locator("#bend").fill("-25")
    page.tap("#arcOk")
    assert state()[1][-1]["mode"] == 4
    page.tap("#undo")
    assert state() == paths
    page.tap("#routes button:nth-child(4)")
    page.touchscreen.tap(190, 240)
    assert state()[1][-1]["type"] == "remove"
    page.tap("#undo")
    assert state() == paths
    page.tap("#build")
    page.tap("#clearAll")
    page.tap("#erase")
    assert state() == [[], []]
    page.tap("#undo")
    assert state() == paths
    # Share a real hand-drawn plan. A remix must not overwrite the local original.
    page.tap("#light")
    page.tap("#light")
    page.tap("#shoot")
    page.wait_for_selector("#photo[open]")
    page.select_option("#composition", "lot-0")
    page.tap("#compare")
    page.wait_for_function("!document.querySelector('#download').disabled")
    assert page.locator("#photo img").evaluate("img=>img.naturalHeight") == 1350
    assert page.is_disabled("#format")
    assert state() == paths
    page.tap("#compare")
    assert page.is_enabled("#format")
    page.fill("#concept", "海と空 & 横浜")
    page.select_option("#composition", "current")
    link = parse_qs(urlsplit(page.get_attribute("#xpost", "href")).query)["url"][0]
    assert "#p=" in link
    page.goto(f"http://127.0.0.1:{server.server_port}/moshi/?v=16#" + urlsplit(link).fragment)
    ready()
    assert page.inner_text("#light") == "夜景"
    assert page.inner_text("#planTitle") == "海と空 & 横浜"
    assert page.input_value("#composition") == "current"
    assert not page.is_visible("#build")
    page.tap("#remix")
    page.tap("#build")
    page.tap("#clearAll")
    page.tap("#erase")
    page.reload()
    ready()
    assert page.inner_text("#undo") == "クリアを取り消す"
    page.tap("#undo")
    assert state() == paths
    assert not errors, errors
    browser.close()
server.shutdown()
