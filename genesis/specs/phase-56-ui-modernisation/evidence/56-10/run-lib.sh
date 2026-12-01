#!/usr/bin/env bash
# 56-10 CI-image run of genesis-workflows (b4990ba + the 0.29.0 bump), python:3.13, against genesis from
# `git archive v0.85.0` (the tag). The library is installed --no-deps: the container has no GitLab credentials for the
# git+ssh pins, so the real pins are first resolved in the master pipeline (as at 55-12). Run with docker run --init.
set -u
exec > /out/lib-run.txt 2>&1
echo "== gate 9 $(date -u +%FT%TZ)"
cd /w/genesis-workflows && python -I ci/check_internal_pins.py | tail -2
echo "== install genesis v0.85.0 $(date -u +%FT%TZ)"
cd /w/genesis && scripts/install-packages.sh --dev --no-model --python python > /out/install-genesis.txt 2>&1; echo "install exit=$?"
cd /w/genesis-workflows && pip install -q --no-deps -e ".[dev]" > /out/install-lib.txt 2>&1; echo "lib install exit=$?"
python -c "import importlib.metadata as m; print({n: m.version(n) for n in ('genesis','genesis-core','kiro-agent-sdk','genesis-appian-parser','genesis-workflows')}); from genesis.lint import check_declared_skills; print('check_declared_skills ok')"
echo "== validate_library $(date -u +%FT%TZ)"
python ci/validate_library.py > /out/validate-library.txt 2>&1; echo "validate_library exit=$?"
grep -E "skills check|VALIDATION|FAIL" /out/validate-library.txt | tail -5
echo "== validate_skills $(date -u +%FT%TZ)"
python ci/validate_skills.py 2>&1 | tail -1
echo "== workflow-tests $(date -u +%FT%TZ)"
pytest -q workflows --ignore=workflows/_fixtures > /out/lib-pytest.txt 2>&1; echo "pytest exit=$?"
tail -n 1 /out/lib-pytest.txt
echo "== done $(date -u +%FT%TZ)"
