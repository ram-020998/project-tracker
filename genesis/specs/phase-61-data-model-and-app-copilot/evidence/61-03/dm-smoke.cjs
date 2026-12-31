// 61-03: open e-data-model.html in one state and width, report page errors, the model's counts, the layout time and
// the rendered node/edge counts, and save a screenshot. usage: node dm-smoke.cjs [state] [size] [width] [theme] [palette]
const fs = require("fs");
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const FILE = "file:///Users/ramaswamy.u/repo/project-tracker/genesis/dev-mockups/e-data-model.html";
const [state = "ready", size = "gss", width = "1440", theme = "light", palette = "indigo"] = process.argv.slice(2);
(async () => {
  fs.mkdirSync("/tmp/61-03/smoke", { recursive: true });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: +width, height: 900 }, reducedMotion: "reduce" });
  await ctx.addInitScript(([st, sz, th, pa]) => {
    localStorage.setItem("gx-mock-v1", JSON.stringify({ theme: th, palette: pa, brand: "indigo", font: "poppins", data: "busy" }));
    localStorage.setItem("gx-mock-e-dm-v1", JSON.stringify({ state: st, size: sz, biz: "stale", motion: "reduced" }));
  }, [state, size, theme, palette]);
  const p = await ctx.newPage();
  const errs = []; p.on("pageerror", (e) => errs.push("pageerror " + e.message)); p.on("console", (m) => m.type() === "error" && !/key" prop/.test(m.text()) && errs.push("console " + m.text().slice(0, 300)));
  const t0 = Date.now();
  await p.goto(FILE, { waitUntil: "networkidle" });
  await p.waitForSelector(".react-flow__node-dmTable, [data-cx^=empty], [data-cx=banner-failed]", { timeout: 60000 }).catch(() => errs.push("no content"));
  await p.waitForTimeout(1500);
  const info = await p.evaluate(() => ({ tables: window.__dm.view.tables.length, rels: window.__dm.view.relationships.length, other: window.__dm.view.other_types.length,
    groups: window.__dm.view.groupings.connection.length, nodes: document.querySelectorAll(".react-flow__node-dmTable").length, gnodes: document.querySelectorAll(".react-flow__node-dmGroup").length,
    edges: document.querySelectorAll(".react-flow__edge").length, zoom: getComputedStyle(document.querySelector(".dm-flow") || document.body).getPropertyValue("--z") }));
  const shot = `/tmp/61-03/smoke/${state}-${size}-${width}-${theme}-${palette}.png`;
  await p.screenshot({ path: shot });
  console.log(JSON.stringify({ ...info, ms: Date.now() - t0, shot }), errs.slice(0, 8));
  await b.close();
})();
