#!/usr/bin/env python3
"""
CogniPak game gate: opens a built game, presses Start, fails on any error.

Setup (once):  pip install pillow playwright && python3 -m playwright install chromium
Usage:         python3 tools/probe.py games/quick-tap/dist
               python3 tools/probe.py games/focus-finder/dist
Exit code 0 = PASS, 1 = FAIL. A phase is NOT done until this passes.
"""
import sys, threading, http.server, socketserver, functools
from playwright.sync_api import sync_playwright

dist = sys.argv[1] if len(sys.argv) > 1 else "dist"
PORT = 8799

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a, **k): pass
handler = functools.partial(Quiet, directory=dist)
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.TCPServer(("127.0.0.1", PORT), handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()

problems = []
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-webgl",
                                "--ignore-gpu-blocklist", "--no-sandbox"])
    # two viewports: desktop landscape + small phone landscape (Start button must stay reachable)
    for name, vp in (("desktop", (1000, 650)), ("phone-landscape", (740, 360))):
        pg = b.new_page(viewport={"width": vp[0], "height": vp[1]})
        pg.on("pageerror", lambda e, n=name: problems.append(f"[{n}] pageerror: {str(e)[:160]}"))
        pg.on("response", lambda r, n=name: problems.append(f"[{n}] HTTP {r.status}: {r.url[-90:]}")
              if r.status >= 400 and "127.0.0.1" in r.url else None)
        pg.on("console", lambda m, n=name: problems.append(f"[{n}] console.error: {m.text[:160]}")
              if m.type == "error" and "ERR_NAME_NOT_RESOLVED" not in m.text else None)
        pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="load")
        pg.wait_for_timeout(2500)
        # 1) menu card must exist inside #app and Start must be reachable by scrolling.
        #    (JS click on purpose: software WebGL renders slowly and starves Playwright's actionability checks)
        if not pg.evaluate("!!document.querySelector('#app #overlay #start-btn')"):
            problems.append(f"[{name}] #overlay/#start-btn is not inside #app (broken HTML nesting?)")
        else:
            reach = pg.evaluate("""() => { const e=document.querySelector('#start-btn'); e.scrollIntoView({block:'center'});
                const r=e.getBoundingClientRect(); return r.top>=0 && r.bottom<=innerHeight && r.width>0; }""")
            if not reach:
                problems.append(f"[{name}] Start button cannot be scrolled into view (menu clipped)")
            pg.evaluate("document.querySelector('#start-btn').click()")
        pg.wait_for_timeout(5000)
        # 2) HUD must be visible and the 3D scene must actually be drawn (not a flat blank canvas)
        if pg.evaluate("getComputedStyle(document.querySelector('#hud')).display") == "none":
            problems.append(f"[{name}] HUD not visible after Start")
        shot = f"/tmp/probe_{name}.png"
        pg.screenshot(path=shot)
        from PIL import Image
        im = Image.open(shot).convert("RGB").resize((120, 80))
        if len(set(im.get_flattened_data() if hasattr(im,'get_flattened_data') else im.getdata())) < 300:
            problems.append(f"[{name}] 3D scene looks blank (render loop dead?)")
        pg.close()
    b.close()
srv.shutdown()

problems = sorted(set(problems))
if problems:
    print("FAIL"); [print("  -", x) for x in problems]; sys.exit(1)
print("PASS (screenshots: /tmp/probe_desktop.png, /tmp/probe_phone-landscape.png)")
