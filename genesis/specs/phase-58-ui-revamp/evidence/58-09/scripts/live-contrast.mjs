// 58-09 A5: axe colour-contrast on the RENDERED pages of the acceptance server for every colour theme × Light/Dark
// (7 × 2), at 1280 px. Read-only. Records each failing node's ratio, colours and text (no memory or document text is
// kept: text is cut to 30 characters and the Memory/Documents pages are not in the list).
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const AXE = fs.readFileSync("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/genesis/web/node_modules/axe-core/axe.min.js", "utf8");
const OUT = "/tmp/genesis-review/58-09/live/contrast";
fs.mkdirSync(OUT, { recursive: true });
const APP = "_a-0000e5bc-4a9a-8000-9bbc-011c48011c48_930416";
const PAGES = [["home", "/applications"], ["runs", "/runs"], ["schedules", "/schedules"], ["catalog-agents", "/catalog/agents"],
  ["board", `/workbench/${APP}`], ["settings-mcp", "/settings/mcp/appian-dev"], ["settings-cli", "/settings/cli/apwt"],
  ["settings-appearance", "/settings/appearance"], ["app-overview", `/applications/${APP}?tab=overview`],
  ["app-library", `/applications/${APP}?tab=library`], ["app-executions", `/applications/${APP}?tab=executions`],
  ["app-features", `/applications/${APP}?tab=features`]];
const THEMES = ["indigo", "appian", "ocean", "forest", "plum", "ember", "graphite"];
const browser = await chromium.launch();
const rows = [];
for (const palette of THEMES) for (const mode of ["light", "dark"]) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(([p, m]) => { localStorage.setItem("genesis.palette", p); localStorage.setItem("genesis.theme", m); }, [palette, mode]);
  for (const [name, url] of PAGES) {
    const page = await ctx.newPage();
    await page.goto("http://127.0.0.1:8792" + url, { waitUntil: "networkidle", timeout: 45000 }).catch(() => {});
    await page.waitForTimeout(700);
    await page.addScriptTag({ content: AXE });
    const v = await page.evaluate(async () => {
      const r = await window.axe.run(document, { runOnly: ["color-contrast"] });
      return r.violations.flatMap((x) => x.nodes.map((n) => {
        const d = n.any[0]?.data ?? {};
        return { target: n.target.join(" ").slice(0, 120), ratio: d.contrastRatio, fg: d.fgColor, bg: d.bgColor, need: d.expectedContrastRatio,
          text: (document.querySelector(n.target[0])?.textContent ?? "").trim().slice(0, 30) };
      }));
    });
    rows.push({ palette, mode, page: name, fails: v });
    await page.close();
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(`${OUT}/result.json`, JSON.stringify(rows, null, 1));
for (const palette of THEMES) for (const mode of ["light", "dark"]) {
  const r = rows.filter((x) => x.palette === palette && x.mode === mode);
  const f = r.flatMap((x) => x.fails.map((y) => `${x.page}: ${y.ratio}:1 (need ${y.need}) ${y.fg} on ${y.bg} "${y.text}" ${y.target.slice(-60)}`));
  console.log(`${palette.padEnd(9)} ${mode.padEnd(5)} ${r.length} pages, ${f.length} failing nodes${f.length ? "\n    " + f.join("\n    ") : ""}`);
}
