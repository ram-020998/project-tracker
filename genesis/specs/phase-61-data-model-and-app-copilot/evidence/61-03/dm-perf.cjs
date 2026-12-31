// 61-03: D14 (13) — does the large synthetic model (300 tables / ~600 relationships) pan and zoom smoothly? Real
// Chromium, real mouse wheel and drag, motion on, at 1280 and 1920 × Light / Dark. Records every animation frame's
// delta and the long tasks during each gesture: the overview pan, the wheel zoom through all four levels (each level
// change re-renders the boxes), a pan at 100 %, and hovering boxes. Writes /tmp/61-03/perf.json.
// Note: headless Chromium on this Mac, not a slow machine; 61-08 re-measures in the app (dev build is slower).
const fs = require("fs");
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const FILE = "file:///Users/ramaswamy.u/repo/project-tracker/genesis/dev-mockups/e-data-model.html";
(async () => {
  const b = await chromium.launch();
  const all = {};
  for (const width of [1280, 1920]) for (const theme of ["light", "dark"]) {
    const ctx = await b.newContext({ viewport: { width, height: 900 } });
    await ctx.addInitScript((th) => {
      localStorage.setItem("gx-mock-v1", JSON.stringify({ theme: th, palette: "indigo", brand: "indigo", font: "poppins", data: "busy" }));
      localStorage.setItem("gx-mock-e-dm-v1", JSON.stringify({ state: "ready", size: "large", biz: "stale", motion: "on" }));
      localStorage.setItem("e-panel-open", "false");
      window.__frames = []; window.__long = [];
      new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push(e.duration); }).observe({ type: "longtask", buffered: true });
      let last = 0; const tick = (t) => { if (last) window.__frames.push(t - last); last = t; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
    }, theme);
    const p = await ctx.newPage();
    const t0 = Date.now();
    await p.goto(FILE, { waitUntil: "networkidle" });
    await p.waitForSelector(".react-flow__node-dmTable", { timeout: 60000 });
    const firstPaint = Date.now() - t0;
    await p.waitForTimeout(1200);
    const elk = await p.evaluate(() => window.__dmApi.layout.ms);
    const box = await p.evaluate(() => { const r = document.querySelector("[data-probe=dm-canvas]").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    const measure = async (name, fn) => {
      await p.evaluate(() => { window.__frames = []; window.__long = []; });
      const s = Date.now(); await fn(); const ms = Date.now() - s;
      const r = await p.evaluate(() => ({ f: window.__frames.slice(), l: window.__long.slice() }));
      const f = r.f.slice().sort((a, b) => a - b); const pc = (q) => +(f[Math.min(f.length - 1, Math.floor(q * f.length))] || 0).toFixed(1);
      const res = { ms, frames: f.length, fps: +(f.length / (ms / 1000)).toFixed(0), p50: pc(0.5), p95: pc(0.95), max: +(f[f.length - 1] || 0).toFixed(1), longTasks: r.l.length, longestTask: Math.round(Math.max(0, ...r.l)), over50: f.filter((x) => x > 50).length };
      (all[`${width} ${theme}`] = all[`${width} ${theme}`] || { firstPaint, elk })[name] = res;
      console.log(`${width} ${theme} ${name.padEnd(26)} ${res.fps} fps · p50 ${res.p50} ms · p95 ${res.p95} ms · max ${res.max} ms · frames > 50 ms: ${res.over50} · long tasks ${res.longTasks} (longest ${res.longestTask} ms)`);
    };
    const drag = async (dx, dy, steps) => { await p.mouse.move(box.x, box.y); await p.mouse.down(); for (let i = 1; i <= steps; i++) { await p.mouse.move(box.x + (dx * i) / steps, box.y + (dy * i) / steps); await p.waitForTimeout(16); } await p.mouse.up(); };
    await measure("pan at the overview", () => drag(-500, -250, 40));
    await p.evaluate(() => { const a = window.__dmApi; const pos = a.layout.pos["jdbc/Appian|AS_GSS_INV_INVOICE"]; const z = a.rf.getZoom(); a.rf.setCenter(pos.x + 124, pos.y + 160, { zoom: z, duration: 0 }); });
    await p.waitForTimeout(300);
    await measure("wheel zoom 7% → 140%", async () => { await p.mouse.move(box.x, box.y); for (let i = 0; i < 36; i++) { await p.mouse.wheel(0, -110); await p.waitForTimeout(30); } await p.waitForTimeout(300); });
    const z = await p.evaluate(() => window.__dmApi.rf.getZoom());
    const recentre = () => p.evaluate(() => { const a = window.__dmApi; const id = "jdbc/Appian|AS_GSS_INV_INVOICE"; const pos = a.layout.pos[id]; const z = a.rf.getZoom(); a.rf.setCenter(pos.x + 124, pos.y + 160, { zoom: z, duration: 0 }); a.setZ(z); });
    await recentre(); await p.waitForTimeout(400);
    const inView = () => p.evaluate(() => document.querySelectorAll(".react-flow__node-dmTable").length);
    const before = await inView();
    await measure(`pan at ${Math.round(z * 100)}% (all columns)`, async () => { await drag(-350, -180, 25); await drag(350, 180, 25); });
    all[`${width} ${theme}`].boxesInViewAtZoom = before;
    await recentre(); await p.waitForTimeout(300);
    await measure("hover 12 boxes", async () => { const ns = await p.$$(".react-flow__node-dmTable"); let n = 0; for (const el of ns) { const bb = await el.boundingBox(); if (!bb || bb.x < 400 || bb.y < 250 || bb.x > width - 100 || bb.y > 850) continue; await p.mouse.move(bb.x + 40, bb.y + 20); await p.waitForTimeout(120); if (++n >= 12) break; } all[`${width} ${theme}`].hovered = n; });
    const dom = await p.evaluate(() => ({ nodes: document.querySelectorAll(".react-flow__node").length, edges: document.querySelectorAll(".react-flow__edge").length, elements: document.querySelectorAll("*").length }));
    all[`${width} ${theme}`].domAtZoom = dom;
    await measure("wheel zoom back out", async () => { await p.mouse.move(box.x, box.y); for (let i = 0; i < 36; i++) { await p.mouse.wheel(0, 110); await p.waitForTimeout(30); } await p.waitForTimeout(300); });
    const domFit = await p.evaluate(() => ({ nodes: document.querySelectorAll(".react-flow__node").length, edges: document.querySelectorAll(".react-flow__edge").length, elements: document.querySelectorAll("*").length }));
    all[`${width} ${theme}`].domZoomedOut = domFit;
    console.log(`${width} ${theme} first boxes ${firstPaint} ms after load start · ELK ${elk} ms · ${before} boxes in view at ${Math.round(z * 100)}% · hovered ${all[`${width} ${theme}`].hovered} · DOM at zoom ${JSON.stringify(dom)} · zoomed out ${JSON.stringify(domFit)}`);
    await ctx.close();
  }
  await b.close();
  fs.mkdirSync("/tmp/61-03", { recursive: true });
  fs.writeFileSync("/tmp/61-03/perf.json", JSON.stringify(all, null, 1));
})();
