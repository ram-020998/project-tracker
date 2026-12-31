// 61-03: per-scene pixel diff of /tmp/61-03/before vs /tmp/61-03/after (60-03's pixdiff.cjs: 24-step threshold over
// the summed RGB difference), via a canvas in Chromium; writes magenta-marked diff PNGs to /tmp/61-03/diff/.
const fs = require("fs");
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
(async () => {
  const browser = await chromium.launch(); const page = await browser.newPage();
  fs.mkdirSync("/tmp/61-03/diff", { recursive: true });
  for (const f of fs.readdirSync("/tmp/61-03/before").filter((x) => x.endsWith(".png"))) {
    const a = "data:image/png;base64," + fs.readFileSync("/tmp/61-03/before/" + f).toString("base64");
    const b = "data:image/png;base64," + fs.readFileSync("/tmp/61-03/after/" + f).toString("base64");
    const r = await page.evaluate(async ([a, b]) => {
      const load = (s) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = s; });
      const [ia, ib] = await Promise.all([load(a), load(b)]);
      const c = document.createElement("canvas"); c.width = ia.width; c.height = ia.height; const g = c.getContext("2d");
      g.drawImage(ia, 0, 0); const da = g.getImageData(0, 0, c.width, c.height).data;
      g.drawImage(ib, 0, 0); const img = g.getImageData(0, 0, c.width, c.height); const db = img.data;
      let n = 0; let minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
      for (let i = 0; i < da.length; i += 4) {
        const d = Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
        if (d > 24) { n++; const p = i / 4, x = p % c.width, y = (p / c.width) | 0; minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); db[i] = 255; db[i + 1] = 0; db[i + 2] = 255; }
      }
      g.putImageData(img, 0, 0);
      return { n, pct: +(100 * n / (c.width * c.height)).toFixed(2), box: n ? [minX, minY, maxX, maxY] : null, png: c.toDataURL("image/png") };
    }, [a, b]);
    fs.writeFileSync("/tmp/61-03/diff/" + f, Buffer.from(r.png.split(",")[1], "base64"));
    console.log(f.padEnd(30), "changed px", String(r.n).padStart(7), `(${r.pct}%)`, r.box ? "box " + r.box.join(",") : "");
  }
  await browser.close();
})();
