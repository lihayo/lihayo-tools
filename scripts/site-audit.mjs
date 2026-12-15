import { readdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, relative, sep } from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const FAILURES = [];
const htmlFiles = [];

const STATIC_PATHS = new Set([
  "/",
  "/about",
  "/privacy",
  "/terms",
  "/methodology"
]);

// Cloudflare Workers Static Assets with the default "auto-trailing-slash"
// serves a top-level file such as about.html at the clean URL /about.
const CLEAN_HTML_FILES = new Map([
  ["/about", "about.html"],
  ["/privacy", "privacy.html"],
  ["/terms", "terms.html"],
  ["/methodology", "methodology.html"]
]);

const KNOWN_MOJIBAKE = [
  "鈥", "脳", "鈭", "鈫", "馃", "銆", "锛",
  "淇", "璋", "鏂囨", "鐨", "鍚", "鍙", "閲", "璁", "鍏"
];

function fail(file, message) {
  FAILURES.push(`${file}: ${message}`);
}

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(fullPath);
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".html")) {
      htmlFiles.push(fullPath);
    }
  }
}

function attr(tag, name) {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return match ? (match[1] ?? match[2] ?? match[3] ?? "") : "";
}

function metaContent(html, name) {
  const tag = html.match(new RegExp(`<meta\\b(?=[^>]*\\bname=["']${name}["'])[^>]*>`, "i"));
  return tag ? attr(tag[0], "content") : "";
}

function canonicalHref(html) {
  const tag = html.match(/<link\b(?=[^>]*\brel=["']canonical["'])[^>]*>/i);
  return tag ? attr(tag[0], "href") : "";
}

function collectJsonLd(html, file) {
  const values = [];
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
  for (let i = 0; i < scripts.length; i++) {
    const [, attributes, raw] = scripts[i];
    const body = raw.trim();
    if (/application\/ld\+json/i.test(attributes)) {
      try {
        values.push(JSON.parse(body));
      } catch (error) {
        fail(file, `JSON-LD block ${i + 1} is invalid JSON: ${error.message}`);
      }
    }
  }
  return values;
}

function checkLocalLinks(file, html) {
  const rel = relative(ROOT, file).split(sep).join("/");
  // Inspect real HTML element tags only. Scanning the entire document for
  // href/src text also matches JavaScript properties such as a.href =
  // canvas.toDataURL(...) and a.href = img.src.
  const tags = [...html.matchAll(/<(?:a|area|link|script|img|source|iframe|audio|video|input|base)\b[^>]*>/gi)];
  for (const tagMatch of tags) {
    const tag = tagMatch[0];
    for (const name of ["href", "src"]) {
      const raw = attr(tag, name).trim();
      if (!raw || /^(?:#|mailto:|tel:|data:|javascript:|blob:)/i.test(raw)) continue;
      let pathname;
      try {
        const resolved = new URL(raw, "https://local.test/" + rel);
        // Validate both relative links and absolute links back to the canonical
        // site. Ignore third-party origins and protocol-relative external assets.
        if (resolved.origin !== "https://local.test" && resolved.origin !== "https://lihayo.com") continue;
        pathname = decodeURIComponent(resolved.pathname);
      } catch {
        fail(rel, `Invalid local link or asset URL: ${raw}`);
        continue;
      }
      const target = join(ROOT, pathname.replace(/^\/+/, ""));
      const cleanHtmlFile = CLEAN_HTML_FILES.get(pathname);
      const candidates = [
        ...(cleanHtmlFile ? [join(ROOT, cleanHtmlFile)] : []),
        ...(pathname.endsWith("/")
          ? [join(target, "index.html")]
          : [target, join(target, "index.html")])
      ];
      if (!candidates.some(candidate => (candidate === ROOT || candidate.startsWith(ROOT + sep)) && existsSync(candidate))) {
        fail(rel, `Local link or asset does not resolve: ${raw}`);
      }
    }
  }
}

function checkHtml(file, html) {
  const rel = relative(ROOT, file).split(sep).join("/");
  checkLocalLinks(file, html);
  if (!/<html\b/i.test(html) || !/<\/html\s*>/i.test(html)) {
    fail(rel, "HTML document is missing an opening or closing html tag");
  }
  if (!/<title>\s*[^<]{3,}\s*<\/title>/i.test(html)) {
    fail(rel, "Missing or empty title");
  }
  if (!metaContent(html, "description") || metaContent(html, "description").trim().length < 50) {
    fail(rel, "Meta description is missing or shorter than 50 characters");
  }

  const robots = metaContent(html, "robots").toLowerCase();
  const canonical = canonicalHref(html);
  if (!robots.includes("noindex") && !canonical) {
    fail(rel, "Indexable page is missing a canonical URL");
  }
  if (canonical) {
    try {
      const url = new URL(canonical);
      if (url.origin !== "https://lihayo.com") {
        fail(rel, `Canonical URL uses unexpected origin: ${url.origin}`);
      }
    } catch {
      fail(rel, "Canonical URL is not a valid absolute URL");
    }
  }

  if (!/<h1\b/i.test(html)) {
    fail(rel, "Page is missing an H1 heading");
  }

  for (const marker of KNOWN_MOJIBAKE) {
    if (html.includes(marker)) {
      fail(rel, `Known mojibake marker found: ${marker}`);
      break;
    }
  }

  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
  for (let i = 0; i < scripts.length; i++) {
    const [, attributes, raw] = scripts[i];
    const body = raw.trim();
    if (!body || /\bsrc\s*=/.test(attributes) || /application\/ld\+json/i.test(attributes)) continue;
    try {
      new vm.Script(body, { filename: `${rel}:inline-script-${i + 1}` });
    } catch (error) {
      fail(rel, `Inline JavaScript block ${i + 1} does not parse: ${error.message}`);
    }
  }

  return collectJsonLd(html, rel);
}

function collectItemListUrls(value, output = []) {
  if (!value || typeof value !== "object") return output;
  if (value["@type"] === "ItemList" && Array.isArray(value.itemListElement)) {
    for (const item of value.itemListElement) {
      if (item && typeof item.url === "string") output.push(new URL(item.url).pathname);
    }
  }
  if (Array.isArray(value)) {
    for (const item of value) collectItemListUrls(item, output);
  } else {
    for (const child of Object.values(value)) collectItemListUrls(child, output);
  }
  return output;
}

async function checkDiscoveryFiles(homepageJsonLd) {
  const sitemapPath = join(ROOT, "sitemap.xml");
  const llmsPath = join(ROOT, "llms.txt");
  const sitemap = await readFile(sitemapPath, "utf8");
  const llms = await readFile(llmsPath, "utf8");

  const itemListUrls = [...new Set(homepageJsonLd.flatMap(value => collectItemListUrls(value)))].sort();
  const sitemapUrls = [...new Set(
    [...sitemap.matchAll(/<loc>https:\/\/lihayo\.com([^<]*)<\/loc>/g)]
      .map(match => match[1])
      .filter(path => !STATIC_PATHS.has(path))
  )].sort();
  const llmsUrls = [...new Set(
    [...llms.matchAll(/\]\(https:\/\/lihayo\.com([^)]*)\)/g)]
      .map(match => match[1])
      .filter(path => path.startsWith("/") && path.endsWith("/") && !STATIC_PATHS.has(path))
  )].sort();

  if (itemListUrls.length !== 22) {
    fail("index.html", `Expected 22 homepage ItemList tools, found ${itemListUrls.length}`);
  }
  if (JSON.stringify(itemListUrls) !== JSON.stringify(sitemapUrls)) {
    fail("sitemap.xml", "Tool URLs do not exactly match the homepage ItemList");
  }
  if (JSON.stringify(itemListUrls) !== JSON.stringify(llmsUrls)) {
    fail("llms.txt", "Tool URLs do not exactly match the homepage ItemList");
  }
  if (llms.includes("app.lihayo.com")) {
    fail("llms.txt", "Contains the non-canonical app.lihayo.com host");
  }

  const locCount = [...sitemap.matchAll(/<loc>/g)].length;
  if (locCount !== new Set([...sitemap.matchAll(/<loc>https:\/\/lihayo\.com([^<]*)<\/loc>/g)].map(m => m[1])).size) {
    fail("sitemap.xml", "Contains duplicate URL entries");
  }
}

await walk(ROOT);
htmlFiles.sort();

let homepageJsonLd = [];
for (const file of htmlFiles) {
  const html = await readFile(file, "utf8");
  const jsonLd = checkHtml(file, html);
  if (relative(ROOT, file).split(sep).join("/") === "index.html") {
    homepageJsonLd = jsonLd;
  }
}

for (const requiredPath of ["404.html", "embed/index.html"]) {
  const file = join(ROOT, requiredPath);
  const html = await readFile(file, "utf8");
  if (!metaContent(html, "robots").toLowerCase().includes("noindex")) {
    fail(requiredPath, "Page should remain noindex");
  }
}

await checkDiscoveryFiles(homepageJsonLd);

console.log(`Checked ${htmlFiles.length} HTML files, inline JavaScript blocks, JSON-LD, SEO metadata, and discovery-file consistency.`);
if (FAILURES.length) {
  console.error(`\\nFound ${FAILURES.length} issue(s):`);
  for (const issue of FAILURES) console.error(`- ${issue}`);
  process.exitCode = 1;
} else {
  console.log("All site quality checks passed.");
}
