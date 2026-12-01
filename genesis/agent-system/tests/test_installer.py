"""47-07 installer tests: a temp HOME, a miniature agent-system source, a fake kiro-cli."""
from __future__ import annotations

import json
import os
import shutil
import sys
from dataclasses import dataclass
from pathlib import Path

import pytest

INSTALLER = Path(__file__).resolve().parents[1] / "tools" / "installer"
REAL_SOURCE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(INSTALLER))

import genesis_installer as gi  # noqa: E402

PROFILE = {
    "name": "genesis-alpha",
    "description": "test agent",
    "model": "claude-test",
    "tools": ["read", "write", "shell"],
    "resources": ["file://{{TRACKER}}/context/L0-core.md", "skill://{{GENESIS_HOME}}/skills/genesis-one/SKILL.md"],
    "permissions": {"rules": [
        {"capability": "fs_write", "match": ["{{REPOS}}/**"], "effect": "allow"},
        {"capability": "shell", "match": ["{{GENESIS_HOME}}/bin/genesis-ctx *"], "effect": "allow"},
        {"capability": "shell", "match": ["git push*"], "effect": "deny"},
    ]},
    "toolsSettings": {"subagent": {"availableAgents": ["genesis-beta"], "trustedAgents": []}},
    "hooks": [
        {"name": "status", "trigger": "SessionStart",
         "action": {"type": "command", "command": "{{GENESIS_HOME}}/bin/genesis-ctx status --brief"}},
        {"name": "guard", "trigger": "PreToolUse", "matcher": "read",
         "action": {"type": "command", "command": "{{GENESIS_HOME}}/hooks/guard.sh"}},
    ],
    "prompt": "Run `{{GENESIS_HOME}}/bin/genesis-ctx pack <id>`. Skills: `{{GENESIS_HOME}}/skills/genesis-one/SKILL.md`.",
}

FAKE_KIRO = """#!/usr/bin/env bash
case "$1" in
  --version) echo "kiro-cli 2.32.0" ;;
  --help-all) echo "      --v3   Launch the next generation Kiro agent" ;;
  settings) echo "error: No value associated with chat.agentEngine" >&2; exit 1 ;;
esac
"""


@dataclass
class Inst:
    root: Path
    home: Path
    tracker: Path
    source: Path
    repos: Path

    @property
    def ghome(self) -> Path:
        return self.home / ".kiro" / "genesis"

    @property
    def agents(self) -> Path:
        return self.home / ".kiro" / "agents"

    def run(self, *args: str, capsys=None) -> tuple[int, str]:
        rc = gi.main(["--source", str(self.source), *args])
        out = ""
        if capsys is not None:
            c = capsys.readouterr()
            out = c.out + c.err
        return rc, out

    def write(self, rel: str, text: str, mode: int | None = None) -> Path:
        p = self.source / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text, encoding="utf-8")
        if mode is not None:
            os.chmod(p, mode)
        return p

    def profile(self, name: str, **over) -> Path:
        prof = json.loads(json.dumps(PROFILE))
        prof["name"] = name
        prof.update(over)
        return self.write(f"agents/{name}.json", json.dumps(prof, indent=2) + "\n")

    def manifest(self) -> dict:
        return json.loads((self.ghome / "install.json").read_text())

    def backups(self) -> list[Path]:
        b = self.ghome / "backups"
        return sorted(p for p in b.rglob("*") if p.is_file()) if b.is_dir() else []


@pytest.fixture
def inst(tmp_path: Path, monkeypatch) -> Inst:
    home = tmp_path / "home"
    (home / ".kiro" / "agents").mkdir(parents=True)
    monkeypatch.setenv("HOME", str(home))
    tracker = tmp_path / "tracker"
    source = tracker / "agent-system"
    (source / "tools").mkdir(parents=True)
    (source / "tools" / "genesis-ctx").write_text("#!/usr/bin/env bash\n")
    (tracker / "context").mkdir()
    (tracker / "context" / "L0-core.md").write_text("# L0\n")
    repos = tmp_path / "repos"
    for n in gi.REPO_NAMES:
        (repos / n).mkdir(parents=True)
    kiro = tmp_path / "bin" / "kiro-cli"
    kiro.parent.mkdir()
    kiro.write_text(FAKE_KIRO)
    os.chmod(kiro, 0o755)
    monkeypatch.setenv("GENESIS_KIRO_CLI", str(kiro))
    i = Inst(tmp_path, home, tracker, source, repos)
    i.write("install.conf", f"TRACKER={tracker}   # comment\nREPOS={repos}\nMODEL=\n")
    i.profile("genesis-alpha")
    i.profile("genesis-beta", toolsSettings={})
    i.write("skills/genesis-one/SKILL.md", "---\nname: genesis-one\ndescription: does one thing\n---\n"
            "Use `{{GENESIS_HOME}}/bin/genesis-ctx area x`; docs in {{TRACKER}}/bible.\n")
    i.write("skills/genesis-one/references/template.md", "template for {{REPOS}}\n")
    i.write("hooks/guard.sh", "#!/usr/bin/env bash\nexit 0\n", 0o644)
    return i


def _all_installed(i: Inst) -> list[Path]:
    return [Path(p) for p in i.manifest()["files"]]


# ── fresh install / render ─────────────────────────────────────────────────────────────────────────────────────


def test_fresh_install_writes_everything_with_manifest_and_modes(inst, capsys):
    rc, out = inst.run("install", capsys=capsys)
    assert rc == 0, out
    assert "6 added" in out and "export PATH=" in out
    files = _all_installed(inst)
    assert inst.agents / "genesis-alpha.json" in files
    assert inst.ghome / "skills" / "genesis-one" / "references" / "template.md" in files
    assert not (inst.home / ".kiro" / "skills").exists()  # outside the default skill path
    for p in files:
        meta = inst.manifest()["files"][str(p)]
        assert gi.sha256(p.read_bytes()) == meta["sha256"]
    assert os.stat(inst.ghome / "hooks" / "guard.sh").st_mode & 0o777 == 0o755
    assert os.stat(inst.ghome / "bin" / "genesis-ctx").st_mode & 0o777 == 0o755
    m = inst.manifest()
    assert m["repos"] == str(inst.repos) and m["values"]["TRACKER"] == str(inst.tracker)


def test_render_leaves_no_placeholders_and_uses_absolute_paths(inst, capsys):
    assert inst.run("install", capsys=capsys)[0] == 0
    for p in _all_installed(inst):
        text = p.read_text()
        assert not gi.PLACEHOLDER.search(text), p
    prof = json.loads((inst.agents / "genesis-alpha.json").read_text())
    assert prof["resources"][1] == f"skill://{inst.ghome}/skills/genesis-one/SKILL.md"
    assert prof["model"] == "claude-test"  # MODEL empty → the profile's own value is kept
    assert f'exec "{inst.tracker}/agent-system/tools/genesis-ctx"' in (inst.ghome / "bin" / "genesis-ctx").read_text()
    assert str(inst.repos) in (inst.ghome / "skills/genesis-one/references/template.md").read_text()


def test_model_in_conf_overrides_profile_model(inst, capsys):
    inst.write("install.conf", f"TRACKER={inst.tracker}\nREPOS={inst.repos}\nMODEL=other-model\n")
    assert inst.run("install", capsys=capsys)[0] == 0
    assert json.loads((inst.agents / "genesis-beta.json").read_text())["model"] == "other-model"


def test_dry_run_writes_nothing(inst, capsys):
    rc, out = inst.run("install", "--dry-run", capsys=capsys)
    assert rc == 0 and "Dry run — nothing written." in out and "+ ~/.kiro/agents/genesis-alpha.json" in out
    assert not inst.ghome.exists()
    assert list(inst.agents.iterdir()) == []


def test_reinstall_is_idempotent(inst, capsys):
    assert inst.run("install", capsys=capsys)[0] == 0
    before = (inst.ghome / "install.json").read_text()
    rc, out = inst.run("install", capsys=capsys)
    assert rc == 0 and "up to date" in out and "6 unchanged" in out
    assert (inst.ghome / "install.json").read_text() == before
    assert inst.backups() == []


# ── update ─────────────────────────────────────────────────────────────────────────────────────────────────────


def test_update_edited_agent_is_one_changed_file_with_backup_and_diff(inst, capsys):
    assert inst.run("install", capsys=capsys)[0] == 0
    old = (inst.agents / "genesis-alpha.json").read_text()
    inst.profile("genesis-alpha", prompt="A new role prompt. `{{GENESIS_HOME}}/skills/genesis-one/SKILL.md`")
    rc, out = inst.run("update", "--dry-run", capsys=capsys)
    assert rc == 0 and "0 added · 1 changed · 0 removed · 5 unchanged" in out
    assert '+  "prompt": "A new role prompt.' in out  # unified diff in the dry run
    assert (inst.agents / "genesis-alpha.json").read_text() == old
    rc, out = inst.run("update", capsys=capsys)
    assert rc == 0
    assert "A new role prompt." in (inst.agents / "genesis-alpha.json").read_text()
    [b] = inst.backups()
    assert b.name == "genesis-alpha.json" and b.read_text() == old


def test_update_new_skill_is_added(inst, capsys):
    assert inst.run("install", capsys=capsys)[0] == 0
    inst.write("skills/genesis-two/SKILL.md", "---\nname: genesis-two\ndescription: two\n---\nbody\n")
    rc, out = inst.run("update", capsys=capsys)
    assert rc == 0 and "1 added · 0 changed · 0 removed" in out
    assert (inst.ghome / "skills/genesis-two/SKILL.md").is_file()
    assert inst.backups() == []


def test_update_deleted_hook_is_removed_and_backed_up(inst, capsys):
    inst.write("hooks/extra.sh", "#!/usr/bin/env bash\necho extra\n")
    assert inst.run("install", capsys=capsys)[0] == 0
    (inst.source / "hooks" / "extra.sh").unlink()
    rc, out = inst.run("update", capsys=capsys)
    assert rc == 0 and "0 added · 0 changed · 1 removed" in out
    assert not (inst.ghome / "hooks" / "extra.sh").exists()
    assert [b.name for b in inst.backups()] == ["extra.sh"]
    assert str(inst.ghome / "hooks" / "extra.sh") not in inst.manifest()["files"]


def test_update_without_install_refuses(inst, capsys):
    rc, out = inst.run("update", capsys=capsys)
    assert rc == 1 and "run install.sh first" in out


def test_local_edit_of_installed_file_is_backed_up_on_update(inst, capsys):
    assert inst.run("install", capsys=capsys)[0] == 0
    hook = inst.ghome / "hooks" / "guard.sh"
    hook.write_text("#!/usr/bin/env bash\n# my local hack\n")
    rc, out = inst.run("update", capsys=capsys)
    assert rc == 0 and "edited after the last install" in out
    assert "my local hack" not in hook.read_text()
    assert "my local hack" in inst.backups()[0].read_text()


# ── ownership ──────────────────────────────────────────────────────────────────────────────────────────────────


def test_foreign_file_at_a_destination_is_refused(inst, capsys):
    mine = inst.agents / "genesis-alpha.json"
    mine.write_text('{"name": "genesis-alpha", "mine": true}\n')
    rc, out = inst.run("install", capsys=capsys)
    assert rc == 1 and "Refusing" in out and "FOREIGN" in out
    assert json.loads(mine.read_text())["mine"] is True
    assert not inst.ghome.exists()


def test_foreign_same_name_agent_in_other_format_is_refused(inst, capsys):
    (inst.agents / "genesis-beta.md").write_text("---\nname: genesis-beta\n---\nmine\n")
    (inst.agents / "genesis-mine.json").write_text("{}\n")  # different name: left alone, warned
    rc, out = inst.run("install", capsys=capsys)
    assert rc == 1 and "genesis-beta.md" in out and "genesis-mine.json is a genesis-* agent" in out


def test_force_backs_up_foreign_files_then_installs(inst, capsys):
    (inst.agents / "genesis-alpha.json").write_text('{"mine": true}\n')
    (inst.agents / "genesis-beta.md").write_text("mine\n")
    rc, out = inst.run("install", "--force", capsys=capsys)
    assert rc == 0, out
    assert json.loads((inst.agents / "genesis-alpha.json").read_text())["name"] == "genesis-alpha"
    assert not (inst.agents / "genesis-beta.md").exists()
    assert sorted(b.name for b in inst.backups()) == ["genesis-alpha.json", "genesis-beta.md"]


def test_identical_foreign_file_is_adopted(inst, capsys):
    assert inst.run("install", capsys=capsys)[0] == 0
    (inst.ghome / "install.json").unlink()  # manifest lost; files still identical
    rc, out = inst.run("install", capsys=capsys)
    assert rc == 0 and "adopted" in out and (inst.ghome / "install.json").is_file()


def test_uninstall_removes_only_manifest_files(inst, capsys):
    assert inst.run("install", capsys=capsys)[0] == 0
    other = inst.agents / "someone-else.json"
    other.write_text("{}\n")
    note = inst.ghome / "skills" / "genesis-one" / "my-notes.txt"
    note.write_text("keep me\n")
    rc, out = inst.run("uninstall", "--dry-run", capsys=capsys)
    assert rc == 0 and (inst.agents / "genesis-alpha.json").exists()
    rc, out = inst.run("uninstall", capsys=capsys)
    assert rc == 0
    assert other.exists() and note.read_text() == "keep me\n"
    assert not (inst.agents / "genesis-alpha.json").exists()
    assert not (inst.ghome / "install.json").exists() and not (inst.ghome / "hooks").exists()
    assert (inst.ghome / "backups").is_dir()


# ── validation + preflight ─────────────────────────────────────────────────────────────────────────────────────


def _assert_invalid(inst, capsys, needle: str):
    rc, out = inst.run("install", capsys=capsys)
    assert rc == 1 and "Validation: FAILED" in out and needle in out, out
    assert not inst.ghome.exists() and list(inst.agents.iterdir()) == []


def test_validation_catches_missing_resource_path(inst, capsys):
    inst.profile("genesis-beta", toolsSettings={}, resources=["file://{{TRACKER}}/context/nope.md"])
    _assert_invalid(inst, capsys, "does not exist")


def test_validation_catches_unrendered_placeholder_and_unknown_skill(inst, capsys):
    inst.write("skills/genesis-one/references/template.md", "{{NOT_A_KEY}}\n")
    inst.profile("genesis-beta", toolsSettings={},
                 resources=["skill://{{GENESIS_HOME}}/skills/genesis-missing/SKILL.md"])
    rc, out = inst.run("install", capsys=capsys)
    assert rc == 1 and "{{NOT_A_KEY}}" in out and "not part of this installation" in out


def test_validation_rejects_bare_write_capable_shell_allow(inst, capsys):
    # 47-09 B1: re-introducing a `cat */node *` shell allow (a blanket for a write-capable command) is refused.
    prof = json.loads(json.dumps(PROFILE))
    prof["permissions"]["rules"].append({"capability": "shell", "match": ["cat *"], "effect": "allow"})
    inst.profile("genesis-beta", toolsSettings={}, permissions=prof["permissions"])
    rc, out = inst.run("install", capsys=capsys)
    assert rc == 1 and "blanket for a write-capable command" in out and "cat *" in out


def test_validation_catches_bad_permissions_and_tools(inst, capsys):
    prof = json.loads(json.dumps(PROFILE))
    prof["permissions"]["rules"].append({"capability": "execute_bash", "match": ["x"], "effect": "permit"})
    inst.profile("genesis-beta", toolsSettings={}, permissions=prof["permissions"], tools=["read", "telepathy"])
    rc, out = inst.run("install", capsys=capsys)
    assert rc == 1
    assert "unknown capability 'execute_bash'" in out and "'permit'" in out and "unknown tool 'telepathy'" in out


def test_validation_catches_missing_hook_and_bad_skill_frontmatter(inst, capsys):
    (inst.source / "hooks" / "guard.sh").unlink()  # still referenced by genesis-alpha
    inst.write("skills/genesis-one/SKILL.md", "---\nname: genesis-one\n---\nno description\n")
    rc, out = inst.run("install", capsys=capsys)
    assert rc == 1 and "guard.sh' does not exist" in out and "description missing" in out


def test_validation_requires_each_skill_named_by_path_in_prompt(inst, capsys):
    inst.profile("genesis-beta", toolsSettings={}, prompt="No skill paths here.")
    _assert_invalid(inst, capsys, "skill genesis-one is not named by path in the prompt")


def test_validation_catches_unknown_subagent_and_missing_permissions(inst, capsys):
    inst.profile("genesis-beta", toolsSettings={"subagent": {"availableAgents": ["genesis-ghost"]}}, permissions={})
    rc, out = inst.run("install", capsys=capsys)
    assert rc == 1 and "unknown agent 'genesis-ghost'" in out and "permissions.rules is required" in out


def test_preflight_fails_on_missing_repo_and_notes_v3_engine(inst, capsys):
    rc, out = inst.run("install", "--dry-run", capsys=capsys)
    assert "kiro-cli 2.32.0 + V3 engine (launch with `kiro-cli --v3" in out
    shutil.rmtree(inst.repos / "genesis-workflows")
    rc, out = inst.run("install", capsys=capsys)
    assert rc == 1 and "missing: genesis-workflows" in out and not inst.ghome.exists()


def test_preflight_warns_without_v3_engine(inst, capsys, monkeypatch):
    kiro = inst.root / "bin" / "kiro-old"
    kiro.write_text('#!/usr/bin/env bash\n[[ "$1" == --version ]] && echo "kiro-cli 2.1.0"\nexit 0\n')
    os.chmod(kiro, 0o755)
    monkeypatch.setenv("GENESIS_KIRO_CLI", str(kiro))
    rc, out = inst.run("install", "--dry-run", capsys=capsys)
    assert rc == 0 and "no V3 engine" in out


def test_conf_rejects_unknown_key_and_relative_path(inst, capsys):
    inst.write("install.conf", "TRAKCER=/x\n")
    assert inst.run("install", capsys=capsys)[0] == 2
    inst.write("install.conf", "REPOS=relative/path\n")
    rc, out = inst.run("install", capsys=capsys)
    assert rc == 2 and "absolute" in out


# ── the shipped sources ────────────────────────────────────────────────────────────────────────────────────────


def test_real_agent_system_renders_and_validates(tmp_path, monkeypatch):
    """The committed agents/skills/hooks pass the installer's validation (resources stubbed in a temp tracker)."""
    home = tmp_path / "home"
    (home / ".kiro" / "agents").mkdir(parents=True)
    monkeypatch.setenv("HOME", str(home))
    tracker = tmp_path / "tracker"
    src = tracker / "agent-system"
    for sub in ("agents", "skills", "hooks"):
        shutil.copytree(REAL_SOURCE / sub, src / sub, ignore=shutil.ignore_patterns("__pycache__", ".DS_Store"))
    cfg = gi.Config(source=src, tracker=tracker, repos=tmp_path / "repos", home=home / ".kiro" / "genesis",
                    agents_dir=home / ".kiro" / "agents", model="")
    desired = gi.build_desired(cfg)
    for item in desired.values():  # stub every file:// resource the profiles reference
        if item.source.startswith("agents/"):
            for r in json.loads(item.data)["resources"]:
                if r.startswith("file://"):
                    p = Path(r[len("file://"):])
                    p.parent.mkdir(parents=True, exist_ok=True)
                    p.write_text("stub\n")
    assert gi.validate(cfg, desired) == []
    names = sorted(p.stem for p in desired if p.parent == cfg.agents_dir)
    assert names == ["genesis-appian-dev", "genesis-dev", "genesis-docs", "genesis-release", "genesis-review",
                     "genesis-spec"]
    assert len({p.parts[-2] for p in desired if p.name == "SKILL.md"}) == 16   # + appian-dev, -development, -js-site


def test_genesis_docs_allows_read_only_git_on_code_repos(tmp_path, monkeypatch):
    # 47-09 m8 follow-up: genesis-docs gathers `git log <prev>..<new>` per code repo, so read-only
    # `git -C {{REPOS}}/* …` must be allowed (shell-guard still blocks push/tag and out-of-scope writes).
    home = tmp_path / "home"
    (home / ".kiro" / "agents").mkdir(parents=True)
    monkeypatch.setenv("HOME", str(home))
    tracker = tmp_path / "tracker"
    src = tracker / "agent-system"
    for sub in ("agents", "skills", "hooks"):
        shutil.copytree(REAL_SOURCE / sub, src / sub, ignore=shutil.ignore_patterns("__pycache__", ".DS_Store"))
    repos = tmp_path / "repos"
    cfg = gi.Config(source=src, tracker=tracker, repos=repos, home=home / ".kiro" / "genesis",
                    agents_dir=home / ".kiro" / "agents", model="")
    desired = gi.build_desired(cfg)
    docs = next(json.loads(i.data) for p, i in desired.items() if p.name == "genesis-docs.json")
    allow = [m for r in docs["permissions"]["rules"]
             if r["capability"] == "shell" and r["effect"] == "allow" for m in r["match"]]
    for sub in ("log", "show", "diff", "status", "describe"):
        assert f"git -C {repos}/* {sub}*" in allow, f"missing read-only git -C {sub}"
    # no push/tag crept into an allow rule for genesis-docs
    assert not any("push" in m or "tag" in m for m in allow)


def test_genesis_docs_writes_only_the_genesis_architecture_docs(tmp_path, monkeypatch):
    # The architecture docs live in the genesis repo (docs/architecture/); genesis-docs may write and commit
    # that folder only. Code trees, the other repos and .git stay denied, and the shell guard gets the folder
    # as a write root (so `cp`/redirects elsewhere in genesis are still refused).
    home = tmp_path / "home"
    (home / ".kiro" / "agents").mkdir(parents=True)
    monkeypatch.setenv("HOME", str(home))
    tracker = tmp_path / "tracker"
    src = tracker / "agent-system"
    for sub in ("agents", "skills", "hooks"):
        shutil.copytree(REAL_SOURCE / sub, src / sub, ignore=shutil.ignore_patterns("__pycache__", ".DS_Store"))
    repos = tmp_path / "repos"
    cfg = gi.Config(source=src, tracker=tracker, repos=repos, home=home / ".kiro" / "genesis",
                    agents_dir=home / ".kiro" / "agents", model="")
    desired = gi.build_desired(cfg)
    docs = next(json.loads(i.data) for p, i in desired.items() if p.name == "genesis-docs.json")
    rules = docs["permissions"]["rules"]
    w_allow = [m for r in rules if r["capability"] == "fs_write" and r["effect"] == "allow" for m in r["match"]]
    w_deny = [m for r in rules if r["capability"] == "fs_write" and r["effect"] == "deny" for m in r["match"]]
    arch = f"{repos}/genesis/docs/architecture"
    assert f"{arch}/**" in w_allow
    assert not any(m.startswith(str(repos)) and m != f"{arch}/**" for m in w_allow)
    assert f"{repos}/**" not in w_deny                       # a blanket deny would win over the folder allow
    for denied in ("genesis/genesis", "genesis/web", "genesis/packages", "genesis-workflows", "playwright-appian",
                   "genesis-hub-site"):
        assert f"{repos}/{denied}/**" in w_deny
    assert f"{repos}/**/.git/**" in w_deny
    sh_allow = [m for r in rules if r["capability"] == "shell" and r["effect"] == "allow" for m in r["match"]]
    assert f"git -C {repos}/genesis commit -m * -- docs/architecture" in sh_allow
    assert not any(m.startswith(f"git -C {repos}/genesis commit") and not m.endswith("-- docs/architecture")
                   for m in sh_allow)
    guard = next(h["action"]["command"] for h in docs["hooks"] if h["name"] == "shell-guard")
    assert f"--write-root {arch}" in guard
    assert f"--write-root {repos} " not in guard and f"--write-root {repos}/genesis " not in guard


# ── 47-09 m9: the documented retrieval form matches every profile's allow rules ───────────────────────────────
SHELL_META = set("|;&$`()<>\n")


def _shell_rule_matches(pattern: str, cmd: str) -> bool:
    """V3 shell-rule glob: `*` matches any run of characters (spaces included); everything else is literal."""
    import re
    return re.fullmatch(".*".join(re.escape(p) for p in pattern.split("*")), cmd, re.S) is not None


def _rendered_profiles(tmp_path, monkeypatch):
    home = tmp_path / "home"
    (home / ".kiro" / "agents").mkdir(parents=True)
    monkeypatch.setenv("HOME", str(home))
    tracker = tmp_path / "tracker"
    src = tracker / "agent-system"
    for sub in ("agents", "skills", "hooks"):
        shutil.copytree(REAL_SOURCE / sub, src / sub, ignore=shutil.ignore_patterns("__pycache__", ".DS_Store"))
    cfg = gi.Config(source=src, tracker=tracker, repos=tmp_path / "repos", home=home / ".kiro" / "genesis",
                    agents_dir=home / ".kiro" / "agents", model="")
    desired = gi.build_desired(cfg)
    return cfg, {p.stem: json.loads(i.data) for p, i in desired.items() if p.parent == cfg.agents_dir}


def test_documented_retrieval_form_matches_each_profiles_allow_rules(tmp_path, monkeypatch):
    import re
    import shlex
    import subprocess
    cfg, profiles = _rendered_profiles(tmp_path, monkeypatch)
    assert len(profiles) == 6
    ctx = f"{cfg.home}/bin/genesis-ctx"
    for name, prof in profiles.items():
        # the role prompt documents the one-call multi-id form with the rendered absolute path
        forms = re.findall(r"`(" + re.escape(ctx) + r" adr [^`]+)`", prof["prompt"])
        lessons = re.findall(r"`(lesson L-\d{3}(?: L-\d{3})+)`", prof["prompt"])
        assert forms and lessons, f"{name}: one-call multi-id retrieval form not documented in the prompt"
        forms += [f"{ctx} {lsn}" for lsn in lessons]
        rules = [r for r in prof["permissions"]["rules"] if r["capability"] == "shell"]
        guard = next(h["action"]["command"] for h in prof["hooks"] if h["name"] == "shell-guard")
        for form in forms:
            ids = form.split()[2:]
            assert len(ids) >= 2 and all(re.fullmatch(r"(ADR|L)-\d{3}", i) for i in ids), form
            assert not (set(form) & SHELL_META), f"{name}: documented form has shell metacharacters: {form}"
            allow = [m for r in rules if r["effect"] == "allow" for m in r["match"] if _shell_rule_matches(m, form)]
            other = [m for r in rules if r["effect"] != "allow" for m in r["match"] if _shell_rule_matches(m, form)]
            assert allow, f"{name}: `{form}` matches no shell allow rule"
            assert not other, f"{name}: `{form}` also matches ask/deny rule(s) {other}"
            # and the shell-guard hook (same args as the profile renders) lets it through
            args = shlex.split(guard)[1:]
            payload = json.dumps({"tool_input": {"command": form, "cwd": str(cfg.repos)}})
            r = subprocess.run(["bash", str(REAL_SOURCE / "hooks" / "shell-guard.sh"), *args],
                               input=payload, capture_output=True, text=True)
            assert r.returncode == 0, f"{name}: shell-guard blocked `{form}`: {r.stderr}"
    # L0-core §3 carries the same rule
    l0 = (REAL_SOURCE.parent / "context" / "L0-core.md").read_text(encoding="utf-8")
    sec3 = l0.split("## 3. Retrieval protocol", 1)[1].split("\n## ", 1)[0]
    assert re.search(r"genesis-ctx adr ADR-\d{3} ADR-\d{3}", sec3) and "one direct call" in sec3
    for word in ("loop", "pipe", "redirect"):
        assert word in sec3


def test_subagent_trust_matches_the_spec(tmp_path, monkeypatch):
    # 47-09 m6: genesis-dev may spawn AND auto-trust genesis-review (47-06 §4); nobody else trusts a sub-agent.
    _, profiles = _rendered_profiles(tmp_path, monkeypatch)
    sub = {n: (p.get("toolsSettings") or {}).get("subagent") or {} for n, p in profiles.items()}
    assert sub["genesis-dev"] == {"availableAgents": ["genesis-review"], "trustedAgents": ["genesis-review"]}
    for name in ("genesis-docs", "genesis-review", "genesis-spec", "genesis-release"):
        assert not sub[name].get("trustedAgents"), name
    # 47-09 round 3 (m6 live): V3 ignores trustedAgents for approval; only a `subagent` permission rule lets the
    # spawn run without a prompt (a non-interactive spawn was denied without it, allowed with it).
    sub_rules = {n: [r for r in p["permissions"]["rules"] if r["capability"] == "subagent"] for n, p in profiles.items()}
    assert sub_rules["genesis-dev"] == [{"capability": "subagent", "match": ["genesis-review"], "effect": "allow"}]
    for name in ("genesis-docs", "genesis-review", "genesis-spec", "genesis-release"):
        assert not [r for r in sub_rules[name] if r["effect"] == "allow"], name


def test_stop_lint_hooks_have_an_explicit_timeout(tmp_path, monkeypatch):
    # 47-09 m7: full `lint` on the real tracker measured ≤ 0.78 s (cold, under load) → 2× ≈ 1.6 s. The Stop hooks pin
    # the CLI default (10 s, array format = seconds) explicitly so they cover that with margin and never drop below it.
    _, profiles = _rendered_profiles(tmp_path, monkeypatch)
    stops = {n: h for n, p in profiles.items() for h in p.get("hooks", []) if h["trigger"] == "Stop"}
    assert set(stops) == {"genesis-docs", "genesis-spec"}
    for name, h in stops.items():
        assert "stop-lint.sh" in h["action"]["command"], name
        assert isinstance(h.get("timeout"), int) and h["timeout"] >= 10, name


def test_genesis_ctx_skill_documents_every_subcommand():
    # The genesis-ctx skill must not drift from the tool: every subcommand the CLI registers appears in it.
    import re
    import subprocess
    root = Path(__file__).resolve().parents[1]
    out = subprocess.run([str(root / "tools" / "genesis-ctx"), "--help"], capture_output=True, text=True, check=True).stdout
    block = out.split("COMMAND", 2)[-1]
    cmds = set(re.findall(r"(?m)^    ([a-z][a-z0-9-]+)\s", block))
    assert {"pack", "adr", "check", "verify-lossless"} <= cmds, cmds
    skill = (root / "skills" / "genesis-ctx" / "SKILL.md").read_text()
    missing = sorted(c for c in cmds if f"`{c}" not in skill)
    assert not missing, f"genesis-ctx skill does not document: {missing}"


def test_ctx_and_agent_system_skills_are_wired(tmp_path, monkeypatch):
    # Every agent gets the genesis-ctx skill; only genesis-docs gets genesis-agent-system. Both as a skill://
    # resource AND by absolute path in the prompt (KAS 0.66.43 skips profile skills on `chat --agent`).
    _, profiles = _rendered_profiles(tmp_path, monkeypatch)
    for name, p in profiles.items():
        for skill, wanted in (("genesis-ctx", True), ("genesis-agent-system", name == "genesis-docs")):
            in_res = any(r.endswith(f"/skills/{skill}/SKILL.md") for r in p["resources"])
            in_prompt = f"/skills/{skill}/SKILL.md" in p["prompt"]
            assert in_res == wanted and in_prompt == wanted, (name, skill)


# ── genesis-appian-dev: a profile with its own MCP server and machine-local (secret) values ──────────────────────
SECRET = "s3cr3t-Pa55-xyz"
APPIAN_CONF = (f"APPIAN_MCP_DIR=/opt/mcp\nAPPIAN_LCP_URL=https://site.example\nAPPIAN_AUTH_METHOD=basic\n"
               f"APPIAN_USERNAME=dev-user\nAPPIAN_PASSWORD={SECRET}\n")
MCP_SERVERS = {"appian": {"command": "/opt/homebrew/bin/uv", "args": ["run", "--directory", "{{APPIAN_MCP_DIR}}"],
                          "env": {"LCP_URL": "{{APPIAN_LCP_URL}}", "PASSWORD": "{{APPIAN_PASSWORD}}"}}}


def _mcp_profile(inst, **over):
    rules = json.loads(json.dumps(PROFILE["permissions"]["rules"]))
    rules.append({"capability": "mcp", "match": ["appian/*"], "effect": "allow"})
    fields = {"tools": ["read", "@appian"], "allowedTools": ["@appian"], "includeMcpJson": False,
              "mcpServers": MCP_SERVERS, "permissions": {"rules": rules}}
    fields.update(over)
    return inst.profile("genesis-gamma", **fields)


def test_mcp_profile_renders_local_values_and_keeps_the_secret_out_of_manifest_and_output(inst, capsys):
    inst.write("install.conf", f"TRACKER={inst.tracker}\nREPOS={inst.repos}\n{APPIAN_CONF}")
    _mcp_profile(inst)
    rc, out = inst.run("install", capsys=capsys)
    assert rc == 0, out
    installed = inst.agents / "genesis-gamma.json"
    prof = json.loads(installed.read_text())
    assert prof["mcpServers"]["appian"]["env"] == {"LCP_URL": "https://site.example", "PASSWORD": SECRET}
    assert prof["mcpServers"]["appian"]["args"][-1] == "/opt/mcp"
    assert os.stat(installed).st_mode & 0o777 == 0o600                    # a profile holding a secret is user-only
    assert os.stat(inst.agents / "genesis-alpha.json").st_mode & 0o777 == 0o644
    manifest = (inst.ghome / "install.json").read_text()
    assert SECRET not in manifest and inst.manifest()["values"]["APPIAN_PASSWORD"] == "(set)"
    assert inst.manifest()["values"]["APPIAN_USERNAME"] == "dev-user"
    assert SECRET not in out and "APPIAN_*: 5 of 5 set" in out
    # a changed secret updates the profile; the dry-run diff names neither the old nor the new value
    inst.write("install.conf", f"TRACKER={inst.tracker}\nREPOS={inst.repos}\n"
                               + APPIAN_CONF.replace(SECRET, "n3w-Secret-abc"))
    rc, out = inst.run("update", "--dry-run", capsys=capsys)
    assert rc == 0 and "genesis-gamma.json" in out, out
    assert SECRET not in out and "n3w-Secret-abc" not in out and "diff not shown" in out
    rc, out = inst.run("update", capsys=capsys)
    assert rc == 0 and json.loads(installed.read_text())["mcpServers"]["appian"]["env"]["PASSWORD"] == "n3w-Secret-abc"
    assert "n3w-Secret-abc" not in (inst.ghome / "install.json").read_text()


def test_unset_appian_values_warn_but_do_not_block_the_install(inst, capsys):
    _mcp_profile(inst)                                         # the fixture's install.conf sets no APPIAN_* key
    rc, out = inst.run("install", capsys=capsys)
    assert rc == 0, out
    assert "does not set APPIAN_MCP_DIR, APPIAN_LCP_URL, APPIAN_PASSWORD" in out
    assert "APPIAN_*: 0 of 5 set" in out


def test_no_warning_when_no_profile_uses_appian_values(inst, capsys):
    rc, out = inst.run("install", capsys=capsys)
    assert rc == 0 and "does not set APPIAN" not in out, out


@pytest.mark.parametrize("over, expected", [
    ({"tools": ["read", "@other"]}, "names MCP server 'other', which mcpServers does not declare"),
    ({"tools": ["read", "@bad name"]}, "unknown tool '@bad name'"),
    ({"allowedTools": ["@appian/createRecordType", "shell"]}, "allowedTools entry 'shell' is not in tools"),
    ({"allowedTools": ["@ghost"]}, "allowedTools: tool '@ghost' names MCP server 'ghost'"),
    ({"mcpServers": {"appian": {**MCP_SERVERS["appian"], "command": "uv"}}}, "mcpServers.appian.command must be"),
    ({"mcpServers": {"appian": {**MCP_SERVERS["appian"], "env": [{"name": "A", "value": "b"}]}}},
     "mcpServers.appian.env must be an object of strings"),
    ({"mcpServers": {"appian": {**MCP_SERVERS["appian"], "args": "run"}}}, "mcpServers.appian.args must be"),
    ({"mcpServers": []}, "mcpServers must be an object"),
    ({"includeMcpJson": "no"}, "includeMcpJson must be true or false"),
])
def test_validation_rejects_bad_mcp_wiring(inst, capsys, over, expected):
    _mcp_profile(inst, **over)
    rc, out = inst.run("install", "--dry-run", capsys=capsys)
    assert rc == 1 and expected in out, out


def test_validation_rejects_an_mcp_rule_for_an_undeclared_server(inst, capsys):
    rules = json.loads(json.dumps(PROFILE["permissions"]["rules"]))
    rules += [{"capability": "mcp", "match": ["jira/*"], "effect": "allow"},
              {"capability": "mcp", "match": ["appian"], "effect": "allow"}]
    _mcp_profile(inst, permissions={"rules": rules})
    rc, out = inst.run("install", "--dry-run", capsys=capsys)
    assert rc == 1, out
    assert "mcp match 'jira/*' names MCP server 'jira'" in out
    assert "mcp match 'appian' must be <server>/<tool glob>" in out


def test_appian_dev_profile_wires_its_server_skill_and_floors(tmp_path, monkeypatch):
    # The shipped genesis-appian-dev profile: its own `appian` MCP server (no global mcp.json), every placeholder a
    # machine-local value, the server auto-approved, the genesis-appian-dev skill by resource AND prompt path,
    # push/tag denied, and the installed agent system + .git internals not writable.
    cfg, profiles = _rendered_profiles(tmp_path, monkeypatch)
    p = profiles["genesis-appian-dev"]
    assert p["includeMcpJson"] is False and set(p["mcpServers"]) == {"appian"}
    srv = p["mcpServers"]["appian"]
    assert srv["args"][-2:] == ["-m", "lcp_mcp_server"] and set(srv["env"]) == {"LCP_URL", "LCP_AUTH_METHOD",
                                                                                "USERNAME", "PASSWORD"}
    assert all(v == "" for v in srv["env"].values())                     # nothing in the source: install.conf only
    src = (REAL_SOURCE / "agents" / "genesis-appian-dev.json").read_text()
    assert '"{{APPIAN_PASSWORD}}"' in src and '"{{APPIAN_USERNAME}}"' in src
    assert "@appian" in p["tools"] and p["allowedTools"] == ["@appian"]
    rules = p["permissions"]["rules"]
    assert {"capability": "mcp", "match": ["appian/*"], "effect": "allow"} in rules
    deny_w = [m for r in rules if r["capability"] == "fs_write" and r["effect"] == "deny" for m in r["match"]]
    assert f"{cfg.home}/**" in deny_w and "/**/.kiro/agents/**" in deny_w and "/**/.git/**" in deny_w
    deny_sh = [m for r in rules if r["capability"] == "shell" and r["effect"] == "deny" for m in r["match"]]
    assert "git push*" in deny_sh and "git tag*" in deny_sh
    skill = f"{cfg.home}/skills/genesis-appian-dev/SKILL.md"
    assert f"skill://{skill}" in p["resources"] and skill in p["prompt"]
    domain = f"{cfg.home}/skills/genesis-appian-development/SKILL.md"
    assert f"skill://{domain}" in p["resources"] and domain in p["prompt"]
    assert "genesis-workflows/skills/appian" not in p["prompt"]           # not the older library copy
    js = f"{cfg.home}/skills/genesis-appian-js-site/SKILL.md"
    assert f"skill://{js}" in p["resources"] and js in p["prompt"]
    build = f"python3 {cfg.home}/skills/genesis-appian-js-site/scripts/build_site.py *"
    assert build in [m for r in rules if r["capability"] == "shell" and r["effect"] == "allow" for m in r["match"]]
    guard = next(h["action"]["command"] for h in p["hooks"] if h["name"] == "shell-guard")
    assert "--allow-push-tag" not in guard


def test_appian_development_skill_is_the_unedited_server_bundle():
    # skills/genesis-appian-development is a verbatim copy of the Appian MCP server's bundled skill: every file must
    # match its .bundle-manifest sha256, except SKILL.md's frontmatter name (the installer needs name = folder).
    import hashlib
    root = REAL_SOURCE / "skills" / "genesis-appian-development"
    lines = (root / ".bundle-manifest").read_text(encoding="utf-8").splitlines()
    assert lines[0].startswith("version=")
    listed = dict(reversed(line.split(None, 1)) for line in lines[1:] if line.strip())
    on_disk = {str(p.relative_to(root)) for p in root.rglob("*") if p.is_file() and p.name != ".bundle-manifest"
               and "__pycache__" not in p.parts and p.name != ".DS_Store"}
    assert set(listed) <= on_disk, sorted(set(listed) - on_disk)
    # Leftovers of an older bundle that the server's install kept (copied as found): nothing current links to them.
    stale = {"references/component-loading-index.md", "references/documentation-lookup-strategy.md",
             "references/function-patterns-index.md", "references/sail-verification-checkpoint.md"}
    assert on_disk - set(listed) == stale
    current = "".join((root / rel).read_text(encoding="utf-8") for rel in listed)
    assert not [s for s in stale if s.split("/")[-1] in current]
    for rel, digest in listed.items():
        data = (root / rel).read_bytes()
        if rel == "SKILL.md":
            assert data.startswith(b'---\nname: "genesis-appian-development"\n')
            data = data.replace(b'name: "genesis-appian-development"', b'name: "appian"', 1)
        assert hashlib.sha256(data).hexdigest() == digest, f"{rel} differs from the server bundle"
