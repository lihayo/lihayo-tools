import http from "node:http";
import { readdir, readFile } from "node:fs/promises";
import { resolve, extname, sep, join, relative } from "node:path";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const ROOT = process.cwd();
const PORT = 4176;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const files = [];
const failures = [];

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
      const types = { ".html":"text/html; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".css":"text/css; charset=utf-8", ".svg":"image/svg+xml", ".png":"image/png", ".jpg":"image/jpeg", ".webp":"image/webp" };
      res.writeHead(200, { "content-type": types[ext] || "application/octet-stream" }).end(body);
    } catch { res.writeHead(404).end("Not found"); }
  });
  await new Promise((ok, bad) => { server.once("error", bad); server.listen(PORT, "127.0.0.1", ok); });
  return server;
}
await walk(ROOT);
files.sort();
const server = await startServer();
let browser;
try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  for (const file of files) {
    const route = routeFor(file);
    const context = await browser.newContext();
    const page = await context.newPage();
    try {
      await page.goto(ORIGIN + route, { waitUntil: "domcontentloaded" });
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      for (const violation of result.violations.filter(v => v.impact === "critical" || v.impact === "serious")) {
        failures.push(`${route}: ${violation.impact} ${violation.id} - ${violation.help} (${violation.nodes.length} node(s))`);
        for (const node of violation.nodes) {
          console.error("A11Y_NODE " + JSON.stringify({
            route, rule: violation.id, impact: violation.impact,
            target: node.target, html: node.html, summary: node.failureSummary,
            related: node.any?.map(item => ({ message: item.message, data: item.data }))
          }));
        }
      }
            await page.keyboard.press("Tab");
      const focus = await page.evaluate(() => ({
        tag: document.activeElement?.tagName,
        visible: !!document.activeElement && document.activeElement.getClientRects().length > 0
      }));
      if (!focus.tag || focus.tag === "BODY" || !focus.visible) failures.push(`${route}: first Tab did not focus a visible element`);
    } catch (error) {
      failures.push(`${route}: ${error.message}`);
    } finally {
      await context.close();
    }
  }
} finally {
  if (browser) await browser.close();
  await new Promise(ok => server.close(ok));
}
console.log(`Accessibility audit scanned ${files.length} pages for WCAG 2.1 A/AA issues and initial keyboard focus.`);
if (failures.length) {
  console.error(`Found ${failures.length} serious/critical issue(s):`);
  for (const failure of failures) console.error("- " + failure);
  process.exitCode = 1;
} else console.log("No serious/critical axe violations or missing initial keyboard focus detected.");
