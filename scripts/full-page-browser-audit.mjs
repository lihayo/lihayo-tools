import http from "node:http";
import { readdir, readFile } from "node:fs/promises";
import { resolve, extname, sep, join, relative } from "node:path";
import { chromium } from "playwright";

const ROOT = process.cwd();
const PORT = 4174;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const failures = [];
const warnings = [];
const htmlFiles = [];

async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if ([".git", "node_modules", ".wrangler"].includes(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) await walk(full);
    else if (entry.isFile() && entry.name.toLowerCase().endsWith(".html")) htmlFiles.push(full);
  }
}

function toRoute(file) {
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
      if (file !== ROOT && !file.startsWith(ROOT + sep)) {
        res.writeHead(403).end("Forbidden");
        return;
      }
      const body = await readFile(file);
      const ext = extname(file).toLowerCase();
      const types = {
        ".html": "text/html; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".js": "text/javascript; charset=utf-8",
        ".json": "application/json",
        ".svg": "image/svg+xml",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".webp": "image/webp",
        ".ico": "image/x-icon",
        ".xml": "application/xml",
        ".txt": "text/plain; charset=utf-8"
      };
      res.writeHead(200, { "content-type": types[ext] || "application/octet-stream" });
      res.end(body);
    } catch {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Not found");
    }
  });
  await new Promise((ok, bad) => {
    server.once("error", bad);
    server.listen(PORT, "127.0.0.1", ok);
  });
  return server;
}

await walk(ROOT);
htmlFiles.sort();
const server = await startServer();
let browser;
try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  for (const file of htmlFiles) {
    const route = toRoute(file);
    for (const viewport of [
      { name: "desktop", width: 1440, height: 900 },
      { name: "mobile", width: 390, height: 844 }
    ]) {
      const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height } });
      const pageErrors = [];
      const failedDocuments = [];
      page.on("pageerror", e => pageErrors.push(e.message));
      page.on("response", response => {
        if (response.request().resourceType() === "document" && response.status() >= 400) {
          failedDocuments.push(`${response.status()} ${response.url()}`);
        }
      });
      try {
        const response = await page.goto(ORIGIN + route, { waitUntil: "domcontentloaded" });
        if (!response || response.status() !== 200) failures.push(`${route} [${viewport.name}]: document did not return HTTP 200`);
        await page.waitForTimeout(150);
        const metrics = await page.evaluate(() => ({
          title: document.title.trim(),
          h1: Boolean(document.querySelector("h1")),
          width: document.documentElement.clientWidth,
          scrollWidth: document.documentElement.scrollWidth
        }));
        if (!metrics.title) failures.push(`${route} [${viewport.name}]: missing document title`);
        if (!metrics.h1) failures.push(`${route} [${viewport.name}]: missing H1`);
        if (metrics.scrollWidth > metrics.width + 2) {
          failures.push(`${route} [${viewport.name}]: horizontal overflow (${metrics.scrollWidth}px > ${metrics.width}px)`);
        }
        for (const error of pageErrors) failures.push(`${route} [${viewport.name}]: uncaught JavaScript error: ${error}`);
        for (const error of failedDocuments) failures.push(`${route} [${viewport.name}]: ${error}`);
      } catch (error) {
        failures.push(`${route} [${viewport.name}]: ${error.message}`);
      } finally {
        await page.close();
      }
    }
  }
} finally {
  if (browser) await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}

console.log(`Rendered ${htmlFiles.length} HTML pages at desktop and mobile widths (${htmlFiles.length * 2} page renders).`);
if (warnings.length) for (const warning of warnings) console.warn("WARN " + warning);
if (failures.length) {
  console.error(`Found ${failures.length} browser QA issue(s):`);
  for (const failure of failures) console.error("- " + failure);
  process.exitCode = 1;
} else {
  console.log("All pages rendered without uncaught JavaScript errors, missing titles/H1s, HTTP document errors, or horizontal overflow.");
}
