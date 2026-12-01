import { readdir, appendFile, readFile, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const ROOT = process.cwd();
const PROD_ORIGINS = ["https://lihayo.com", "https://app.lihayo.com"];
const MOJIBAKE_MARKERS = ["馃", "鈥", "锟", "Ã", "Â", "ï»¿", "�", "â€™", "â€œ", "â€", "â€“", "â€”", "ðŸ", "脳", "鈭", "鈫", "銆", "锛"];
const files = [];
const report = [];
const routeDifferences = new Map();
let requestErrors = 0;
let mojibakeFindings = 0;
let fieldDifferences = 0;

async function discoverPreviewUrl() {
  if (process.env.PREVIEW_URL) return process.env.PREVIEW_URL.replace(/\/$/, "");

  const eventPath = process.env.GITHUB_EVENT_PATH;
  const token = process.env.GITHUB_TOKEN;
  if (!eventPath || !token) throw new Error("PREVIEW_URL is not set and GitHub PR context is unavailable.");

  const event = JSON.parse(await readFile(eventPath, "utf8"));
  const prNumber = event.pull_request?.number;
  const expectedSha = (event.pull_request?.head?.sha || process.env.GITHUB_SHA || "").slice(0, 7);
  if (!prNumber || !expectedSha) throw new Error("Cannot identify the pull request number and expected commit SHA.");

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
  const candidates = comments
    .map(comment => comment.body || "")
    .filter(body => /Preview URL/i.test(body));
  for (const body of candidates.reverse()) {
    const match = body.match(/Preview URL:\s*(https:\/\/[^\s)]+)\s*\(commit\s+([0-9a-f]{7,40})\)/i);
    if (!match) continue;
    if (match[2].slice(0, 7).toLowerCase() !== expectedSha.toLowerCase()) {
      throw new Error(`The newest posted Preview is for commit ${match[2]}, but this test is for ${expectedSha}. Wait for Cloudflare to publish the Preview for the current commit; refusing to compare against a stale Preview.`);
    }
    return match[1].replace(/\/$/, "");
  }
  throw new Error("No current-commit Cloudflare Preview URL was found in the pull request comments.");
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

const previewUrl = await discoverPreviewUrl();
await walk(ROOT);
files.sort();

for (const file of files) {
  const route = routeFor(file);
  const [prod, app, preview] = await Promise.all([
    inspect(PROD_ORIGINS[0], route),
    inspect(PROD_ORIGINS[1], route),
    inspect(previewUrl, route)
  ]);

  const results = [["lihayo.com", prod], ["app.lihayo.com", app], ["Preview", preview]];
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
  const comparisons = [
    ["lihayo.com", prod, preview],
    ["app.lihayo.com", app, preview]
  ];
  for (const [label, left, right] of comparisons) {
    const differences = [];
    if (left.status !== right.status) differences.push(`HTTP status ${left.status} vs Preview ${right.status}`);
    if (left.title !== right.title) differences.push("title differs");
    if (left.h1 !== right.h1) differences.push("H1 differs");
    if (left.canonical !== right.canonical) differences.push("canonical differs");
    if (left.contentType.split(";")[0] !== right.contentType.split(";")[0]) differences.push("Content-Type differs");
    for (const difference of differences) {
      fieldDifferences++;
      const message = `${route} [${label}]: ${difference}`;
      report.push(message);
      if (!routeDifferences.has(route)) routeDifferences.set(route, []);
      routeDifferences.get(route).push(message);
    }
  }
}

const lines = [
  "# Production vs Preview route comparison",
  "",
  `- Preview URL: ${previewUrl}`,
  `- Preview commit expected: ${(process.env.GITHUB_SHA || "provided Preview URL").slice(0, 7)}`,
  `- Routes checked: ${files.length} on each of lihayo.com, app.lihayo.com, and the current-commit Preview`,
  `- Unique routes with one or more findings: ${routeDifferences.size}`,
  `- Field/status/Content-Type differences: ${fieldDifferences}`,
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
if (requestErrors > 0 || mojibakeFindings > 0) process.exitCode = 1;
