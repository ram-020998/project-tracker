#!/usr/bin/env bash
# 58-10 §0 (n5): CI-image run of playwright-appian (554ac7b + the n5 test timeouts) in its CI image
# (mcr.microsoft.com/playwright:v1.59.1-jammy), mirroring .gitlab-ci.yml's lint, unit, build and install-smoke jobs
# (L-112; 58-09's run-apwt.sh). live-e2e is manual in CI and not run. Run with docker run --init.
set -u
exec > /out/apwt-run.txt 2>&1
cd /src/playwright-appian
export npm_config_audit=false npm_config_fund=false
echo "== node $(node --version) npm $(npm --version) registry $(npm config get registry) $(date -u +%FT%TZ)"
npm ci --prefer-offline > /out/apwt-npm-ci.txt 2>&1; echo "npm ci exit=$?"; tail -n 3 /out/apwt-npm-ci.txt
echo "== lint $(date -u +%FT%TZ)"
npm run lint > /out/apwt-lint.txt 2>&1; echo "lint exit=$?"; tail -n 3 /out/apwt-lint.txt
npm run typecheck > /out/apwt-typecheck.txt 2>&1; echo "typecheck exit=$?"
echo "== unit $(date -u +%FT%TZ)"
xvfb-run --auto-servernum npm run coverage -- --minWorkers=1 --maxWorkers=4 > /out/apwt-unit.txt 2>&1; echo "unit exit=$?"
grep -E "Test Files|Tests |FAIL|timed out" /out/apwt-unit.txt | tail -8
echo "== build $(date -u +%FT%TZ)"
npm run build > /out/apwt-build.txt 2>&1; echo "build exit=$?"
npx --no-install vitest run tests/invariants/architecture.test.ts tests/invariants/dual-build.test.ts tests/package/pack.test.ts > /out/apwt-build-tests.txt 2>&1; echo "build tests exit=$?"
grep -E "Test Files|Tests " /out/apwt-build-tests.txt | tail -2
npm pack --dry-run > /out/apwt-pack.txt 2>&1; echo "pack dry-run exit=$?"; tail -n 3 /out/apwt-pack.txt
echo "== install-smoke $(date -u +%FT%TZ)"
npm run smoke:install > /out/apwt-smoke.txt 2>&1; echo "smoke exit=$?"; tail -n 3 /out/apwt-smoke.txt
echo "== done $(date -u +%FT%TZ)"
