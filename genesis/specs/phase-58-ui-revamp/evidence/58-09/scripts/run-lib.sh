#!/usr/bin/env bash
# 58-09 CI-image run of genesis-workflows (990d33a), python:3.13, against the genesis candidate staged beside it
# (54b187fc, the working tree, not a tag). The library is installed --no-deps: the container has no GitLab
# credentials for the git+ssh pins (as at 55-12 and 56-10). Run with docker run --init.
set -u
exec > /out/lib-run.txt 2>&1
echo "== gate 9 $(date -u +%FT%TZ)"
cd /src/genesis-workflows && python -I ci/check_internal_pins.py | tail -2
echo "== install genesis candidate $(date -u +%FT%TZ)"
cd /src/genesis && scripts/install-packages.sh --dev --no-model --python python > /out/install-genesis.txt 2>&1; echo "install exit=$?"
cd /src/genesis-workflows && pip install -q --no-deps -e ".[dev]" > /out/install-lib.txt 2>&1; echo "lib install exit=$?"
python -c "import importlib.metadata as m; print({n: m.version(n) for n in ('genesis','genesis-core','kiro-agent-sdk','genesis-appian-parser','genesis-workflows')})"
command -v node npm npx || echo "no node/npm/npx in the image (expected)"
echo "== validate_library $(date -u +%FT%TZ)"
python ci/validate_library.py > /out/validate-library.txt 2>&1; echo "validate_library exit=$?"
grep -E "skills check|VALIDATION|FAIL|PASS" /out/validate-library.txt | tail -8
echo "== validate_skills $(date -u +%FT%TZ)"
python ci/validate_skills.py > /out/validate-skills.txt 2>&1; echo "validate_skills exit=$?"; tail -n 2 /out/validate-skills.txt
echo "== workflow-tests $(date -u +%FT%TZ)"
pytest -q workflows --ignore=workflows/_fixtures -ra > /out/lib-pytest.txt 2>&1; echo "pytest exit=$?"
grep -E "^(FAILED|ERROR)" /out/lib-pytest.txt
tail -n 1 /out/lib-pytest.txt
echo "== done $(date -u +%FT%TZ)"
