"""56-09 round-2 live acceptance driver. Starts the candidate (19d9ee5f) on :8762 over the COPY with an offline
LocalSource(b4990ba), then runs A8's skill rows, the round-1 M1 sequence (now refused at the replace) and A14
(restore library version). Captures status codes + refusal/protection text only (no secrets, no memory text, L-129).
Shuts the server down at the end. Never touches ~/.genesis or the fleet."""
import json
import os
import subprocess
import time
import urllib.error
import urllib.request
from pathlib import Path

VENV = "/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/genesis/.venv/bin"
STATE = "/tmp/gr-5609-r2/state"
WF = "/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/genesis-workflows"
EV = Path("/tmp/gr-5609-r2/evidence")
EV.mkdir(parents=True, exist_ok=True)
B = "http://127.0.0.1:8762/api"
SKILLS = ("appian", "appian-object-generation", "gam", "genesis-test-authoring")

env = {**os.environ, "GENESIS_STATE_DIR": STATE, "GENESIS_ARTIFACTS_DIR": "/tmp/gr-5609-r2/runs",
       "GENESIS_API_BASE": "http://127.0.0.1:8762"}
log = {}


def call(method, path, body=None):
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(B + path, method=method, data=data,
                                 headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=180) as r:
            raw, code = r.read(), r.status
    except urllib.error.HTTPError as e:
        raw, code = e.read(), e.code
    try:
        out = json.loads(raw) if raw else None
    except ValueError:
        out = raw[:300].decode(errors="replace")
    return code, out


def skill_rows():
    code, items = call("GET", "/skills")
    if code != 200 or not isinstance(items, list):
        return code, items
    rows = {}
    for s in items:
        if s["id"] in SKILLS:
            rows[s["id"]] = {"source": s.get("source"), "system": s.get("system"),
                             "protected_reason": s.get("protected_reason"),
                             "required_by": s.get("required_by"),
                             "required_by_system": s.get("required_by_system"),
                             "unknown_workflows": s.get("unknown_workflows"),
                             "library_differs": s.get("library_differs")}
    return code, rows


REPLACE_MD = "---\nname: appian\ndescription: round-2 replace probe\n---\n\n# appian\n\nReplace probe body.\n"

server = subprocess.Popen([f"{VENV}/python", "/tmp/gr-5609-r2/serve_candidate.py"], env=env,
                          stdout=open("/tmp/gr-5609-r2/server.log", "w"), stderr=subprocess.STDOUT)
try:
    ready = False
    for _ in range(180):
        try:
            c, _o = call("GET", "/skills")
            if c == 200:
                ready = True
                break
        except Exception:
            pass
        time.sleep(1)
    log["ready"] = ready
    if not ready:
        raise SystemExit("server did not come up")

    _, ver = call("GET", "/../openapi.json")
    log["version"] = ver.get("info", {}).get("version") if isinstance(ver, dict) else ver

    # --- A8 before install (copy has v0.28.0 workflows, no skills key → library skills protected as unknown) ---
    _, before = skill_rows()
    log["before_install"] = {"rows": before}
    # a library skill is refused (unknown); appian-object-generation is a local, undeclared skill here → NOT touched
    log["before_install"]["delete_gam"] = call("DELETE", "/skills/gam")
    log["before_install"]["delete_appian"] = call("DELETE", "/skills/appian")

    # --- install b4990ba from the local checkout ---
    inst = subprocess.run([f"{VENV}/genesis", "install", "--from", WF], env=env,
                          capture_output=True, text=True, timeout=600)
    log["install_b4990ba"] = {"rc": inst.returncode, "stdout": inst.stdout[-1500:], "stderr": inst.stderr[-800:]}

    # --- A8 after install ---
    _, after = skill_rows()
    log["after_install"] = {"rows": after}
    log["after_install"]["delete_appian"] = call("DELETE", "/skills/appian")
    log["after_install"]["delete_gam"] = call("DELETE", "/skills/gam")
    log["after_install"]["delete_gentest"] = call("DELETE", "/skills/genesis-test-authoring")
    # the declared LOCAL copy — the M1 extension (D43): must now be refused
    log["after_install"]["delete_appian_object_generation"] = call("DELETE", "/skills/appian-object-generation")

    # --- M1 sequence: 409 -> replace -> delete, now stopped at the replace with 409 ---
    seq = {}
    seq["1_delete"] = call("DELETE", "/skills/appian")
    seq["2_replace"] = call("POST", "/skills", {"skill_md": REPLACE_MD, "replace": True})
    _, appian_after = skill_rows()
    seq["3_appian_still_library"] = appian_after.get("appian") if isinstance(appian_after, dict) else appian_after
    log["m1_sequence"] = seq

    # --- A14 restore library version (D44) ---
    a14 = {}
    _, rows0 = skill_rows()
    a14["0_before_edit"] = rows0.get("appian-object-generation")
    # edit one reference file so the installed copy differs from the library
    refs = sorted(Path(STATE, ".kiro/skills/appian-object-generation/references").glob("*.md"))
    target = refs[0]
    a14["edited_file"] = target.name
    with open(target, "a", encoding="utf-8") as f:
        f.write("\n<!-- round-2 A14 local edit to force a difference -->\n")
    _, rows1 = skill_rows()
    a14["1_after_edit"] = rows1.get("appian-object-generation")
    a14["2_restore"] = call("POST", "/skills/appian-object-generation/restore-library")
    _, rows2 = skill_rows()
    a14["3_after_restore"] = rows2.get("appian-object-generation")
    a14["4_delete_still_refused"] = call("DELETE", "/skills/appian-object-generation")
    a14["5_replace_still_refused"] = call(
        "POST", "/skills",
        {"skill_md": "---\nname: appian-object-generation\ndescription: probe\n---\n\n# x\n\nbody\n", "replace": True})
    # restore again on the now-identical copy → 409 same_as_library
    a14["6_restore_identical"] = call("POST", "/skills/appian-object-generation/restore-library")
    log["a14"] = a14
finally:
    server.terminate()
    try:
        server.wait(timeout=20)
    except Exception:
        server.kill()

(EV / "round2-live.json").write_text(json.dumps(log, indent=2))
print(json.dumps(log, indent=2))
