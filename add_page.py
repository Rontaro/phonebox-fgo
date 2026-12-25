#!/usr/bin/env python3
"""Add (or remove) the FGO page and its Home tile on the PhoneBox agent of this computer.

Run it on the PC where PhoneBox runs: it talks to the local settings API on http://127.0.0.1:8765 only.
  python add_page.py                 add the "fgo" page (or update it) before the last page, and the Home tile
  python add_page.py --lang it       Italian text
  python add_page.py --region JP     the Japanese server (English names where Atlas Academy has them)
  python add_page.py --follow "Morgan, Oberon"   servants to follow: when they come next, on the page and the tile (NA)
  python add_page.py --no-tile       the page only
  python add_page.py --no-proxy      load the banners at full size from Atlas Academy, not through wsrv.nl
  python add_page.py --remove        remove the page, the tile and the shortcut again
  python add_page.py --agent http://127.0.0.1:8790   another agent on this PC (e.g. a test one on another port)
Before changing anything it saves the current settings, as the API returns them, to settings-backup-<time>.json
next to this file (keys and tokens are already left out by the API).

The tile is placed at the bottom right of the Home page (3 x 2); move it in the PhoneBox settings if that spot is
taken: a later run keeps where you put it. The "fgo-open" shortcut lets a tap on the tile open the page's gallery
on the banner it shows: it posts the banner number to the agent's own push API on 127.0.0.1.
"""
import argparse, json, os, sys, time, urllib.request

BASE = "http://127.0.0.1:8765"
HERE = os.path.dirname(os.path.abspath(__file__))
PAGE_ID, TILE_ID, SHORTCUT_ID = "fgo", "fgo-rateup", "fgo-open"


def html(name, lang, region, proxy, follow, consts):
    with open(os.path.join(HERE, name), encoding="utf-8") as f:
        h = f.read()
    h = h.replace("const LANG = 'en';", f"const LANG = {json.dumps(lang)};", 1)
    h = h.replace("const REGION = 'NA';", f"const REGION = {json.dumps(region)};", 1)
    h = h.replace("const FOLLOW = [];", f"const FOLLOW = {json.dumps(follow)};", 1)
    if not proxy:
        h = h.replace("const IMG_PROXY = true;", "const IMG_PROXY = false;", 1)
    for old, new in consts:
        h = h.replace(old, new, 1)
    return h


def shortcut(base):
    push = f"{base}/api/push/{SHORTCUT_ID}?ttl=30"
    if sys.platform == "win32":
        # conhost --headless: no console window flashes on the PC when the tile is tapped
        cmd = r"C:\Windows\System32\conhost.exe"
        args = rf"--headless C:\Windows\System32\curl.exe -s -X POST {push} -H Content-Type:text/plain --data {{value}}"
    else:
        cmd, args = "curl", f"-s -X POST {push} -H Content-Type:text/plain --data {{value}}"
    return {"id": SHORTCUT_ID, "label": "FGO rate-up", "icon": "\u2694\ufe0f", "color": "#fbbf24", "cmd": cmd, "args": args,
            "toggle": False, "value": {"min": 1, "max": 50, "step": 1}}


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--remove", action="store_true", help="remove the page, the Home tile and the shortcut")
    ap.add_argument("--title", default="FGO", help="page title")
    ap.add_argument("--lang", default="en", choices=["en", "it"], help="text language")
    ap.add_argument("--region", default="NA", choices=["NA", "JP"], help="game server")
    ap.add_argument("--follow", default="", metavar="NAMES", help='servants to follow, separated by commas: "Morgan, Oberon"')
    ap.add_argument("--no-tile", action="store_true", help="do not add the Home tile")
    ap.add_argument("--no-proxy", action="store_true", help="do not resize the banners through wsrv.nl")
    ap.add_argument("--agent", default=BASE, help="the agent's address, on this PC (default %(default)s)")
    a = ap.parse_args()
    base = a.agent.rstrip("/")
    # "<" would end the widget's script early if a name held "</script"
    follow = [n.strip() for n in a.follow.replace("<", "").split(",") if n.strip()]
    if not base.startswith(("http://127.0.0.1:", "http://localhost:")):
        ap.error("--agent must be the agent on this PC: http://127.0.0.1:<port>")

    with urllib.request.urlopen(base + "/api/settings") as r:
        version = r.headers["X-Config-Version"]
        raw = r.read()
    s = json.loads(raw.decode("utf-8"))
    backup = os.path.join(HERE, time.strftime("settings-backup-%Y%m%d-%H%M%S.json"))
    with open(backup, "wb") as f:
        f.write(raw)

    old = next((p for p in s["pages"] if p["id"] == PAGE_ID), None)
    pages = [p for p in s["pages"] if p["id"] != PAGE_ID]
    home = next((p for p in pages if p["id"] == "home"), None)
    tile = next((w for w in home["widgets"] if w["id"] == TILE_ID), None) if home else None
    if home:
        home["widgets"] = [w for w in home["widgets"] if w["id"] != TILE_ID]
    s["shortcuts"] = [x for x in s.get("shortcuts", []) if x["id"] != SHORTCUT_ID]

    if not a.remove:
        page = old or {"id": PAGE_ID, "enabled": True, "widgets": []}
        # the panel does not see touches inside a widget's frame, so it would go back home while you read
        page.update(title=a.title if a.title != "FGO" or a.region == "NA" else "FGO JP", icon="\u2694\ufe0f", idleSec=900)
        # where it was, else before the last page (the panel wraps from the last page to the first)
        at = next((i for i, p in enumerate(s["pages"]) if p["id"] == PAGE_ID), max(len(pages) - 1, 0))
        pages.insert(min(at, len(pages)), page)
        enabled = [p["id"] for p in pages if p.get("enabled", True)]
        i = enabled.index(PAGE_ID)
        nav = {"prev": enabled[i - 1], "next": enabled[(i + 1) % len(enabled)]}
        body = html("fgo-page.html", a.lang, a.region, not a.no_proxy, follow,
                    [("const NAV = { prev: '', next: '' };", "const NAV = " + json.dumps(nav) + ";")])
        w = next((w for w in page["widgets"] if w["id"] == "w"), None)
        if w is None:
            page["widgets"].append({"id": "w", "type": "html", "x": 0, "y": 0, "w": 12, "h": 6,
                                    "options": {"html": body, "transparent": True}})
        else:
            w.setdefault("options", {}).update(html=body, transparent=True)
        if home and not a.no_tile:
            body = html("fgo-widget.html", a.lang, a.region, not a.no_proxy, follow,
                        [("const PAGE = 'fgo';", "const PAGE = " + json.dumps(PAGE_ID) + ";")])
            tile = tile or {"id": TILE_ID, "type": "html", "x": 9, "y": 4, "w": 3, "h": 2, "options": {}}
            tile.setdefault("options", {}).update(html=body, transparent=True)
            home["widgets"].append(tile)
        s["shortcuts"].append(shortcut(base))
    s["pages"] = pages

    req = urllib.request.Request(base + "/api/settings", data=json.dumps(s).encode("utf-8"), method="PUT",
                                 headers={"Content-Type": "application/json", "X-Config-Version": version})
    with urllib.request.urlopen(req) as r:
        print(("removed" if a.remove else "saved") + f" (HTTP {r.status}); previous settings in {backup}")
        if not a.remove and not home and not a.no_tile:
            print("no page with id 'home': the tile was not added")


if __name__ == "__main__":
    main()
