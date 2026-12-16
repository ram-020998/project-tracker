#!/usr/bin/env bash
# 58-10 CI-image run of genesis-workflows (0.30.0 working tree: pins on genesis.git@v0.86.0) in python:3.13 against
# the genesis release candidate 2020b2b0 from a git archive. The library is installed --no-deps: its pins name
# genesis.git@v0.86.0 (not tagged yet) and the container has no GitLab credentials (as 56-09's run-lib.sh).
set -u
echo "== gate 9 $(date -u +%FT%TZ)"
cd /w/genesis-workflows && python -I ci/check_internal_pins.py | tail -2
echo "== install genesis rc $(date -u +%FT%TZ)"
cd /w/genesis && scripts/install-packages.sh --dev --no-model --python python > /out/install-genesis.txt 2>&1; echo "install exit=$?"
cd /w/genesis-workflows && pip install -q --no-deps -e . > /out/install-lib.txt 2>&1; echo "lib install exit=$?"
python -c "import importlib.metadata as m; print({n: m.version(n) for n in ('genesis','genesis-core','kiro-agent-sdk','genesis-appian-parser','genesis-workflows')})"
echo "== validate_library $(date -u +%FT%TZ)"
python ci/validate_library.py 2>&1 | grep -E "skills check|VALIDATION|FAIL|Error" | tail -5
echo "== validate_skills $(date -u +%FT%TZ)"
python ci/validate_skills.py 2>&1 | tail -1
echo "== workflow-tests $(date -u +%FT%TZ)"
pytest -q -rs workflows --ignore=workflows/_fixtures > /out/lib-pytest.txt 2>&1; echo "pytest exit=$?"
tail -n 6 /out/lib-pytest.txt
echo "== done $(date -u +%FT%TZ)"
