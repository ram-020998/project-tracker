// 61-03: motion on vs reduced. With Motion = Reduced (the Mockup control; the OS setting does the same), picking a table
// jumps the canvas (no fly), the drawer and its details appear with no animation, and the fade on hover has no
// transition. With Motion = On each of those moves. 1280 px (sheet + drawer). Counts document.getAnimations() and samples
// the viewport 120 ms after the pick.
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const FILE = "file:///Users/ramaswamy.u/repo/project-tracker/genesis/dev-mockups/e-data-model.html";
(async () => {
  const b = await chromium.launch(); let fails = 0; const out = [];
  const line = (ok, s) => { out.push(`${ok ? "PASS" : "FAIL"} ${s}`); if (!ok) fails++; };
  for (const [motion, os] of [["on", "no-preference"], ["reduced", "no-preference"], ["on", "reduce"]]) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: os });
    await ctx.addInitScript((m) => {
      localStorage.setItem("gx-mock-v1", JSON.stringify({ theme: "light", palette: "indigo", brand: "indigo", font: "poppins", data: "busy" }));
      localStorage.setItem("gx-mock-e-dm-v1", JSON.stringify({ state: "ready", size: "gss", biz: "stale", motion: m }));
    }, motion);
    const p = await ctx.newPage();
    await p.goto(FILE, { waitUntil: "networkidle" }); await p.waitForSelector(".react-flow__node-dmTable"); await p.waitForTimeout(900);
    const tag = `Motion ${motion}, OS ${os}`; const still = motion === "reduced" || os === "reduce";
    await p.click("#dm-tables-btn");
    const drawerAnims = await p.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length);
    await p.waitForTimeout(600);
    const z0 = await p.evaluate(() => window.__dmApi.rf.getZoom());
    await p.click('[data-list-item][data-id="jdbc/Appian|AS_GSS_VENDOR"]');
    await p.waitForTimeout(120);
    const mid = await p.evaluate(() => ({ z: window.__dmApi.rf.getZoom(), anims: document.getAnimations().filter((a) => a.playState === "running").length }));
    await p.waitForTimeout(900);
    const end = await p.evaluate(() => window.__dmApi.rf.getZoom());
    const tr = await p.evaluate(() => getComputedStyle(document.querySelector(".react-flow__node-dmTable")).transitionDuration);
    if (still) {
      line(drawerAnims === 0, `${tag}: Tables and view opens with no animation (${drawerAnims} running)`);
      line(Math.abs(mid.z - end) < 0.001, `${tag}: the pick jumps (zoom at 120 ms ${mid.z.toFixed(2)} = final ${end.toFixed(2)}, from ${z0.toFixed(2)})`);
      line(mid.anims === 0, `${tag}: the details appear with no animation (${mid.anims} running)`);
      line(/^0s/.test(tr), `${tag}: no fade transition on boxes (${tr})`);
    } else {
      line(drawerAnims > 0, `${tag}: Tables and view slides in (${drawerAnims} running)`);
      line(Math.abs(mid.z - end) > 0.01, `${tag}: the pick flies (zoom at 120 ms ${mid.z.toFixed(2)}, final ${end.toFixed(2)}, from ${z0.toFixed(2)})`);
      line(mid.anims > 0 || Math.abs(mid.z - end) > 0.01, `${tag}: the canvas is still flying 120 ms after the pick (${mid.anims} animations running; the drawer swaps its content in place)`);
      line(!/^0s/.test(tr), `${tag}: boxes fade on hover (${tr})`);
    }
    await ctx.close();
  }
  await b.close();
  console.log(out.join("\n") + `\n${fails ? fails + " FAIL" : "ALL PASS"}`);
})();
