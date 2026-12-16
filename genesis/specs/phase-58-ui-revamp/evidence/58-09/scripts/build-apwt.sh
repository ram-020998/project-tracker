#!/usr/bin/env bash
# 58-09 A15 (57-20 §9): the proof-only apwt 0.4.0 from playwright-appian 554ac7b, in a scratch clone (the repo is not
# touched): npm version 0.4.0 --no-git-tag-version and src/core/version.ts VERSION = 0.4.0, as part 6 did for 4146d4a.
set -euo pipefail
exec > /tmp/58-09/build-apwt.log 2>&1
D=/tmp/58-09/apwt
rm -rf "$D"
git clone -q /Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian "$D"
cd "$D"
git checkout -q 554ac7b
git log --oneline -1
cp -f /Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/.npmrc . 2>/dev/null || true
npm ci --no-audit --no-fund > /tmp/58-09/build-apwt-npm.log 2>&1
npm version 0.4.0 --no-git-tag-version
grep -n "VERSION" src/core/version.ts
sed -i '' -E 's/(VERSION *= *")[0-9.]+(")/\10.4.0\2/' src/core/version.ts
grep -n "VERSION" src/core/version.ts
npm run build > /tmp/58-09/build-apwt-build.log 2>&1
npm pack --pack-destination /tmp/58-09 > /tmp/58-09/build-apwt-pack.log 2>&1
ls -la /tmp/58-09/playwright-appian-0.4.0.tgz
shasum /tmp/58-09/playwright-appian-0.4.0.tgz
tar -tzf /tmp/58-09/playwright-appian-0.4.0.tgz | grep -c "dist/"
date -u +%FT%TZ
