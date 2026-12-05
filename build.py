#!/usr/bin/env python3
"""Builds fgo-page.html and fgo-widget.html from src/: each {{name}} is replaced by src/<name>, so the two files can be
pasted into a Custom HTML widget as they are. Run it after changing anything in src/."""
import os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))


def read(rel):
    with open(os.path.join(HERE, rel), encoding="utf-8") as f:
        return f.read()


for src, out in (("src/page.html", "fgo-page.html"), ("src/widget.html", "fgo-widget.html")):
    html = re.sub(r"\{\{([\w.-]+)\}\}", lambda m: read("src/" + m.group(1)).rstrip("\n"), read(src))
    if "{{" in html:
        sys.exit(f"{src}: unknown placeholder")
    with open(os.path.join(HERE, out), "w", encoding="utf-8", newline="\n") as f:
        f.write(html)
    print(f"{out}: {len(html.encode('utf-8')) // 1024} KB")
