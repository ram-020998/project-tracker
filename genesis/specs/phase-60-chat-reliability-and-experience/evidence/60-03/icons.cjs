// Turn lucide-react 0.451.0 icon nodes into the kit's inner-SVG strings. usage: node icons.cjs key=lucide-name ...
const fs = require("fs");
const DIR = "/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/genesis/web/node_modules/lucide-react/dist/esm/icons/";
const out = [];
for (const arg of process.argv.slice(2)) {
  const [key, name] = arg.split("=");
  const src = fs.readFileSync(DIR + name + ".js", "utf8");
  const body = src.slice(src.indexOf("["), src.lastIndexOf("]);") + 1);
  // eslint-disable-next-line no-new-func
  const nodes = Function("return " + body)();
  const svg = nodes.map(([tag, attrs]) => "<" + tag + Object.entries(attrs).filter(([k]) => k !== "key").map(([k, v]) => ` ${k}="${v}"`).join("") + "/>").join("");
  out.push(`  ${JSON.stringify(key)}: '${svg}', // lucide ${name}`);
}
console.log(out.join("\n"));
