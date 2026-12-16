#!/usr/bin/env bash
# 58-09 CI-image run of the genesis frontend job (node:20) on the combined candidate (54b187fc) (L-112).
# The staged tree has no .git, so the stale-bundle guard compares the fresh build with a copy of the committed bundle.
set -u
exec > /out/frontend-run.txt 2>&1
cd /src/genesis/web
cp -R static /tmp/static-committed
echo "== node $(node --version) npm $(npm --version) registry $(npm config get registry) $(date -u +%FT%TZ)"
npm ci > /out/npm-ci.txt 2>&1; echo "npm ci exit=$?"; tail -n 4 /out/npm-ci.txt
npm run lint > /out/lint.txt 2>&1; echo "lint exit=$?"; grep -E "problems?" /out/lint.txt | tail -1
npm run typecheck > /out/typecheck.txt 2>&1; echo "typecheck exit=$?"
npm test > /out/vitest.txt 2>&1; echo "vitest exit=$?"; grep -E "Test Files|Tests " /out/vitest.txt | tail -2
npm run build > /out/build.txt 2>&1; echo "build exit=$?"
diff -rq /tmp/static-committed static > /out/stale.txt 2>&1; echo "stale-bundle diff exit=$? (0 = identical)"; head -5 /out/stale.txt
echo "== done $(date -u +%FT%TZ)"
