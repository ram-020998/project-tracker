// 61-03: compare the mockup kit with the shipped tokens at a genesis tag (default v0.87.0).
// Reads `git show <tag>:web/src/styles/{tokens.css,themes.ts,index.css}` and web/tailwind.config.ts, then lists every
// custom property whose value differs, is missing from the kit, or exists only in the kit; the THEMES list against
// kit.js PALETTES; and the tailwind theme keys missing from shared/tw-config.js. Writes /tmp/61-03/kit-compare.txt.
// usage: node kit-compare.cjs [tag]
const fs = require("fs");
const { execFileSync } = require("child_process");
const GEN = "/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/genesis";
const KIT = "/Users/ramaswamy.u/repo/project-tracker/genesis/dev-mockups/shared";
const tag = process.argv[2] || "v0.87.0";
const show = (p) => execFileSync("git", ["-C", GEN, "show", `${tag}:${p}`], { encoding: "utf8" });

/** selector block → { --name: value } (comments stripped, whitespace collapsed). */
function props(css) {
  const out = {};
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const re = /([^{}]+)\{([^{}]*)\}/g; let m;
  while ((m = re.exec(clean))) {
    const sel = m[1].trim().replace(/\s+/g, " ");
    for (const d of m[2].split(/;(?![^(]*\))/)) {
      const i = d.indexOf(":"); if (i < 0) continue;
      const k = d.slice(0, i).trim(); if (!k.startsWith("--")) continue;
      out[`${sel} ${k}`] = d.slice(i + 1).trim().replace(/\s+/g, " ");
    }
  }
  return out;
}
const lines = [];
const app = props(show("web/src/styles/tokens.css"));
const kit = props(fs.readFileSync(`${KIT}/tokens.css`, "utf8"));
let same = 0;
for (const [k, v] of Object.entries(app)) {
  if (!(k in kit)) lines.push(`MISSING in kit  ${k}: ${v}`);
  else if (kit[k] !== v) lines.push(`DIFFERS         ${k}: app ${v} | kit ${kit[k]}`);
  else same++;
}
for (const k of Object.keys(kit)) if (!(k in app)) lines.push(`kit only        ${k}: ${kit[k]}`);
lines.push(`tokens.css: ${same} properties identical, ${Object.keys(app).length} in the app`);

// themes.ts THEMES vs kit.js PALETTES (id, brand, rail, darkPrimaryMix)
const themes = show("web/src/styles/themes.ts");
const kitjs = fs.readFileSync(`${KIT}/kit.js`, "utf8");
const grab = (src) => [...src.matchAll(/id:\s*"(\w+)"[^}]*?brand:\s*"(#[0-9a-f]+)"[^}]*?rail:\s*"(#[0-9a-f]+)"([^}]*)/gi)]
  .map((m) => `${m[1]} ${m[2]} ${m[3]} mix=${(m[4].match(/darkPrimaryMix:\s*(\d+)/) || [])[1] || "-"}`);
const a = grab(themes), b = grab(kitjs);
lines.push(`themes.ts: ${a.join(" · ")}`);
lines.push(a.join("|") === b.join("|") ? "PALETTES = THEMES (identical)" : `PALETTES DIFFER: kit ${b.join(" · ")}`);

// index.css custom properties used by tailwind.config.ts (springs, 60-10)
const idx = props(show("web/src/styles/index.css"));
const tw = show("web/tailwind.config.ts");
const twKit = fs.readFileSync(`${KIT}/tw-config.js`, "utf8");
for (const v of [...new Set([...tw.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]))]) {
  if (!twKit.includes(`var(${v})`)) lines.push(`tw-config.js lacks var(${v})`);
  const def = Object.entries(idx).find(([k]) => k.endsWith(" " + v));
  if (def && !Object.keys(kit).some((k) => k.endsWith(" " + v))) lines.push(`tokens.css lacks ${v} (index.css ${def[0].split(" ")[0]})`);
}
fs.mkdirSync("/tmp/61-03", { recursive: true });
fs.writeFileSync("/tmp/61-03/kit-compare.txt", lines.join("\n") + "\n");
console.log(lines.join("\n"));
