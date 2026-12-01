"""56-10 post-deploy API checks on each instance (read-only GETs)."""
import json
import re
import urllib.request

EXPECTED = {
    "action-capture": "0.3.1", "agent-prompt": "0.2.1", "code-review": "0.2.1", "erd-generation": "1.2.1",
    "feature-breakdown-analysis": "0.4.1", "generate-business-map": "0.2.1", "hello-appian": "0.2.1",
    "memory-consolidation": "0.2.1", "memory-maintenance": "0.2.1", "setup-composer": "0.2.1",
    "story-design-analysis": "0.4.1", "story-implementation": "0.2.1", "story-verification": "0.2.1",
    "sync-application": "0.4.1", "sync-documents": "0.2.1", "technical-design-analysis": "0.4.1",
    "test-design-analysis": "0.2.1", "test-execution": "0.2.1", "ux-design-analysis": "0.3.1",
}


def get(port, path):
    with urllib.request.urlopen(f"http://127.0.0.1:{port}{path}", timeout=60) as r:
        body = r.read()
        return r.status, r.headers.get("content-type", ""), body


def items(payload):
    if isinstance(payload, list):
        return payload
    for k in ("items", "workflows", "skills", "applications", "entries", "memories"):
        if isinstance(payload, dict) and isinstance(payload.get(k), list):
            return payload[k]
    return []


for name, port in (("main", 8760), ("userb", 8761)):
    print(f"== {name} :{port}")
    _, _, b = get(port, "/openapi.json")
    print("version", json.loads(b)["info"]["version"])
    _, _, b = get(port, "/api/catalog")
    cat = items(json.loads(b))
    wf = {i.get("id"): i for i in cat if i.get("id") in EXPECTED}
    wrong = {k: (wf.get(k) or {}).get("version") for k, v in EXPECTED.items() if (wf.get(k) or {}).get("version") != v}
    print(f"catalog: {len(wf)}/19 library workflows, version mismatches: {wrong or 'none'}")
    print("catalog system items:", sorted(k for k, i in wf.items() if i.get("system")))
    _, _, b = get(port, "/api/skills")
    for s in items(json.loads(b)):
        prot = s.get("protection") or {}
        print(f"skill {s.get('id')}: source={s.get('source')} system={s.get('system')} "
              f"required_by={s.get('required_by')} library_differs={s.get('library_differs')} "
              f"unknown={prot.get('unknown') if isinstance(prot, dict) else prot}")
    st, _, b = get(port, "/api/home?days=7")
    h = json.loads(b)
    print("home?days=7", st, "keys:", sorted(h)[:12])
    st, _, b = get(port, "/api/applications")
    apps = items(json.loads(b))
    print("applications", st, len(apps))
    if apps:
        uuid = apps[0].get("app_uuid") or apps[0].get("uuid") or apps[0].get("id")
        st, _, _ = get(port, f"/api/applications/{uuid}")
        print("application detail", st)
        st, ct, b = get(port, f"/applications/{uuid}")
        print("SPA /applications/<uuid>", st, ct.split(";")[0])
    st, _, b = get(port, "/api/memory?limit=5&sort=updated&order=desc")
    m = json.loads(b)
    print("memory", st, "total", m.get("total") if isinstance(m, dict) else "?", "page", len(items(m)))
    st, _, b = get(port, "/api/system/shell-status")
    print("shell-status", st, sorted(json.loads(b)))
    st, _, b = get(port, "/")
    bundle = re.findall(rb"assets/index-[^\"']+\.js", b)
    print("SPA / ", st, bundle)
    st, _, _ = get(port, "/memory")
    print("SPA /memory", st)
