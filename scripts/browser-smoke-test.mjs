import http from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { chromium } from "playwright";

const ROOT = process.cwd();
const PORT = 4173;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const failures = [];
let passed = 0;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function startServer() {
  const server = http.createServer(async (request, response) => {
    try {
      const url = new URL(request.url || "/", ORIGIN);
      let relativePath = decodeURIComponent(url.pathname).replace(/^\/+/, "");
      if (!relativePath || relativePath.endsWith("/")) relativePath += "index.html";
      const file = resolve(ROOT, relativePath);
      if (file !== ROOT && !file.startsWith(ROOT + sep)) {
        response.writeHead(403);
        response.end("Forbidden");
        return;
      }
      const body = await readFile(file);
      const extension = extname(file).toLowerCase();
      const contentType = extension === ".html" ? "text/html; charset=utf-8" :
        extension === ".css" ? "text/css; charset=utf-8" :
        extension === ".js" ? "text/javascript; charset=utf-8" :
        "application/octet-stream";
      response.writeHead(200, { "content-type": contentType, "cache-control": "no-store" });
      response.end(body);
    } catch (error) {
      response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      response.end("Not found");
    }
  });
  await new Promise((resolveListen, reject) => {
    server.once("error", reject);
    server.listen(PORT, "127.0.0.1", resolveListen);
  });
  return server;
}

async function withPage(browser, path, callback) {
  const page = await browser.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  // Deliberately block Chart.js to verify calculations remain functional without the optional chart.
  await page.route("https://cdn.jsdelivr.net/**", route => route.abort());
  await page.goto(ORIGIN + path, { waitUntil: "domcontentloaded" });
  try {
    await callback(page);
    assert(pageErrors.length === 0, "Unhandled page error: " + pageErrors.join("; "));
  } finally {
    await page.close();
  }
}

async function test(name, callback) {
  try {
    await callback();
    passed++;
    console.log("PASS " + name);
  } catch (error) {
    failures.push({ name, message: error.message });
    console.error("FAIL " + name + ": " + error.message);
  }
}

const server = await startServer();
let browser;
try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });

  await test("Expense Tracker form is visible in the initial viewport and fully functional", async () => {
    for (const viewport of [
      { name: "desktop", width: 1440, height: 900 },
      { name: "mobile", width: 390, height: 844 }
    ]) {
      const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height } });
      const pageErrors = [];
      page.on("pageerror", error => pageErrors.push(error.message));
      try {
        await page.goto(ORIGIN + "/expense-tracker/", { waitUntil: "domcontentloaded" });
        const form = page.locator("#form");
        assert(await form.count() === 1, "Missing Expense Tracker form (" + viewport.name + ")");
        const metrics = await form.evaluate(el => {
          const rect = el.getBoundingClientRect();
          const style = getComputedStyle(el);
          return {
            top: rect.top, bottom: rect.bottom,
            display: style.display, visibility: style.visibility, opacity: Number(style.opacity),
            width: rect.width, height: rect.height,
            bodyDisplay: getComputedStyle(document.body).display,
            documentHeight: document.documentElement.scrollHeight
          };
        });
        assert(metrics.display !== "none" && metrics.visibility !== "hidden" && metrics.opacity > 0,
          "Form is CSS-hidden (" + viewport.name + "): " + JSON.stringify(metrics));
        assert(metrics.width > 0 && metrics.height > 0 && metrics.top >= 0 && metrics.bottom <= viewport.height,
          "Form is not fully visible in initial viewport (" + viewport.name + "): " + JSON.stringify(metrics));
        await page.locator("#name").fill("Regression test");
        await page.locator("#amount").fill("12.50");
        await page.locator(".btn-add").click();
        assert(await page.locator("#list .item").count() === 1, "Add did not create an expense (" + viewport.name + ")");
        assert((await page.locator("#total").innerText()).trim() === "$12.50", "Incorrect total after add (" + viewport.name + ")");
        await page.reload({ waitUntil: "domcontentloaded" });
        assert(await page.locator("#list .item").count() === 1, "Expense was not persisted after reload (" + viewport.name + ")");
        await page.locator(".btn-del").click();
        await page.waitForTimeout(250);
        assert(await page.locator("#list .item").count() === 0, "Delete did not remove the expense (" + viewport.name + ")");
        assert((await page.locator("#total").innerText()).trim() === "$0.00", "Total did not reset after delete (" + viewport.name + ")");
        assert(pageErrors.length === 0, "JavaScript errors (" + viewport.name + "): " + pageErrors.join("; "));
      } finally {
        await page.close();
      }
    }
  });

  await test("Preset loan calculator calculates at 7% and 0% without Chart.js", async () => {
    await withPage(browser, "/25000-loan-calculator/", async page => {
      await page.locator("#rate").fill("7");
      assert((await page.locator("#monthlyValue").innerText()).includes("$495.03"), "Expected the $25,000 / 7% / 5-year payment");
      assert(await page.locator("#amortBody tr").count() === 60, "Expected 60 amortization rows");
      await page.locator("#rate").fill("0");
      assert((await page.locator("#monthlyValue").innerText()).includes("$416.67"), "Expected zero-rate payment of $416.67");
      assert(await page.locator("#amortBody tr").count() === 60, "Zero-rate schedule should still contain 60 rows");
    });
  });

  await test("Preset loan calculator preserves results and shows a chart fallback when Chart.js is blocked", async () => {
    await withPage(browser, "/50000-loan-calculator/", async page => {
      await page.locator("#rate").fill("7");
      assert((await page.locator("#monthlyValue").innerText()).includes("$990.06"), "Expected the $50,000 / 7% / 5-year payment");
      assert(await page.locator("#amortBody tr").count() === 60, "Expected 60 amortization rows");
      assert(await page.locator(".chart-fallback").isVisible(), "Expected an unavailable-chart message");
    });
  });

  await test("APR solver handles a 30% round trip and 0% rate", async () => {
    await withPage(browser, "/apr-calculator/", async page => {
      await page.locator("#amount").fill("20000");
      await page.locator("#months").fill("60");
      await page.locator("#payment").fill("647.07");
      assert((await page.locator("#aprValue").innerText()).trim() === "30.00%", "Expected APR solver to return 30.00%");
      await page.locator("#payment").fill("333.33");
      assert((await page.locator("#aprValue").innerText()).trim() === "0.00%", "Expected zero-rate output");
    });
  });

  await test("Auto loan deducts trade-in from financed principal", async () => {
    await withPage(browser, "/auto-loan-calculator/", async page => {
      await page.locator("#tradeIn").fill("2000");
      assert((await page.locator("#monthly").innerText()).includes("$704.93"), "Expected monthly payment after $2,000 trade-in");
    });
  });

  await test("Boat loan calculates trade-in and preserves payment when Chart.js is blocked", async () => {
    await withPage(browser, "/boat-loan-calculator/", async page => {
      assert((await page.locator("#financed").innerText()).includes("$30,000.00"), "Expected default financed principal of $30,000");
      await page.locator("#tradeIn").fill("2500");
      assert((await page.locator("#financed").innerText()).includes("$27,500.00"), "Expected principal after trade-in");
      assert((await page.locator("#monthlyPayment").innerText()).includes("$326.43"), "Expected payment after trade-in");
      assert(await page.locator("#chartFallback").isVisible(), "Expected chart fallback message");
    });
  });

  await test("Word Counter handles English and CJK text", async () => {
    await withPage(browser, "/word-counter/", async page => {
      await page.locator("#text-input").fill("Hello world. 你好。");
      assert((await page.locator("#word-count").innerText()).trim() === "4", "Expected 4 words");
      assert((await page.locator("#char-with-spaces").innerText()).trim() === "16", "Expected 16 characters including spaces");
      assert((await page.locator("#char-without-spaces").innerText()).trim() === "14", "Expected 14 characters excluding spaces");
      assert((await page.locator("#sentence-count").innerText()).trim() === "2", "Expected 2 sentences");
    });
  });

  await test("Text Case Converter exposes and applies all four case transformations", async () => {
    await withPage(browser, "/text-case/", async page => {
      await page.setViewportSize({ width: 390, height: 844 });
      const input = page.locator("#text");
      const buttons = page.locator(".actions button");
      assert(await input.isVisible(), "Expected the text input to be visible");
      const buttonCount = await buttons.count();
      assert(buttonCount === 4, "Expected four buttons in .actions; found " + buttonCount + "; page title: " + await page.title() + "; body text: " + (await page.locator("body").innerText()).slice(0, 700) + "; main HTML: " + (await page.locator("main").innerHTML()).slice(0, 1200));
      const caseNames = await buttons.evaluateAll(items => items.map(item => item.getAttribute("data-case")));
      assert(JSON.stringify(caseNames) === JSON.stringify(["upper", "lower", "title", "sentence"]), "Unexpected transformation button attributes: " + JSON.stringify(caseNames));
      for (const name of ["upper", "lower", "title", "sentence"]) {
        assert(await page.locator('[data-case="' + name + '"]').isVisible(), "Expected " + name + " button to be visible");
      }
      await input.fill("hello WORLD. this is lihayo!");
      await page.locator('[data-case="upper"]').click();
      assert(await input.inputValue() === "HELLO WORLD. THIS IS LIHAYO!", "Uppercase transformation failed");
      await page.locator('[data-case="lower"]').click();
      assert(await input.inputValue() === "hello world. this is lihayo!", "Lowercase transformation failed");
      await page.locator('[data-case="title"]').click();
      assert(await input.inputValue() === "Hello World. This Is Lihayo!", "Title Case transformation failed");
      await page.locator('[data-case="sentence"]').click();
      assert(await input.inputValue() === "Hello world. This is lihayo!", "Sentence case transformation failed");
      assert(await page.locator("#copy").isVisible(), "Expected the Copy button to be visible");
    });
  });

  await test("BMI classification uses the unrounded value at the 25.0 boundary", async () => {
    await withPage(browser, "/bmi-pro/", async page => {
      await page.locator("#heightCm").fill("160");
      await page.locator("#weightKg").fill("63.9");
      assert((await page.locator("#bmiValue").innerText()).trim() === "25.0", "Expected displayed BMI 25.0");
      assert((await page.locator("#bmiCategory").innerText()).trim() === "Normal", "63.9 kg at 160 cm should remain Normal");
      await page.locator("#weightKg").fill("64");
      assert((await page.locator("#bmiCategory").innerText()).trim() === "Overweight", "64 kg at 160 cm should be Overweight");
    });
  });

  await test("Date Calculator handles leap day and rejects decimal offsets", async () => {
    await withPage(browser, "/date-calculator/", async page => {
      await page.locator("#diffStart").fill("2024-02-28");
      await page.locator("#diffEnd").fill("2024-03-01");
      assert((await page.locator("#diffDays").innerText()).includes("2 days"), "Expected a 2-day difference across leap day");
      await page.locator("#offsetStart").fill("2024-02-28");
      await page.locator("#offsetDays").fill("1");
      assert((await page.locator("#offsetResult").innerText()).includes("February 29, 2024"), "Expected leap day result");
      await page.locator("#offsetDays").fill("1.5");
      assert((await page.locator("#offsetResult").innerText()).trim() === "—", "Decimal day offsets should be rejected");
    });
  });

  await test("General loan calculator keeps the schedule working without Chart.js", async () => {
    await withPage(browser, "/loan/", async page => {
      await page.locator("#interestRate").fill("0");
      assert((await page.locator("#monthlyPayment").innerText()).includes("$166.67"), "Expected zero-rate payment for $10,000 over five years");
      assert(await page.locator("#amortizationTable tbody tr").count() === 60, "Expected 60 schedule rows");
      assert(await page.locator(".chart-fallback").isVisible(), "Expected chart fallback message");
    });
  });

  await test("Embedded loan calculator validates inputs and works without Chart.js", async () => {
    await withPage(browser, "/embed/", async page => {
      assert(await page.locator("h1").count() === 1, "Expected a single H1");
      await page.locator("#interestRate").fill("0");
      assert((await page.locator("#monthlyPayment").innerText()).includes("$166.67"), "Expected zero-rate embedded payment");
      assert(await page.locator("#chartFallback").isVisible(), "Expected chart fallback message");
      await page.locator("#interestRate").fill("-1");
      assert((await page.locator("#calcError").innerText()).includes("between 0% and 100%"), "Expected invalid-rate error");
    });
  });

} finally {
  if (browser) await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}

console.log(`\\nBrowser smoke tests: ${passed} passed, ${failures.length} failed.`);
if (failures.length) process.exitCode = 1;
