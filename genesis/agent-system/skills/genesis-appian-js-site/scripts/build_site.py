#!/usr/bin/env python3
"""Build and check the front-end ZIP of an Appian JavaScript site (Web Application site). Stdlib only.

    build_site.py build --src <project>/site --url-stub <stub> [--out <project>/build]
    build_site.py check --zip <file.zip> --url-stub <stub>

build: copies <src> (index.html + assets/), replaces the __SITE_BASE__ token with /suite/sites/<stub>, gives every
asset a content hash in its file name (name.<10 hex>.ext) and rewrites every reference to it, runs the checks below,
and writes <out>/<stub>/ (the unpacked site) and <out>/<stub>-site.zip (index.html at the ZIP root).
check: runs the same checks on an existing ZIP (for example one taken from an application export).

Checks (an ERROR fails the build; a WARNING is printed): index.html at the root with <base href="/suite/sites/<stub>/">;
the Appian CSP (script-src 'self', style-src 'self') — no inline <script>, <style>, style= or on*= attributes, no
external scripts, styles, fonts or images, no innerHTML/eval-style APIs; every /suite/sites/<stub>/assets/... reference
resolves to a file in the ZIP; no __SITE_BASE__ left; fetch() calls send credentials and writes send the CSRF header;
`node --check` on every .js when node is installed.

Exit codes: 0 ok (warnings allowed), 1 check errors, 2 usage error.
"""
from __future__ import annotations

import argparse
import hashlib
import io
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

TOKEN = "__SITE_BASE__"
STUB_RE = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,98}[a-z0-9])?$")
TEXT_EXT = {".html", ".htm", ".css", ".js", ".mjs", ".json", ".svg", ".txt", ".webmanifest", ".xml"}
HASHED_EXT = {".js", ".mjs", ".css", ".json", ".svg", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".avif", ".ico",
              ".woff", ".woff2", ".ttf", ".otf", ".eot"}
SKIP_NAMES = {".DS_Store", "Thumbs.db"}
BUILD_MARKER = ".appian-js-site-build"
ZIP_TIME = (2020, 1, 1, 0, 0, 0)  # fixed timestamps: the same sources always give the same ZIP bytes
# URLs that are names, not fetches (XML namespaces written by an in-browser export, for example).
NAMESPACE_URLS = ("http://www.w3.org/", "http://schemas.openxmlformats.org/", "http://schemas.microsoft.com/",
                  "http://purl.org/")

JS_ERRORS = [
    (re.compile(r"\.(innerHTML|outerHTML)\b"), "assigns or reads HTML through {0}: build the DOM with "
     "createElement/textContent (the h() helper)"),
    (re.compile(r"\binsertAdjacentHTML\b"), "uses insertAdjacentHTML: build the DOM with createElement/textContent"),
    (re.compile(r"\bdocument\.write(ln)?\s*\("), "uses document.write"),
    (re.compile(r"(?<![\w.$])eval\s*\("), "uses eval() (blocked by script-src 'self')"),
    (re.compile(r"\bnew\s+Function\s*\("), "uses new Function() (blocked by script-src 'self')"),
    (re.compile(r"\bset(Timeout|Interval)\s*\(\s*[\"'`]"), "passes a string to set{0}() (blocked by the CSP)"),
    (re.compile(r"setAttribute\s*\(\s*[\"']style[\"']"), "sets a style attribute (blocked by style-src 'self'): "
     "toggle a CSS class instead"),
    (re.compile(r"\.cssText\b"), "writes .cssText: toggle a CSS class instead"),
    (re.compile(r"\b(fetch|import)\s*\(\s*[\"'`](https?:)?//"), "calls an external URL with {0}(): call only "
     "same-origin /suite/webapi/... endpoints"),
    (re.compile(r"[\"'`]javascript:", re.I), "uses a javascript: URL"),
]


class UsageError(Exception):
    pass


# ── helpers ────────────────────────────────────────────────────────────────────────────────────────────────────


def site_base(stub: str) -> str:
    return f"/suite/sites/{stub}"


def strip_js_comments(text: str) -> str:
    text = re.sub(r"/\*.*?\*/", " ", text, flags=re.S)
    return re.sub(r"(^|[\s;{}(),])//[^\n]*", r"\1", text)


def strip_css_comments(text: str) -> str:
    return re.sub(r"/\*.*?\*/", " ", text, flags=re.S)


def strip_html_comments(text: str) -> str:
    return re.sub(r"<!--.*?-->", " ", text, flags=re.S)


def strip_comments(rel: str, text: str) -> str:
    """The text a browser acts on: comments removed (a commented-out URL loads nothing)."""
    suffix = Path(rel).suffix.lower()
    if suffix in (".js", ".mjs"):
        return strip_js_comments(text)
    if suffix == ".css":
        return strip_css_comments(text)
    if suffix in (".html", ".htm", ".svg", ".xml"):
        return strip_html_comments(text)
    return text


def asset_refs(text: str, stub: str) -> list[str]:
    """Asset paths (relative to the site root, e.g. assets/js/app.js) referenced by absolute site URL."""
    base = re.escape(site_base(stub))
    return re.findall(base + r"/(assets/[A-Za-z0-9._~%/-]+)", text)


def hashed_name(rel: str, data: bytes) -> str:
    p = Path(rel)
    digest = hashlib.sha256(data).hexdigest()[:10]
    return str(p.with_name(f"{p.stem}.{digest}{p.suffix}"))


def is_text(rel: str) -> bool:
    return Path(rel).suffix.lower() in TEXT_EXT


# ── checks ─────────────────────────────────────────────────────────────────────────────────────────────────────


def check_files(files: dict[str, bytes], stub: str) -> tuple[list[str], list[str]]:
    """The CSP / packaging checks over a site's files (path relative to the ZIP root -> bytes)."""
    errors: list[str] = []
    warnings: list[str] = []
    base = site_base(stub)
    if "index.html" not in files:
        errors.append("index.html is not at the ZIP root (the site serves <root>/index.html for every page path)")
    for rel in files:
        if rel.startswith("/") or ".." in Path(rel).parts:
            errors.append(f"{rel}: unsafe path in the ZIP")
        if Path(rel).suffix.lower() == ".map":
            warnings.append(f"{rel}: source map shipped in the site; leave it out unless you need it")

    texts: dict[str, str] = {}
    for rel, data in files.items():
        if is_text(rel):
            try:
                texts[rel] = data.decode("utf-8")
            except UnicodeDecodeError:
                errors.append(f"{rel}: not valid UTF-8")

    for rel, text in texts.items():
        if TOKEN in text:
            errors.append(f"{rel}: the {TOKEN} token was not replaced (build with build_site.py build)")
        live = strip_comments(rel, text)
        for other in set(re.findall(r"/suite/sites/([A-Za-z0-9-]+)/", live)) - {stub}:
            errors.append(f"{rel}: refers to another site, /suite/sites/{other}/ (url stub is {stub})")
        for ref in asset_refs(live, stub):
            if ref not in files:
                errors.append(f"{rel}: references {base}/{ref}, which is not in the ZIP")

    html = texts.get("index.html")
    if html is not None:
        h = strip_html_comments(html)
        if not re.search(r"<base\s+href=[\"']" + re.escape(base) + r"/[\"']", h, re.I):
            errors.append(f'index.html: needs <base href="{base}/"> in <head> (deep links such as '
                          f"{base}/items/5 must still load the assets)")
        for m in re.finditer(r"<script\b([^>]*)>(.*?)</script\s*>", h, re.I | re.S):
            if "src=" not in m.group(1).lower() or m.group(2).strip():
                errors.append("index.html: inline <script> (blocked by script-src 'self'): move the code into "
                              "assets/js/")
        if re.search(r"<style\b", h, re.I):
            errors.append("index.html: <style> element (blocked by style-src 'self'): move it into assets/css/")
        if re.search(r"<[a-z][^>]*\sstyle\s*=", h, re.I):
            errors.append("index.html: style= attribute (blocked by style-src 'self'): use a CSS class")
        if re.search(r"<[a-z][^>]*\son[a-z]+\s*=", h, re.I):
            errors.append("index.html: inline event handler (on...=) is blocked by the CSP: add listeners in JS")
        for m in re.finditer(r"<(script|link|img|source|iframe)\b[^>]*\s(?:src|href)\s*=\s*[\"']((?:https?:)?//[^\"']+)",
                             h, re.I):
            errors.append(f"index.html: <{m.group(1)}> loads an external URL {m.group(2)}: bundle it under assets/")

    for rel, text in texts.items():
        suffix = Path(rel).suffix.lower()
        if suffix == ".css":
            c = strip_css_comments(text)
            for m in re.finditer(r"(?:url\(\s*[\"']?|@import\s+[\"'])((?:https?:)?//[^\"')\s]+)", c, re.I):
                errors.append(f"{rel}: loads an external URL {m.group(1)}: bundle fonts and images under assets/")
        if suffix in (".js", ".mjs"):
            js = strip_js_comments(text)
            for pattern, message in JS_ERRORS:
                m = pattern.search(js)
                if m:
                    errors.append(f"{rel}: {message.format(m.group(1) if m.groups() else '')}")
            if re.search(r"\.style\.[a-zA-Z]", js):
                warnings.append(f"{rel}: sets element.style properties; prefer toggling CSS classes")
            if re.search(r"\bfetch\s*\(", js) and not re.search(r"credentials\s*:\s*[\"']include[\"']", js):
                warnings.append(f"{rel}: calls fetch() but never sets credentials: \"include\" (Web APIs need the "
                                "Appian session cookie)")
            if re.search(r"method\s*:\s*[^,}\n]*(POST|PUT|PATCH|DELETE)", js) and "X-APPIAN-CSRF-TOKEN" not in js:
                warnings.append(f"{rel}: sends writes but never sets the X-APPIAN-CSRF-TOKEN header from the "
                                "__appianCsrfToken cookie")
        if suffix in (".js", ".mjs", ".css", ".html", ".htm"):
            body = strip_comments(rel, text)
            for url in sorted(set(re.findall(r"https?://[^\s\"'`)<>]+", body))):
                if not url.startswith(NAMESPACE_URLS):
                    warnings.append(f"{rel}: contains the URL {url}; a link to it is fine, loading from it is not")

    js_files = {rel: data for rel, data in files.items() if Path(rel).suffix.lower() in (".js", ".mjs")}
    if js_files:
        node = shutil.which("node")
        if node is None:
            warnings.append("node is not installed: JavaScript syntax was not checked")
        else:
            with tempfile.TemporaryDirectory() as tmp:
                for rel, data in js_files.items():
                    p = Path(tmp) / rel.replace("/", "__")
                    p.write_bytes(data)
                    r = subprocess.run([node, "--check", str(p)], capture_output=True, text=True)
                    if r.returncode != 0:
                        detail = (r.stderr or r.stdout).strip().replace(str(p), rel)
                        errors.append(f"{rel}: JavaScript syntax error\n{detail}")
    return errors, warnings


# ── build ──────────────────────────────────────────────────────────────────────────────────────────────────────


def read_sources(src: Path) -> dict[str, bytes]:
    files: dict[str, bytes] = {}
    for p in sorted(src.rglob("*")):
        rel_parts = p.relative_to(src).parts
        if not p.is_file() or p.name in SKIP_NAMES or any(part.startswith(".") for part in rel_parts):
            continue
        files["/".join(rel_parts)] = p.read_bytes()
    return files


def build(src: Path, stub: str) -> dict[str, bytes]:
    """Return the built site (relative path -> bytes): token replaced, assets fingerprinted, references rewritten."""
    if not (src / "index.html").is_file():
        raise UsageError(f"{src}/index.html not found (--src is the folder holding index.html and assets/)")
    raw = read_sources(src)
    base = site_base(stub)
    text: dict[str, str] = {}
    binary: dict[str, bytes] = {}
    for rel, data in raw.items():
        if is_text(rel):
            try:
                text[rel] = data.decode("utf-8").replace(TOKEN, base)
            except UnicodeDecodeError as e:
                raise UsageError(f"{rel}: not valid UTF-8 ({e})") from e
        else:
            binary[rel] = data

    def fingerprinted(rel: str) -> bool:
        return rel.startswith("assets/") and Path(rel).suffix.lower() in HASHED_EXT

    renamed: dict[str, str] = {}
    out: dict[str, bytes] = {}
    for rel, data in binary.items():
        if fingerprinted(rel):
            renamed[rel] = hashed_name(rel, data)
            out[renamed[rel]] = data
        else:
            out[rel] = data

    def rewrite(t: str) -> str:
        return re.sub(re.escape(base) + r"/(assets/[A-Za-z0-9._~%/-]+)",
                      lambda m: f"{base}/{renamed.get(m.group(1), m.group(1))}", t)

    pending = {rel for rel in text if fingerprinted(rel)}
    while pending:
        ready = [rel for rel in sorted(pending)
                 if not any(ref in pending and ref != rel for ref in asset_refs(text[rel], stub))]
        if not ready:
            raise UsageError("assets reference each other in a cycle: " + ", ".join(sorted(pending)))
        for rel in ready:
            body = rewrite(text[rel]).encode("utf-8")
            renamed[rel] = hashed_name(rel, body)
            out[renamed[rel]] = body
            pending.discard(rel)
    for rel in text:
        if not fingerprinted(rel):
            out[rel] = rewrite(text[rel]).encode("utf-8")
    return out


def zip_bytes(files: dict[str, bytes]) -> bytes:
    buf = io.BytesIO()
    dirs = sorted({"/".join(rel.split("/")[:i]) + "/" for rel in files for i in range(1, rel.count("/") + 1)})
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr(zipfile.ZipInfo("index.html", ZIP_TIME), files["index.html"])
        for d in dirs:
            z.writestr(zipfile.ZipInfo(d, ZIP_TIME), b"")
        for rel in sorted(files):
            if rel != "index.html":
                info = zipfile.ZipInfo(rel, ZIP_TIME)
                info.compress_type = zipfile.ZIP_DEFLATED
                z.writestr(info, files[rel])
    return buf.getvalue()


def write_output(out_dir: Path, stub: str, files: dict[str, bytes]) -> Path:
    site_dir = out_dir / stub
    if site_dir.exists():
        if not (site_dir / BUILD_MARKER).is_file():
            raise UsageError(f"{site_dir} exists and was not made by this script; move it away or pick another --out")
        shutil.rmtree(site_dir)
    for rel, data in files.items():
        p = site_dir / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(data)
    (site_dir / BUILD_MARKER).write_text("built by build_site.py; safe to delete\n", encoding="utf-8")
    zip_path = out_dir / f"{stub}-site.zip"
    zip_path.write_bytes(zip_bytes(files))
    return zip_path


def report(errors: list[str], warnings: list[str]) -> int:
    for w in warnings:
        print(f"WARNING: {w}")
    for e in errors:
        print(f"ERROR: {e}", file=sys.stderr)
    print(f"Checks: {len(errors)} error(s), {len(warnings)} warning(s)")
    return 1 if errors else 0


def cmd_build(args: argparse.Namespace) -> int:
    src = args.src.resolve()
    out_dir = (args.out or src.parent / "build").resolve()
    files = build(src, args.url_stub)
    errors, warnings = check_files(files, args.url_stub)
    if errors:
        report(errors, warnings)
        print("Build FAILED: nothing written.", file=sys.stderr)
        return 1
    out_dir.mkdir(parents=True, exist_ok=True)
    zip_path = write_output(out_dir, args.url_stub, files)
    rc = report(errors, warnings)
    data = zip_path.read_bytes()
    print(f"Built {len(files)} files -> {zip_path} ({len(data):,} bytes, sha256 {hashlib.sha256(data).hexdigest()})")
    print(f"Unpacked copy: {out_dir / args.url_stub}/")
    return rc


def cmd_check(args: argparse.Namespace) -> int:
    with zipfile.ZipFile(args.zip) as z:
        files = {i.filename: z.read(i) for i in z.infolist() if not i.is_dir()}
    errors, warnings = check_files(files, args.url_stub)
    print(f"{args.zip}: {len(files)} files")
    return report(errors, warnings)


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="build_site.py", description=__doc__.split("\n\n", 1)[0])
    sub = p.add_subparsers(dest="cmd", required=True)
    b = sub.add_parser("build", help="build and check <stub>-site.zip from a source folder")
    b.add_argument("--src", type=Path, required=True, help="folder holding index.html and assets/")
    b.add_argument("--url-stub", required=True, help="the site's URL stub (web address identifier)")
    b.add_argument("--out", type=Path, help="output folder (default: <src>/../build)")
    c = sub.add_parser("check", help="run the checks on an existing ZIP")
    c.add_argument("--zip", type=Path, required=True)
    c.add_argument("--url-stub", required=True)
    args = p.parse_args(argv)
    try:
        if not STUB_RE.match(args.url_stub):
            raise UsageError(f"--url-stub {args.url_stub!r}: use lower-case letters, digits and hyphens")
        return cmd_build(args) if args.cmd == "build" else cmd_check(args)
    except (UsageError, zipfile.BadZipFile, FileNotFoundError) as e:
        print(f"build_site.py: {e}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
