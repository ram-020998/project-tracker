// 56-09 §3 shared Playwright helpers: the candidate on :8795 (a copy of the home), never the fleet.
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/gss-playwright-tests/node_modules/playwright");
const BASE = "http://127.0.0.1:8795";
const OUT = "/tmp/gr-56-09/evidence";

async function open({ width = 1440, height = 900, theme = "light", collapsed = null } = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width, height } });
  await context.addInitScript(([t, c]) => {
    if (!sessionStorage.getItem("__pw_init")) {
      localStorage.setItem("genesis.theme", t);
      if (c !== null) localStorage.setItem("genesis.nav-collapsed", c);
      sessionStorage.setItem("__pw_init", "1");
    }
  }, [theme, collapsed]);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  return { browser, context, page, errors };
}

// L-129: hide memory text before any screenshot of a memory view (layout stays, text is unreadable).
async function redactMemory(page) {
  await page.addStyleTag({ content: `
    main *:not(svg):not(path):not(circle):not(line) { color: transparent !important; text-shadow: 0 0 9px rgba(120,120,140,.95) !important; }
    main svg text { fill: transparent !important; }
    main input, main textarea { color: transparent !important; }
    main input::placeholder, main textarea::placeholder { color: transparent !important; }` });
}

async function geometry(page) {
  return page.evaluate(() => {
    const W = window.innerWidth;
    const se = document.scrollingElement;
    const sideScroll = se.scrollWidth > W + 1;
    const spill = [];
    const scrollerOf = (el) => {
      for (let p = el.parentElement; p; p = p.parentElement) {
        const ox = getComputedStyle(p).overflowX;
        if (ox === "auto" || ox === "scroll" || ox === "hidden" || ox === "clip") return p;
      }
      return null;
    };
    for (const el of document.querySelectorAll("body *")) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.position === "fixed") continue;
      if (r.right > W + 1 && !scrollerOf(el)) {
        spill.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} right=${Math.round(r.right)}`);
        if (spill.length >= 5) break;
      }
    }
    return { width: W, scrollWidth: se.scrollWidth, sideScroll, spill };
  });
}

module.exports = { open, redactMemory, geometry, BASE, OUT };
