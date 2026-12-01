"""genesis-appian-js-site: the build/check script and the starter template it ships with."""
from __future__ import annotations

import importlib.util
import shutil
import zipfile
from pathlib import Path

import pytest

SKILL = Path(__file__).resolve().parents[1] / "skills" / "genesis-appian-js-site"
TEMPLATE = SKILL / "templates" / "site"
STUB = "demo-items"


def _load():
    spec = importlib.util.spec_from_file_location("build_site", SKILL / "scripts" / "build_site.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


bs = _load()


def _site(tmp_path: Path) -> Path:
    src = tmp_path / "site"
    shutil.copytree(TEMPLATE, src)
    return src


def _build(src: Path, out: Path, capsys=None) -> tuple[int, str]:
    rc = bs.main(["build", "--src", str(src), "--url-stub", STUB, "--out", str(out)])
    text = ""
    if capsys is not None:
        c = capsys.readouterr()
        text = c.out + c.err
    return rc, text


def test_the_template_builds_clean_with_hashed_assets_and_rewritten_references(tmp_path, capsys):
    rc, out = _build(_site(tmp_path), tmp_path / "build", capsys)
    assert rc == 0, out
    assert "0 error(s), 0 warning(s)" in out
    zpath = tmp_path / "build" / f"{STUB}-site.zip"
    with zipfile.ZipFile(zpath) as z:
        names = [i.filename for i in z.infolist()]
        assert names[0] == "index.html"
        files = {n: z.read(n) for n in names if not n.endswith("/")}
    html = files["index.html"].decode()
    assert f'<base href="/suite/sites/{STUB}/">' in html and "__SITE_BASE__" not in html
    js = [n for n in files if n.startswith("assets/js/app.") and n.endswith(".js")]
    assert len(js) == 1 and len(js[0].split(".")[1]) == 10                 # app.<10 hex>.js
    assert f'src="/suite/sites/{STUB}/{js[0]}"' in html
    assert f'var SITE = "/suite/sites/{STUB}"' in files[js[0]].decode()
    assert bs.check_files(files, STUB) == ([], [])


def test_the_build_is_reproducible(tmp_path):
    src = _site(tmp_path)
    assert _build(src, tmp_path / "a") == (0, "")
    assert _build(src, tmp_path / "b") == (0, "")
    assert (tmp_path / "a" / f"{STUB}-site.zip").read_bytes() == (tmp_path / "b" / f"{STUB}-site.zip").read_bytes()


def test_a_css_change_renames_the_css_and_the_font_it_references_is_rewritten(tmp_path):
    src = _site(tmp_path)
    (src / "assets" / "fonts").mkdir()
    (src / "assets" / "fonts" / "brand.woff2").write_bytes(b"wOF2-fake-font")
    (src / "assets" / "css" / "fonts.css").write_text(
        '@font-face { font-family: "Brand"; src: url("__SITE_BASE__/assets/fonts/brand.woff2") format("woff2"); }\n')
    html = (src / "index.html").read_text()
    (src / "index.html").write_text(html.replace(
        '<link rel="stylesheet" href="__SITE_BASE__/assets/css/tokens.css">',
        '<link rel="stylesheet" href="__SITE_BASE__/assets/css/fonts.css">\n'
        '  <link rel="stylesheet" href="__SITE_BASE__/assets/css/tokens.css">'))
    files = bs.build(src, STUB)
    font = next(n for n in files if n.startswith("assets/fonts/brand."))
    css = next(n for n in files if n.startswith("assets/css/fonts."))
    assert f"/suite/sites/{STUB}/{font}" in files[css].decode()
    assert f"/suite/sites/{STUB}/{css}" in files["index.html"].decode()
    assert bs.check_files(files, STUB)[0] == []


@pytest.mark.parametrize("where, inject, expected", [
    ("html", "<script>alert(1)</script>", "inline <script>"),
    ("html", "<style>body{}</style>", "<style> element"),
    ("html", '<div style="color:red"></div>', "style= attribute"),
    ("html", '<button onclick="go()">x</button>', "inline event handler"),
    ("html", '<script src="https://cdn.example.com/lib.js"></script>', "loads an external URL"),
    ("css", '@import "https://fonts.googleapis.com/css?family=Inter";', "loads an external URL"),
    ("css", 'body { background: url("//cdn.example.com/x.png"); }', "loads an external URL"),
    ("js", "document.body.innerHTML = '<b>x</b>';", "innerHTML"),
    ("js", "eval('1+1');", "eval()"),
    ("js", "var f = new Function('return 1');", "new Function()"),
    ("js", "setTimeout('go()', 10);", "passes a string to setTimeout()"),
    ("js", "el.setAttribute('style', 'color: red');", "sets a style attribute"),
    ("js", "fetch('https://evil.example.com/x');", "calls an external URL"),
    ("js", "var broken = ;", "JavaScript syntax error"),
    ("js", "var logo = '__SITE_BASE__/assets/brand/missing.png';", "which is not in the ZIP"),
    ("js", "var other = '/suite/sites/someone-else/x';", "refers to another site"),
])
def test_the_checks_refuse_what_the_csp_or_the_package_would_break(tmp_path, capsys, where, inject, expected):
    if where == "js" and "syntax" in expected and shutil.which("node") is None:
        pytest.skip("node is not installed")
    src = _site(tmp_path)
    if where == "html":
        p = src / "index.html"
        p.write_text(p.read_text().replace("</body>", inject + "\n</body>"))
    elif where == "css":
        p = src / "assets" / "css" / "app.css"
        p.write_text(p.read_text() + "\n" + inject + "\n")
    else:
        p = src / "assets" / "js" / "app.js"
        p.write_text(p.read_text() + "\n" + inject + "\n")
    rc, out = _build(src, tmp_path / "build", capsys)
    assert rc == 1 and expected in out, out
    assert not (tmp_path / "build" / f"{STUB}-site.zip").exists()        # nothing written on an error


def test_a_missing_base_tag_and_index_are_errors(tmp_path):
    files = bs.build(_site(tmp_path), STUB)
    files["index.html"] = files["index.html"].replace(f'<base href="/suite/sites/{STUB}/">'.encode(), b"")
    assert any("<base href" in e for e in bs.check_files(files, STUB)[0])
    del files["index.html"]
    assert any("index.html is not at the ZIP root" in e for e in bs.check_files(files, STUB)[0])


def test_warnings_for_missing_credentials_and_csrf(tmp_path):
    files = {"index.html": f'<base href="/suite/sites/{STUB}/">'.encode(),
             "assets/js/a.js": b"fetch('/suite/webapi/x', {method: 'POST', body: '{}'});\n"}
    errors, warnings = bs.check_files(files, STUB)
    assert errors == []
    assert any("credentials" in w for w in warnings) and any("X-APPIAN-CSRF-TOKEN" in w for w in warnings)


def test_comments_and_namespace_urls_do_not_trip_the_checks(tmp_path):
    files = {"index.html": f'<!-- <script>old()</script> --><base href="/suite/sites/{STUB}/">'.encode(),
             "assets/js/a.js": b"/* never use el.innerHTML here */\n"
                               b"var ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';\n",
             "assets/css/a.css": b"/* url(https://cdn.example.com/x) is not used */ body { color: red; }\n"}
    assert bs.check_files(files, STUB) == ([], [])


def test_usage_errors(tmp_path, capsys):
    assert bs.main(["build", "--src", str(tmp_path), "--url-stub", STUB]) == 2          # no index.html
    assert bs.main(["build", "--src", str(_site(tmp_path)), "--url-stub", "Bad Stub"]) == 2
    foreign = tmp_path / "out" / STUB
    foreign.mkdir(parents=True)
    (foreign / "keep.txt").write_text("mine")
    assert _build(tmp_path / "site", tmp_path / "out")[0] == 2                          # never deletes a foreign dir
    assert (foreign / "keep.txt").read_text() == "mine"
