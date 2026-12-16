// 58-12 (A5 re-run, L-090): the 58-09 review's live-contrast.mjs extended to 1024 / 1280 / 1440 / 1920 px, every
// colour theme × Light/Dark (7 × 2), on the rendered pages of the review's acceptance server (:8792, a store copy;
// read-only GETs). Pages: the review's 12 (the board page holds the active Boards row with the tile, m2), plus the
// Catalog (the prerequisite chips, m3), a launch page (its chips), the Runs page with a workflow picked (D30/D31) and
// a failed-status View current (M1), and the Home hero (the orbit tiles, m1). axe colour-contrast; text cut to 30
// characters; the Memory/Documents pages are not in the list (no memory or document text is kept).
// Usage: node live-contrast.mjs [base] [out]
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const AXE = fs.readFileSync("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/genesis/web/node_modules/axe-core/axe.min.js", "utf8");
const BASE = process.argv[2] ?? "http://127.0.0.1:8792";
const OUT = process.argv[3] ?? "/tmp/genesis-review/58-12-r4/contrast";
fs.mkdirSync(OUT, { recursive: true });
const APP = "_a-0000e5bc-4a9a-8000-9bbc-011c48011c48_930416";
const PAGES = [["home", "/applications"], ["runs", "/runs"], ["runs-failed-workflow", "/runs?status=failed&workflow=sync-application"],
  ["schedules", "/schedules"], ["catalog", "/catalog"], ["catalog-agents", "/catalog/agents"], ["launch", "/catalog/erd-generation/launch"],
  ["board", `/workbench/${APP}`], ["settings-mcp", "/settings/mcp/appian-dev"], ["settings-cli", "/settings/cli/apwt"],
  ["settings-appearance", "/settings/appearance"], ["app-overview", `/applications/${APP}?tab=overview`],
  ["app-library", `/applications/${APP}?tab=library`], ["app-executions", `/applications/${APP}?tab=executions`],
  ["app-features", `/applications/${APP}?tab=features`]];
const THEMES = ["indigo", "appian", "ocean", "forest", "plum", "ember", "graphite"];
const WIDTHS = (process.env.WIDTHS ?? "1024,1280,1440,1920").split(",").map(Number);
const browser = await chromium.launch();
const rows = [];
for (const width of WIDTHS) for (const palette of THEMES) for (const mode of ["light", "dark"]) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  await ctx.addInitScript(([p, m]) => { localStorage.setItem("genesis.palette", p); localStorage.setItem("genesis.theme", m); }, [palette, mode]);
  for (const [name, url] of PAGES) {
    const page = await ctx.newPage();
    await page.goto(BASE + url, { waitUntil: "networkidle", timeout: 45000 }).catch(() => {});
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
    // review round 4: prove the page rendered (a swallowed goto failure would read as 0 failing nodes)
    const seen = await page.evaluate(() => ({ shell: !!document.querySelector("nav[aria-label=Sections]"),
      main: (document.querySelector("main")?.innerText ?? "").trim().length,
      theme: document.documentElement.className, palette: document.documentElement.dataset.palette ?? "" }));
    rows.push({ width, palette, mode, page: name, fails: v, seen });
    await page.close();
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(`${OUT}/result.json`, JSON.stringify(rows, null, 1));
let total = 0;
for (const width of WIDTHS) for (const palette of THEMES) for (const mode of ["light", "dark"]) {
  const r = rows.filter((x) => x.width === width && x.palette === palette && x.mode === mode);
  const f = r.flatMap((x) => x.fails.map((y) => `${x.page}: ${y.ratio}:1 (need ${y.need}) ${y.fg} on ${y.bg} "${y.text}" ${y.target.slice(-60)}`));
  total += f.length;
  console.log(`${String(width).padEnd(5)} ${palette.padEnd(9)} ${mode.padEnd(5)} ${r.length} pages, ${f.length} failing nodes${f.length ? "\n    " + f.join("\n    ") : ""}`);
}
console.log(`${rows.length} page views (${WIDTHS.length} widths × ${THEMES.length} themes × 2 modes × ${PAGES.length} pages), ${total} failing nodes`);
const blank = rows.filter((x) => !x.seen.shell || x.seen.main < 20);
const wrongTheme = rows.filter((x) => !x.seen.theme.includes(`theme-${x.mode}`) || (x.seen.palette && x.seen.palette !== x.palette));
console.log(`rendered check: ${blank.length} views without the shell or main text${blank.length ? " " + blank.map((x) => `${x.page}@${x.width}/${x.palette}/${x.mode}`).slice(0, 20).join(" ") : ""}; ${wrongTheme.length} views not in the asked theme`);
