#!/usr/bin/env python3
"""Preview the site and the neighboring paper-release checkout on loopback.

Run with python3 scripts/preview.py [--port 8766]. Requires markdown-it-py.
Restart after adding files or refreshing the site manifest.
"""
import argparse
from collections import defaultdict
from html import escape
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import mimetypes
import os
from pathlib import Path
import re
import stat
import subprocess
from urllib.parse import quote, unquote

from markdown_it import MarkdownIt


SITE = Path(__file__).resolve().parents[1]
CODE = SITE.parent / "OSNativeAgent-paper-release"
GITHUB = "https://github.com/FreedomIntelligence/OSNativeAgent"
PROJECT = "https://qiming-zhu.github.io/OSNativeAgent-trajectories/"


def read(root, path):
    """Open a regular file without following links in any path component."""
    parts = path.split("/")
    if any(p in ("", ".", "..", ".git") for p in parts):
        raise FileNotFoundError
    directory = os.O_DIRECTORY | os.O_NOFOLLOW | os.O_RDONLY
    fd = os.open(root, directory)
    try:
        for part in parts[:-1]:
            child = os.open(part, directory, dir_fd=fd)
            os.close(fd)
            fd = child
        file = os.open(parts[-1], os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=fd)
        with os.fdopen(file, "rb") as stream:
            if not stat.S_ISREG(os.fstat(file).st_mode):
                raise FileNotFoundError
            return stream.read()
    finally:
        os.close(fd)


def inventory():
    manifest = json.loads(read(SITE, "manifest.json"))
    site = {item["path"] for item in manifest["files"] + manifest["images"]}
    site.update({"manifest.json", "LICENSE"})
    if CODE.is_symlink():
        raise ValueError("The release checkout must be a real directory")
    if not (CODE / ".git").exists():
        raise ValueError("Expected the neighboring paper-release Git checkout")
    tracked = subprocess.check_output(["git", "-C", CODE, "ls-files", "-z"]).decode()
    code = set(tracked.rstrip("\0").split("\0"))
    code.update({"CITATION.cff", "docs/assets/framework-figure-2.png",
                 "docs/assets/dynamicworld-figure-3.png", "docs/assets/refund-decision.png"})
    children = defaultdict(set)
    for file in code:
        part = file
        while part:
            parent, _, name = part.rpartition("/")
            children[parent].add(name + ("/" if part != file else ""))
            part = parent
    return site, code, children


def local_links(text):
    # Change link targets only. Keep the copyable git commands and BibTeX intact.
    def repl(m):
        url = m[2]
        if url.startswith(PROJECT):
            url = "/" + url[len(PROJECT):]
        if url == GITHUB or url.startswith((GITHUB + "/", GITHUB + "#", GITHUB + "?")):
            suffix = re.sub(r"^/(tree|blob)/paper-release(?=/|[?#]|$)", "", url[len(GITHUB):])
            url = "/code/" + suffix.lstrip("/")
        return m[1] + url

    return re.sub(r"""(\bhref=["'])(https?://[^"']*)""", repl, text)


def markdown(raw):
    md = MarkdownIt("commonmark", {"html": True}).enable(["table", "strikethrough"])
    tokens = md.parse(raw.decode())
    used = set()
    for index, token in enumerate(tokens):
        if token.type == "heading_open":
            text = "".join(t.content for t in tokens[index + 1].children)
            slug = re.sub(r"[^\w -]", "", text.lower()).replace(" ", "-")
            anchor = slug
            n = 0
            while anchor in used:
                n += 1
                anchor = f"{slug}-{n}"
            token.attrSet("id", anchor)
            used.add(anchor)
    return local_links(md.renderer.render(tokens, md.options, {}))


STYLE = """
*{box-sizing:border-box}body{margin:0;color:#1f2328;background:#fff;
font:16px/1.55 system-ui,-apple-system,'Segoe UI',sans-serif;overflow-wrap:anywhere}
a{color:#0969da;text-decoration:none}a:hover{text-decoration:underline}
header{background:#f6f8fa;border-bottom:1px solid #d1d9e0;padding:15px 5%;
font-size:14px;display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px}
main{max-width:1020px;margin:24px auto;padding:0 20px}
article,details.tree{border:1px solid #d1d9e0;border-radius:9px;padding:24px 32px}
details.tree{padding:12px 18px;margin-bottom:16px;font-size:14px;background:#f6f8fa}
.tree a{display:block;border-top:1px solid #d1d9e0;padding:6px}
summary{cursor:pointer}summary:hover{color:#0969da}details[open]>summary{margin-bottom:8px}
article>:first-child{margin-top:0}article>:last-child{margin-bottom:0}
h1,h2{border-bottom:1px solid #d1d9e0;padding-bottom:.3em;line-height:1.3}
h2,h3{margin-top:1.55em;margin-bottom:.65em;scroll-margin-top:16px}
img{max-width:100%;height:auto}
table{display:block;max-width:100%;overflow:auto;border-collapse:collapse;font-size:95%;margin:16px 0}
td,th{border:1px solid #d1d9e0;padding:6px 12px;overflow-wrap:normal}
td[style*="text-align:right"]{white-space:nowrap}tr:nth-child(even){background:#f6f8fa}
td p{margin:6px 0}pre,code{font:85%/1.5 ui-monospace,Consolas,monospace;border-radius:6px}
code{padding:.16em .38em;background:#eff1f3}pre{padding:16px;overflow:auto;background:#f6f8fa}
pre code{font-size:100%;background:transparent;padding:0}
blockquote{border-left:4px solid #d1d9e0;padding-left:16px;color:#59636e;margin-left:0}
@media(max-width:650px){body{font-size:15px}main{padding:0 13px;margin:16px auto}
article{border:0;padding:4px}td,th{padding:6px}table{font-size:90%}h1{font-size:1.75em}}
"""


def repository(path, directories):
    tree = ""
    label = path or "README.md"
    if path in directories:
        entries = directories[path]
        listing = "".join(f'<a href="{quote(name)}">{escape(name)}</a>'
                          for name in sorted(entries, key=lambda n: (not n.endswith("/"), n.lower())))
        expanded = "" if "README.md" in entries else " open"
        tree = (f'<details class="tree"{expanded}><summary>Browse files ({len(entries)})</summary>'
                f'{listing}</details>')
        path = path + "/README.md" if path else "README.md"
        body = markdown(read(CODE, path)) if "README.md" in entries else ""
    else:
        body = markdown(read(CODE, path))
    crumbs = ['<a href="/code/"><b>OSNativeAgent</b></a>']
    folder = "/code/"
    for name in path.split("/")[:-1]:
        folder += quote(name) + "/"
        crumbs.append(f'<a href="{folder}">{escape(name)}</a>')
    if body:
        crumbs.append(escape(path.split("/")[-1]))
        body = f"<article>{body}</article>"
    return f"""<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>OSNativeAgent · {escape(label)}</title><style>{STYLE}</style></head>
<body><header><nav>{" / ".join(crumbs)}</nav><span>Local preview · <a href="/">Project page</a></span></header>
<main>{tree}{body}</main></body></html>""".encode()


class Preview(BaseHTTPRequestHandler):
    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        port = self.server.server_port
        if self.headers.get("Host") not in {f"localhost:{port}", f"127.0.0.1:{port}"}:
            self.send_error(403)
            return
        try:
            path = unquote(self.path.partition("?")[0], errors="strict")
            if (not path.startswith("/") or "\\" in path or "\0" in path or "//" in path
                    or any(p in (".", "..", ".git") for p in path.split("/"))):
                raise FileNotFoundError
            name = path[1:]
            site, code, directories = self.server.inventory
            repo = name == "code" or name.startswith("code/")
            if repo:
                name = name[4:].strip("/")
                if name in directories and not path.endswith("/"):
                    self.send_response(302)
                    self.send_header("Location", quote(path + "/"))
                    self.end_headers()
                    return
                is_markdown = name in code and not path.endswith("/") and name.lower().endswith(".md")
                if name in directories or is_markdown:
                    data = repository(name, directories)
                    kind = "text/html; charset=utf-8"
                elif name in code and not path.endswith("/"):
                    data = read(CODE, name)
                    kind = mimetypes.guess_type(name)[0]
                    if kind not in {"application/pdf", "application/json", "image/svg+xml",
                                    "image/png", "image/jpeg", "image/webp", "image/gif"}:
                        kind = "text/plain; charset=utf-8" if b"\0" not in data else "application/octet-stream"
                else:
                    raise FileNotFoundError
            else:
                if name == "demo":
                    self.send_response(302)
                    self.send_header("Location", "/demo/")
                    self.end_headers()
                    return
                if path.endswith("/"):
                    name += "index.html"
                if name not in site:
                    raise FileNotFoundError
                data = read(SITE, name)
                kind = mimetypes.guess_type(name)[0] or "application/octet-stream"
                if name.endswith(".html"):
                    data = local_links(data.decode()).encode()
                elif name == "catalog.js":
                    data = data.replace((GITHUB + "/blob/paper-release").encode(), b"/code")
                    data = data.replace((GITHUB + "/tree/paper-release").encode(), b"/code")
        except (OSError, UnicodeError):
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        if repo:
            self.send_header("Content-Security-Policy",
                             "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'")
        self.end_headers()
        if self.command == "GET":
            self.wfile.write(data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8766)
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", args.port), Preview) as server:
        server.inventory = inventory()
        print(f"Preview at http://127.0.0.1:{server.server_port}/ and /code/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
