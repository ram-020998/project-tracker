"""56-09 A8 (API half, part 1): on the COPY (:8795) only. Each system item answers 409 system_item; a user item deletes.
Prints status codes and refusal text only (no secrets, no memory text)."""
import json
import sys
import urllib.request

B = "http://127.0.0.1:8795/api"
LOG = []


def call(method, path, body=None):
    req = urllib.request.Request(B + path, method=method, data=None if body is None else json.dumps(body).encode(),
                                 headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            raw = r.read()
            code = r.status
    except urllib.error.HTTPError as e:
        raw, code = e.read(), e.code
    try:
        out = json.loads(raw) if raw else None
    except ValueError:
        out = raw[:200].decode(errors="replace")
    LOG.append({"call": f"{method} {path}", "status": code, "body": out if code >= 400 or method != "GET" else "…"})
    print(f"{method} {path} -> {code} {json.dumps(out)[:300] if (code >= 400 or method != 'GET') else ''}")
    return code, out


step = sys.argv[1]
if step == "before-install":
    # v0.28.0 workflows (no skills key) installed: every library skill protected, message names them.
    call("DELETE", "/skills/gam")
    call("DELETE", "/skills/genesis-test-authoring")
    # Workflows: a system one refused, a user one deletes.
    call("DELETE", "/library/sync-application")
    call("DELETE", "/library/story-verification")
    call("DELETE", "/library/code-review")
    # MCP: curated refused; a custom one deletes.
    _, cards = call("GET", "/config/mcp-cards")
    curated = [c["name"] for c in (cards or []) if c.get("tier") == "curated"]
    print("curated mcp:", curated)
    if curated:
        call("DELETE", f"/config/mcp-servers/{curated[0]}")
    call("POST", "/config/mcp-servers", {"name": "acc-56-09-mcp", "spec": {"command": "true"}})
    call("DELETE", "/config/mcp-servers/acc-56-09-mcp")
    # CLI: built-in apwt and a curated one refused; apwt name reserved; a custom one deletes.
    call("DELETE", "/config/clis/apwt")
    call("DELETE", "/config/clis/erd-gen")
    call("POST", "/config/clis", {"name": "apwt", "spec": {"binary": "apwt"}})
    call("PUT", "/config/clis/apwt", {"spec": {"binary": "apwt"}})
    call("POST", "/config/clis", {"name": "acc-56-09-cli", "spec": {"binary": "true"}})
    call("DELETE", "/config/clis/acc-56-09-cli")
    # Agents: all are custom today; a new one deletes (no library agent exists to refuse).
    _, agents = call("GET", "/custom-agents")
    print("agent sources:", sorted({a.get("source") for a in (agents or [])}))
    code, a = call("POST", "/custom-agents", {"name": "Acceptance 56-09", "instructions": "Answer."})
    if code == 200:
        call("DELETE", f"/custom-agents/{a['id']}")
elif step == "skills":
    _, items = call("GET", "/skills")
    for i in items:
        print({k: i.get(k) for k in ("id", "source", "system", "protected_reason", "required_by", "unknown_workflows")})
elif step == "delete-skill":
    call("DELETE", f"/skills/{sys.argv[2]}")
elif step == "uninstall":
    call("DELETE", f"/library/{sys.argv[2]}")
elif step == "m1":
    # Review M1 reproduced live: replace a protected library skill with a local one, then delete it.
    sid = sys.argv[2]
    call("DELETE", f"/skills/{sid}")
    md = f"---\nname: {sid}\ndescription: Acceptance 56-09 replacement probe.\n---\n\nProbe.\n"
    call("POST", "/skills", {"skill_md": md, "replace": True})
    call("GET", "/skills")
    call("DELETE", f"/skills/{sid}")

with open(f"/tmp/gr-56-09/evidence/a8-{step}.json", "w") as f:
    json.dump(LOG, f, indent=1)
