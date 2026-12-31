// 61-03: screenshot every scene of e-data-model.html for review (writes /tmp/61-03/scenes/<name>.png; never commit).
// Revision 2: the canvas fills the page; "Tables and view" opens the right drawer (view settings, list, details, path).
// usage: node dm-scenes.cjs [filter]   e.g. node dm-scenes.cjs zoom
const fs = require("fs");
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const FILE = "file:///Users/ramaswamy.u/repo/project-tracker/genesis/dev-mockups/e-data-model.html";
const T = (n) => `jdbc/Appian|${n}`;
const zoomOn = (id, z) => async (p) => { await p.evaluate(([id, z]) => { const a = window.__dmApi; const pos = a.layout.pos[id]; a.rf.setCenter(pos.x + 124, pos.y + 160, { zoom: z, duration: 0 }); a.setZ(z); }, [id, z]); };
const click = (sel) => async (p) => { await p.click(sel); };
const drawer = async (p) => { if (!(await p.$("[data-cx=drawer-list]"))) { await p.click("#dm-tables-btn"); await p.waitForTimeout(250); } };
const pick = (id) => async (p) => { await drawer(p); await p.click(`[data-list-item][data-id="${id}"]`); await p.waitForTimeout(700); await p.mouse.move(2, 2); };
const tab = (label) => async (p) => { await drawer(p); await p.click(`[role=tab]:has-text('${label}')`); await p.waitForTimeout(1500); await p.click("#dm-tables-btn"); await p.waitForTimeout(300); };
const SCENES = [
  ["overview-gss-1440", {}, []],
  ["zoom-names-045", {}, [zoomOn(T("AS_GSS_EVALUATION"), 0.45)]],
  ["zoom-keys-070", {}, [zoomOn(T("AS_GSS_EVALUATION"), 0.7)]],
  ["zoom-all-100", {}, [zoomOn(T("AS_GSS_RATING"), 1.0)]],
  ["hover-rating", {}, [zoomOn(T("AS_GSS_RATING"), 0.8), async (p) => { await p.hover(`.react-flow__node[data-id="${T("AS_GSS_RATING")}"]`); await p.waitForTimeout(300); }]],
  ["drawer-list", {}, [drawer]],
  ["detail-rating-1920", { width: 1920 }, [pick(T("AS_GSS_RATING"))]],
  ["detail-rating-1440", {}, [pick(T("AS_GSS_RATING"))]],
  ["focus-1hop", { width: 1920 }, [pick(T("AS_GSS_EVALUATION")), click("text=Focus · 1 hop"), async (p) => p.waitForTimeout(1500)]],
  ["picked-view", { width: 1920 }, [drawer, async (p) => { for (const n of ["AS_GSS_VENDOR", "AS_GSS_VENDOR_CONTACT", "AS_GSS_VENDOR_ADDRESS", "AS_GAM_R_COUNTRY", "AS_GAM_R_STATE", "AS_GSS_RESPONSE"]) await p.click(`[data-list-item][data-id="${T(n)}"] [role=checkbox]`); }, click("text=Show only these"), async (p) => { await p.waitForTimeout(1500); await p.click("#dm-tables-btn"); await p.waitForTimeout(300); }]],
  ["findpath-dialog", {}, [pick(T("AS_GSS_RATING_COMMENT")), click("text=Find path from here"), async (p) => { await p.keyboard.type("AS_GAM_R_CITY"); await p.waitForTimeout(200); }]],
  ["findpath-result", { width: 1920 }, [pick(T("AS_GSS_RATING_COMMENT")), click("text=Find path from here"), async (p) => { await p.keyboard.type("AS_GAM_R_CITY"); await p.keyboard.press("Enter"); await p.keyboard.press("Enter"); await p.mouse.move(2, 2); await p.waitForTimeout(900); }]],
  ["search-country", {}, [drawer, async (p) => { await p.fill("[data-cx=search]", "country"); await p.waitForTimeout(200); }]],
  ["group-prefix", {}, [tab("Name prefix")]],
  ["group-business-stale", {}, [tab("Business entity")]],
  ["display-keys", {}, [tab("Keys only")]],
  ["display-names", {}, [tab("Names only")]],
  ["cross-always", {}, [tab("Always"), zoomOn(T("AS_GSS_RESPONSE"), 0.4)]],
  ["export-popover", {}, [click("text=Export PDF")]],
  ["info-tip", {}, [async (p) => { await p.hover("[data-cx=info]"); await p.waitForTimeout(250); }]],
  ["panel-shown", {}, [click("[aria-label^='Show the application']")]],
  ["state-not-built", { state: "not_built" }, []],
  ["state-partial", { state: "partial" }, []],
  ["state-building", { state: "building" }, []],
  ["state-failed", { state: "failed" }, []],
  ["state-kb-changed", { state: "kb_changed" }, []],
  ["state-one", { state: "one" }, []],
  ["state-none", { state: "none" }, []],
  ["narrow-1024", { width: 1024 }, []],
  ["narrow-1024-detail", { width: 1024 }, [pick(T("AS_GSS_VENDOR"))]],
  ["w1280", { width: 1280 }, []],
  ["w1920", { width: 1920 }, []],
  ["large-dark-1920", { width: 1920, size: "large", theme: "dark", palette: "ocean" }, []],
  ["large-dark-zoom-names", { width: 1920, size: "large", theme: "dark", palette: "ocean" }, [zoomOn(T("AS_GSS_INV_INVOICE"), 0.4)]],
  ["dark-detail-ember", { width: 1920, theme: "dark", palette: "ember" }, [pick(T("AS_GSS_VENDOR"))]],
  ["copilot-note", {}, [click("nav[aria-label=Sections] >> text=Copilot")]],
  ["controls", {}, [click("text=Mockup")]],
];
(async () => {
  const only = process.argv[2];
  fs.mkdirSync("/tmp/61-03/scenes", { recursive: true });
  const b = await chromium.launch();
  for (const [name, o, steps] of SCENES) {
    if (only && !name.includes(only)) continue;
    const ctx = await b.newContext({ viewport: { width: o.width || 1440, height: o.height || 900 }, reducedMotion: "reduce" });
    await ctx.addInitScript((o) => {
      localStorage.setItem("gx-mock-v1", JSON.stringify({ theme: o.theme || "light", palette: o.palette || "indigo", brand: "indigo", font: "poppins", data: "busy" }));
      localStorage.setItem("gx-mock-e-dm-v1", JSON.stringify({ state: o.state || "ready", size: o.size || "gss", biz: o.biz || "stale", motion: "reduced" }));
    }, o);
    const p = await ctx.newPage();
    const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 200)));
    await p.goto(FILE, { waitUntil: "networkidle" });
    await p.waitForSelector(".react-flow__node-dmTable, [data-cx^=empty], [data-cx=banner-failed]", { timeout: 60000 }).catch(() => errs.push("no content"));
    await p.waitForTimeout(1200);
    try { for (const s of steps) { await s(p); await p.waitForTimeout(250); } } catch (e) { errs.push("step: " + e.message.split("\n")[0]); }
    await p.waitForTimeout(400);
    await p.screenshot({ path: `/tmp/61-03/scenes/${name}.png` });
    console.log(name.padEnd(26), errs.length ? "ERR " + errs.join(" | ") : "ok");
    await ctx.close();
  }
  await b.close();
})();
