import { readdir, appendFile, readFile, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const ROOT = process.cwd();
const PRIMARY_ORIGIN = "https://lihayo.com";
const APP_ORIGIN = "https://app.lihayo.com";
const MOJIBAKE_MARKERS = ["馃", "鈥", "锟", "Ã", "Â", "ï»¿", "�", "â€™", "â€œ", "â€", "â€“", "â€”", "ðŸ", "脳", "鈭", "鈫", "銆", "锛"];
const files = [];
const redirectRules = new Map(
  (await readFile(join(ROOT, "_redirects"), "utf8"))
    .split(/\r?\n/)
    .map(line => line.trim().split(/\s+/))
    .filter(parts => parts.length >= 3 && !parts[0].startsWith("#"))
    .map(parts => [parts[0], parts[1]])
);
const report = [];
const routeDifferences = new Map();
let requestErrors = 0;
let mojibakeFindings = 0;
let fieldDifferences = 0;

async function discoverPreviewUrl() {
  if (process.env.PREVIEW_URL) return { url: process.env.PREVIEW_URL.replace(/\/$/, ""), postedCommit: "provided by PREVIEW_URL" };

  const eventPath = process.env.GITHUB_EVENT_PATH;
  const token = process.env.GITHUB_TOKEN;
  if (!eventPath || !token) throw new Error("PREVIEW_URL is not set and GitHub PR context is unavailable.");

  const event = JSON.parse(await readFile(eventPath, "utf8"));
  const prNumber = event.pull_request?.number;
  if (!prNumber) throw new Error("Cannot identify the pull request number.");
  // For pull_request workflows, GITHUB_SHA is the synthetic merge commit (refs/pull/<n>/merge),
  // while Cloudflare deploys the PR head commit. Match the head SHA first.
  const expectedCommit = event.pull_request.head?.sha || process.env.GITHUB_SHA || "";

  // Cloudflare may publish its successful preview URL shortly after GitHub Actions starts.
  // Poll the PR comments briefly to avoid a race where CI runs before the bot updates its comment.
  // Keep the newest deployed URL as a fallback: the PR-scoped preview is still verified
  // below by comparing every returned HTML body with the checked-out source. A stale
  // preview therefore fails closed instead of being silently accepted.
  let fallbackPreview = null;
  for (let attempt = 0; attempt < 7; attempt++) {
    const response = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/issues/${prNumber}/comments?per_page=100`, {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28"
      },
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) throw new Error(`Could not read PR preview comments: HTTP ${response.status}`);
    const comments = await response.json();

    for (const comment of comments.slice().reverse()) {
      const body = comment.body || "";
      const encoded = body.match(/\[cloudflare-bot-data\]:\s*#([A-Za-z0-9+/=]+)/i)?.[1];
      if (encoded) {
        try {
          const data = JSON.parse(Buffer.from(encoded, "base64").toString("utf8"));
          for (const row of data.rows || []) {
            const commit = row.commit_hash || "";
            const urls = row.deployment_urls || [];
            if (!urls.length) continue;
            const candidate = { url: urls[0].replace(/\/$/, ""), postedCommit: commit || "commit not exposed in Cloudflare metadata" };
            if (!fallbackPreview) fallbackPreview = candidate;
            if (!expectedCommit || commit.startsWith(expectedCommit) || expectedCommit.startsWith(commit)) {
              return candidate;
            }
          }
        } catch {
          // Ignore unrelated or malformed bot metadata and inspect the rendered comment below.
        }
      }

      const url = body.match(/https:\/\/[^\s"<>]+\.workers\.dev/i)?.[0];
      const commit = body.match(/(?:commit\s+|>)([0-9a-f]{7,40})(?:<|\s|$)/i)?.[1] || "";
      if (url) {
        const candidate = { url: url.replace(/\/$/, ""), postedCommit: commit || "commit not exposed in rendered comment" };
        if (!fallbackPreview) fallbackPreview = candidate;
        if (!expectedCommit || commit.startsWith(expectedCommit) || expectedCommit.startsWith(commit)) {
          return candidate;
        }
      }
    }

    if (attempt < 6) await new Promise(resolve => setTimeout(resolve, 10000));
  }
  if (fallbackPreview) {
    return {
      ...fallbackPreview,
      postedCommit: fallbackPreview.postedCommit + " (PR-scoped fallback; full source comparison required)"
    };
  }
  return { url: null, postedCommit: "No Cloudflare Preview URL was found in this pull request's comments; preview comparison skipped." };
}

async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if ([".git", "node_modules", ".wrangler"].includes(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await walk(path);
    else if (entry.isFile() && entry.name.toLowerCase().endsWith(".html")) files.push(path);
  }
}

function routeFor(file) {
  const relativePath = relative(ROOT, file).split(sep).join("/");
  if (relativePath === "index.html") return "/";
  if (relativePath.endsWith("/index.html")) return "/" + relativePath.slice(0, -"index.html".length);
  return "/" + relativePath;
}

function extract(html) {
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim() || "";
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim() || "";
  const canonical = html.match(/<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["']/i)?.[1] || "";
  return { title, h1, canonical };
}

async function inspect(base, route) {
  try {
    const response = await fetch(base + route, { redirect: "follow", signal: AbortSignal.timeout(15000) });
    const body = await response.text();
    const mojibake = [];
    for (const marker of MOJIBAKE_MARKERS) {
      const at = body.indexOf(marker);
      if (at >= 0) {
        mojibake.push({
          marker,
          snippet: body.slice(Math.max(0, at - 100), Math.min(body.length, at + 180)).replace(/\s+/g, " ").slice(0, 280)
        });
      }
    }
    return {
      body,
      status: response.status,
      finalUrl: response.url,
      contentType: response.headers.get("content-type") || "",
      mojibake,
      ...extract(body)
    };
  } catch (error) {
    return { error: error.message };
  }
}

const preview = await discoverPreviewUrl();
const previewUrl = preview.url;
await walk(ROOT);
files.sort();

for (const file of files) {
  const route = routeFor(file);
  const [prod, app, previewResult] = await Promise.all([
    inspect(PRIMARY_ORIGIN, route),
    inspect(APP_ORIGIN, route),
    previewUrl ? inspect(previewUrl, route) : Promise.resolve(null)
  ]);
  const sourceBody = await readFile(file, "utf8");

  const results = [["lihayo.com", prod], ["app.lihayo.com", app], ...(previewResult ? [["Preview", previewResult]] : [])];
  for (const [label, result] of results) {
    if (result.error) {
      requestErrors++;
      const message = `${route} [${label}]: request error ${result.error}`;
      report.push(message);
      if (!routeDifferences.has(route)) routeDifferences.set(route, []);
      routeDifferences.get(route).push(message);
    }
    for (const item of result.mojibake || []) {
      mojibakeFindings++;
      const message = `${route} [${label}]: MOJIBAKE ${JSON.stringify(item)}`;
      report.push(message);
      if (!routeDifferences.has(route)) routeDifferences.set(route, []);
      routeDifferences.get(route).push(message);
    }
  }

  if (results.some(([, result]) => result.error)) continue;

  const source = extract(sourceBody);
  if (previewResult) {
    const previewMismatch = [];
    const redirectTarget = redirectRules.get(route);
    if (previewResult.status !== 200) previewMismatch.push(`Preview HTTP status ${previewResult.status}`);

    if (redirectTarget) {
      // Retired routes intentionally serve the destination page after a redirect.
      // Verify the final URL rather than comparing the destination body with the
      // legacy source file that is no longer intended to be served.
      const expectedPath = new URL(redirectTarget, previewUrl).pathname;
      const actualPath = new URL(previewResult.finalUrl).pathname;
      if (actualPath !== expectedPath) {
        previewMismatch.push(`Preview redirect ended at ${actualPath}; expected ${expectedPath}`);
      }
    } else {
      const previewFields = extract(previewResult.body);
      if (previewFields.title !== source.title) previewMismatch.push("Preview title does not match current source");
      if (previewFields.h1 !== source.h1) previewMismatch.push("Preview H1 does not match current source");
      if (previewFields.canonical !== source.canonical) previewMismatch.push("Preview canonical does not match current source");
      const normalizedSource = sourceBody.replace(/\\r\\n/g, "\\n").trim();
      const normalizedPreview = previewResult.body.replace(/\\r\\n/g, "\\n").trim();
      if (normalizedPreview !== normalizedSource) previewMismatch.push("Preview HTML body differs from current source");
    }

    for (const difference of previewMismatch) {
      const message = `${route} [Preview verification]: ${difference}`;
      report.push(message);
      if (!routeDifferences.has(route)) routeDifferences.set(route, []);
      routeDifferences.get(route).push(message);
    }
  }

  // lihayo.com is the canonical public website and must match the checked-out source.
  // app.lihayo.com is a separate tools subdomain; its SEO metadata is not required to
  // mirror the public site. Check only that its routes respond with HTML and contain
  // no mojibake, avoiding false positives from intentional title/H1/canonical differences.
  for (const [label, live] of [["lihayo.com", prod], ["app.lihayo.com", app]]) {
    const differences = [];
    if (live.status !== 200) differences.push(`HTTP status ${live.status}`);
    if (live.contentType.split(";")[0] !== "text/html") differences.push("unexpected Content-Type");
    if (label === "lihayo.com") {
      if (live.title !== source.title) differences.push("title differs from PR source");
      if (live.h1 !== source.h1) differences.push("H1 differs from PR source");
      if (live.canonical !== source.canonical) differences.push("canonical differs from PR source");
    }
    for (const difference of differences) {
      fieldDifferences++;
      const message = `${route} [${label}${label === "lihayo.com" ? " vs PR source" : " availability"}]: ${difference}`;
      report.push(message);
      if (!routeDifferences.has(route)) routeDifferences.set(route, []);
      routeDifferences.get(route).push(message);
    }
  }
}

const lines = [
  "# Production vs Preview route comparison",
  "",
  `- Preview URL: ${previewUrl || "not available; preview comparison skipped"}`,
  `- Commit recorded in latest Cloudflare comment: ${preview.postedCommit}`,
  previewUrl ? "- Preview validation: full HTML response body compared with the checked-out PR source (line-ending normalized)" : "- Preview validation: skipped because no current-commit Cloudflare Preview URL was found",
  `- Routes checked: ${files.length} on lihayo.com and app.lihayo.com${previewUrl ? ", plus the current-commit Preview" : ""}`,
  "- SEO metadata (title, H1, canonical) compared against source only on canonical lihayo.com; app.lihayo.com is checked for route availability and HTML response only",
  `- Unique routes with one or more findings: ${routeDifferences.size}`,
  `- Primary production metadata / app availability findings: ${fieldDifferences}`,
  `- Preview source mismatches: ${[...routeDifferences.values()].flat().filter(item => item.includes("[Preview verification]")).length}`,
  `- Mojibake findings: ${mojibakeFindings}`,
  `- Request errors: ${requestErrors}`,
  "",
  "Findings are itemized below. A difference is not automatically a defect: review title, H1, and canonical changes against the intended page content.",
  ...(report.length ? report.map(item => "- " + item) : ["- No differences detected."])
];
const output = lines.join("\n") + "\n";
await writeFile("production-preview-diff.md", output);
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, output);
console.log(output);
if (requestErrors > 0 || [...routeDifferences.values()].flat().some(item => item.includes("[Preview verification]"))) process.exitCode = 1;
