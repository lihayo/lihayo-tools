import http from "node:http";
import { readdir, readFile } from "node:fs/promises";
import { resolve, extname, sep, join, relative } from "node:path";
import { firefox, webkit } from "playwright";

const ROOT = process.cwd();
const PORT = 4175;
const ORIGIN = \`http://127.0.0.1:\${PORT}\`;
const failures = [];
const files = [];

async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if ([".git", "node_modules", ".wrangler"].includes(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) await walk(full);
    else if (entry.isFile() && entry.name.toLowerCase().endsWith(".html")) files.push(full);
  }
}
function routeFor(file) {
  const rel = relative(ROOT, file).split(sep).join("/");
  if (rel === "index.html") return "/";
  if (rel.endsWith("/index.html")) return "/" + rel.slice(0, -"index.html".length);
  return "/" + rel;
}
async function startServer() {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || "/", ORIGIN);
      let path = decodeURIComponent(url.pathname).replace(/^\/+/, "");
      if (!path || path.endsWith("/")) path += "index.html";
      const file = resolve(ROOT, path);
      if (file !== ROOT && !file.startsWith(ROOT + sep)) return res.writeHead(403).end("Forbidden");
      const body = await readFile(file);
      const ext = extname(file).toLowerCase();
      const types = { ".html":"text/html; charset=utf-8", ".css":"text/css; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".svg":"image/svg+xml", ".png":"image/png", ".jpg":"image/jpeg", ".webp":"image/webp" };
      res.writeHead(200, { "content-type": types[ext] || "application/octet-stream" }).end(body);
    } catch { res.writeHead(404).end("Not found"); }
  });
  await new Promise((ok,bad)=>{server.once("error",bad);server.listen(PORT,"127.0.0.1",ok);});
  return server;
}
await walk(ROOT);
files.sort();
const server = await startServer();
for (const item of [{name:"Firefox",engine:firefox},{name:"WebKit",engine:webkit}]) {
  let browser;
  try { browser = await item.engine.launch({headless:true}); }
  catch (error) { failures.push(item.name + " could not launch: " + error.message); continue; }
  try {
    for (const file of files) {
      const route = routeFor(file);
      for (const viewport of [{name:"desktop",width:1440,height:900},{name:"mobile",width:390,height:844}]) {
        const page = await browser.newPage({viewport:{width:viewport.width,height:viewport.height}});
        const errors = [];
        page.on("pageerror", error => errors.push(error.message));
        try {
          const response = await page.goto(ORIGIN + route,{waitUntil:"domcontentloaded"});
          if (!response || response.status() !== 200) failures.push(\`\${item.name} \${route} [\${viewport.name}]: document did not return HTTP 200\`);
          await page.waitForTimeout(100);
          const metrics = await page.evaluate(()=>({title:document.title.trim(),h1:!!document.querySelector("h1"),width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth}));
          if (!metrics.title) failures.push(\`\${item.name} \${route} [\${viewport.name}]: missing title\`);
          if (!metrics.h1) failures.push(\`\${item.name} \${route} [\${viewport.name}]: missing H1\`);
          if (metrics.scrollWidth > metrics.width + 2) failures.push(\`\${item.name} \${route} [\${viewport.name}]: horizontal overflow \${metrics.scrollWidth} > \${metrics.width}\`);
          for (const error of errors) failures.push(\`\${item.name} \${route} [\${viewport.name}]: \${error}\`);
        } catch(error) { failures.push(\`\${item.name} \${route} [\${viewport.name}]: \${error.message}\`); }
        finally { await page.close(); }
      }
    }
  } finally { await browser.close(); }
}
await new Promise(ok=>server.close(ok));
console.log(\`Cross-browser audit: \${files.length} HTML pages x 2 viewports x 2 engines.\`);
if (failures.length) { console.error(\`Found \${failures.length} issue(s):\`); for (const f of failures) console.error("- "+f); process.exitCode=1; }
else console.log("Firefox and WebKit: all pages passed desktop/mobile rendering checks.");
