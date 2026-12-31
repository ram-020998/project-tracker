// 61-03 (rev 2): real-browser geometry at 1024 / 1280 / 1440 / 1920 × Light / Dark (L-090): page overflow, the one-line
// header, how much of the page the canvas gets, the floating toolbar in view, group labels overlapping at the overview,
// the drawer in view with nothing spilling and the picked table clear of it, truncated names at 100 %, level-1 names
// spilling at 45 %. Then, once, the layout itself for both data sizes × 3 groupings × 3 display modes (user item 7):
// no two boxes or groups overlap, every box sits in its group, NO routed line crosses a box other than its own two
// ends, and no two lines run along the same segment (shared ports excepted). Screenshots to /tmp/61-03/widths/.
const fs = require("fs");
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const FILE = "file:///Users/ramaswamy.u/repo/project-tracker/genesis/dev-mockups/e-data-model.html";
const T = (n) => `jdbc/Appian|${n}`;
async function open(b, width, theme, size = "gss") {
  const ctx = await b.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  await ctx.addInitScript(([th, sz]) => {
    localStorage.setItem("gx-mock-v1", JSON.stringify({ theme: th, palette: "indigo", brand: "indigo", font: "poppins", data: "busy" }));
    localStorage.setItem("gx-mock-e-dm-v1", JSON.stringify({ state: "ready", size: sz, biz: "stale", motion: "reduced" }));
  }, [theme, size]);
  const p = await ctx.newPage();
  await p.goto(FILE, { waitUntil: "networkidle" });
  await p.waitForSelector(".react-flow__node-dmTable"); await p.waitForTimeout(900);
  return { ctx, p };
}
const zoomOn = (p, id, z) => p.evaluate(([id, z]) => { const a = window.__dmApi; const pos = a.layout.pos[id]; a.rf.setCenter(pos.x + 124, pos.y + 160, { zoom: z, duration: 0 }); a.setZ(z); }, [id, z]);
(async () => {
  fs.mkdirSync("/tmp/61-03/widths", { recursive: true });
  const b = await chromium.launch();
  const out = []; let fails = 0;
  const line = (ok, s) => { out.push(`${ok ? "PASS" : "FAIL"} ${s}`); if (!ok) fails++; };
  for (const width of [1024, 1280, 1440, 1920]) for (const theme of ["light", "dark"]) {
    const { ctx, p } = await open(b, width, theme);
    const tag = `${width} ${theme}`;
    const g = await p.evaluate(() => {
      const r = (s) => document.querySelector(s).getBoundingClientRect();
      const head = document.querySelector("h1").parentElement.getBoundingClientRect(); const c = r("[data-probe=dm-canvas]"); const tb = r("[data-cx=float-toolbar]"); const zr = r("[data-cx=zoom-readout]");
      const labels = [...document.querySelectorAll("[data-cx=group-label]")].map((e) => e.getBoundingClientRect()).filter((x) => x.width > 0);
      let overlaps = 0; for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) { const a = labels[i], d = labels[j]; if (a.left < d.right - 1 && d.left < a.right - 1 && a.top < d.bottom - 1 && d.top < a.bottom - 1) overlaps++; }
      const trunc = [...document.querySelectorAll("[data-cx=group-label] span.truncate")].filter((e) => e.scrollWidth > e.clientWidth + 1).length;
      return { pageOverflow: document.documentElement.scrollWidth - window.innerWidth, headH: Math.round(head.height), share: +((c.width * c.height) / (window.innerWidth * window.innerHeight) * 100).toFixed(0), cw: Math.round(c.width), ch: Math.round(c.height),
        tbIn: tb.right <= window.innerWidth && tb.top >= c.top, tbHitsReadout: tb.left < zr.right && tb.top < zr.bottom, labels: labels.length, overlaps, trunc, zoom: +getComputedStyle(document.querySelector(".dm-flow")).getPropertyValue("--z") };
    });
    line(g.pageOverflow <= 0, `${tag}: no page overflow (${g.pageOverflow} px)`);
    line(g.headH <= 56, `${tag}: one-line header (${g.headH} px); the canvas is ${g.cw}×${g.ch} px = ${g.share} % of the window`);
    line(g.tbIn && !g.tbHitsReadout, `${tag}: the floating toolbar is in view and clear of the zoom readout`);
    line(g.overlaps === 0, `${tag}: overview at ${Math.round(g.zoom * 100)} %: ${g.labels} group labels, ${g.overlaps} overlapping, ${g.trunc} truncated (full name in the title)`);
    await p.screenshot({ path: `/tmp/61-03/widths/${width}-${theme}-overview.png` });
    await p.click("#dm-tables-btn"); await p.waitForTimeout(250);
    await p.click(`[data-list-item][data-id="${T("AS_GSS_VENDOR_CERTIFICATION")}"]`); await p.waitForTimeout(700); await p.mouse.move(1, 1);
    const d = await p.evaluate(() => {
      const a = document.querySelector("aside[aria-label='Table details']"); const r = a.getBoundingClientRect();
      const spill = [...a.querySelectorAll("*")].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === "visible" && !/truncate/.test(e.className)).length;
      const n = document.querySelector('.react-flow__node[data-id="jdbc/Appian|AS_GSS_VENDOR_CERTIFICATION"]'); const nr = n && n.getBoundingClientRect();
      const tb = document.querySelector("[data-cx=float-toolbar]").getBoundingClientRect();
      return { inView: r.right <= window.innerWidth + 0.5 && r.left >= 0 && r.bottom <= window.innerHeight + 1, w: Math.round(r.width), spill, clear: !!nr && nr.left + nr.width / 2 < r.left, tbClear: tb.right <= r.left };
    });
    line(d.inView && d.spill === 0, `${tag}: drawer ${d.w} px, in view, ${d.spill} spilling elements`);
    line(d.clear && d.tbClear, `${tag}: the picked table and the toolbar sit clear of the drawer`);
    await p.keyboard.press("Escape"); await p.keyboard.press("Escape"); await p.waitForTimeout(200);
    await zoomOn(p, T("AS_GSS_EVALUATION"), 1); await p.waitForTimeout(400);
    const t = await p.evaluate(() => {
      const c = document.querySelector("[data-probe=dm-canvas]").getBoundingClientRect();
      const vis = (e) => { const r = e.getBoundingClientRect(); return r.right > c.left && r.left < c.right && r.bottom > c.top && r.top < c.bottom; };
      const names = [...document.querySelectorAll("[data-cx=box-name]")].filter(vis); const rows = [...document.querySelectorAll(".dm-row .cn")].filter(vis);
      return { names: names.length, tn: names.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent), rows: rows.length, tr: rows.filter((e) => e.scrollWidth > e.clientWidth + 1).length };
    });
    line(t.tr === 0, `${tag}: 100 %: ${t.names} box names in view, ${t.tn.length} truncated ${t.tn.length ? "(" + t.tn.join(", ") + ")" : ""}; ${t.rows} column names, ${t.tr} truncated`);
    await p.screenshot({ path: `/tmp/61-03/widths/${width}-${theme}-100.png` });
    await zoomOn(p, T("AS_GSS_EVALUATION"), 0.45); await p.waitForTimeout(400);
    const big = await p.evaluate(() => { const els = [...document.querySelectorAll(".dm-big")]; return { n: els.length, spill: els.filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).map((e) => e.querySelector("span").textContent) }; });
    line(big.spill.length === 0, `${tag}: 45 %: ${big.n} level-1 names, ${big.spill.length} spill their box ${big.spill.slice(0, 3).join(", ")}`);
    await ctx.close();
  }
  for (const size of ["gss", "large"]) {
    const { ctx, p } = await open(b, 1440, "light", size);
    await p.click("#dm-tables-btn"); await p.waitForTimeout(250);
    for (const gb of ["Connection", "Name prefix", "Business entity"]) for (const dm of ["All columns", "Keys only", "Names only"]) {
      await p.click(`[role=tab]:has-text('${gb}')`); await p.click(`[role=tab]:has-text('${dm}')`);
      await p.waitForFunction(() => window.__dmApi && window.__dmApi.ready, null, { timeout: 60000 }); await p.waitForTimeout(700);
      const r = await p.evaluate(() => {
        const L = window.__dmApi.layout; const ids = Object.keys(L.pos); const W = 248; let ov = 0, outside = 0, gov = 0, crossBox = 0, shared = 0;
        const box = (id) => ({ x: L.pos[id].x, y: L.pos[id].y, w: W, h: L.boxes[id].h });
        for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const a = box(ids[i]), c = box(ids[j]); if (a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h) ov++; }
        for (const gbx of L.groupBoxes) for (const id of gbx.g.table_ids) { const a = L.pos[id] && box(id); if (a && (a.x < gbx.x - 0.5 || a.y < gbx.y - 0.5 || a.x + a.w > gbx.x + gbx.w + 0.5 || a.y + a.h > gbx.y + gbx.h + 0.5)) outside++; }
        const G = L.groupBoxes; for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) { const a = G[i], c = G[j]; if (a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h) gov++; }
        // routed lines: every segment against every box except the line's own two tables (1 px inset), and pairs of
        // collinear segments of different lines that overlap by more than 2 px (lines leaving one shared port excepted)
        const rel = Object.fromEntries(L.rels.map((x) => [x.id, x]));
        const segs = [];
        for (const [rid, pts] of Object.entries(L.paths)) { if (L.cross.has(rid)) continue; for (let k = 0; k + 1 < pts.length; k++) segs.push({ rid, a: pts[k], b: pts[k + 1], first: k === 0, last: k + 2 === pts.length }); }
        const boxesList = ids.map((id) => [id, box(id)]);
        for (const s of segs) {
          const r0 = rel[s.rid]; const x1 = Math.min(s.a.x, s.b.x), x2 = Math.max(s.a.x, s.b.x), y1 = Math.min(s.a.y, s.b.y), y2 = Math.max(s.a.y, s.b.y);
          for (const [id, q] of boxesList) { if (id === r0.from_table || id === r0.to_table) continue; if (x1 < q.x + q.w - 1 && x2 > q.x + 1 && y1 < q.y + q.h - 1 && y2 > q.y + 1) { crossBox++; break; } }
        }
        const H = segs.filter((s) => Math.abs(s.a.y - s.b.y) < 0.01), V = segs.filter((s) => Math.abs(s.a.x - s.b.x) < 0.01);
        const sameEnd = (s, t) => { const rs = rel[s.rid], rt = rel[t.rid]; const os = rs.cardinality === "one_to_many" ? rs.from_table : rs.to_table; const ot = rt.cardinality === "one_to_many" ? rt.from_table : rt.to_table; return os === ot || (rs.from_table === rt.from_table && rs.from_columns[0] === rt.from_columns[0]); };
        for (const [list, ax, bx] of [[H, "y", "x"], [V, "x", "y"]]) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
          const s = list[i], t = list[j]; if (s.rid === t.rid || Math.abs(s.a[ax] - t.a[ax]) > 0.5) continue;
          const lo = Math.max(Math.min(s.a[bx], s.b[bx]), Math.min(t.a[bx], t.b[bx])), hi = Math.min(Math.max(s.a[bx], s.b[bx]), Math.max(t.a[bx], t.b[bx]));
          if (hi - lo > 2 && !sameEnd(s, t)) shared++;
        }
        return { n: ids.length, ov, outside, gov, crossBox, shared, routed: Object.keys(L.paths).length, cross: L.cross.size, ms: L.ms, groups: G.length,
          ext: [Math.round(Math.max(...G.map((g) => g.x + g.w))), Math.round(Math.max(...G.map((g) => g.y + g.h)))] };
      });
      line(r.ov === 0 && r.outside === 0 && r.gov === 0 && r.crossBox === 0 && r.shared === 0, `layout ${size} · ${gb} · ${dm}: ${r.n} boxes, ${r.groups} groups; overlaps ${r.ov} boxes / ${r.gov} groups / ${r.outside} outside; ${r.routed} routed lines: ${r.crossBox} cross a box, ${r.shared} share a segment with an unrelated line; ${r.cross} between groups (on hover); ${r.ext[0]}×${r.ext[1]} px; ELK ${r.ms} ms`);
    }
    await ctx.close();
  }
  await b.close();
  fs.writeFileSync("/tmp/61-03/widths.txt", out.join("\n") + "\n");
  console.log(out.join("\n") + `\n${fails ? fails + " FAIL" : "ALL PASS"}`);
})();
