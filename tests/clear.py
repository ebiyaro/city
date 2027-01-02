"""Run with Playwright and Chromium installed. Only touches isolated test storage."""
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
    assert not errors, errors
    browser.close()
server.shutdown()
