// 58-12: serve a built web/static (argv[2]) on argv[3] with the SPA fallback, proxying /api to argv[4] (GET/HEAD
// only: the probe reads). Used to run the live bell check on the BASE bundle (54b187fc) against the review copy.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
const [root, port, upstream] = [process.argv[2], Number(process.argv[3]), process.argv[4]];
const types = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".json": "application/json" };
http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname.startsWith("/api/")) {
    if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405); return res.end("read-only proxy"); }
    const up = http.request(upstream + req.url, { method: req.method, headers: { accept: req.headers.accept ?? "*/*" } }, (r) => {
      res.writeHead(r.statusCode, r.headers); r.pipe(res);
    });
    up.on("error", (e) => { res.writeHead(502); res.end(String(e)); });
    return up.end();
  }
  let file = path.join(root, decodeURIComponent(url.pathname));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, "index.html");
  res.writeHead(200, { "Content-Type": types[path.extname(file)] ?? "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
}).listen(port, "127.0.0.1", () => console.log(`serving ${root} on ${port} → ${upstream}`));
