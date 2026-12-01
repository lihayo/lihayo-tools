# Lihayo Tools — Audit and Remediation Report

**Original audit date:** 2026-11-30

**Status update:** 2026-12-01  
**Repository:** `lihayo/lihayo-tools`  
**Base branch:** `main`  
**Remediation branch:** `fix/phase2-calculator-reliability-2026-11-30`  
**Pull request:** [#1 — Phase 2 calculator and site reliability fixes](https://github.com/lihayo/lihayo-tools/pull/1)

## 1. Executive summary

The current PR comparison changes **47 files total** against `main`, including all **36 HTML pages**, `llms.txt`, `sitemap.xml`, the audit and browser-test scripts, the GitHub Actions workflow, deployment configuration, and this report. This replaces the earlier 39-file count, which became outdated as accessibility and contrast fixes were added.

The work has expanded beyond the initial calculator repairs to include site-wide encoding and HTML corrections, browser-storage disclosures, SEO metadata, and a complete JavaScript syntax sweep across the repository's HTML pages.

The default `main` branch remains unchanged. This PR is still a draft, has not been merged, and has not triggered a production deployment.

## 1A. Verification update — 2026-12-01

- Current remediation head before the latest comparison-script corrections: `3f4a24fb74b0a6d106f2e64b16917f8f4d7580da`. All 36 HTML files are changed relative to `main`; the static audit and Playwright workflow passed on that commit.
- The production comparison recorded 31 production routes with mojibake markers. Each of those 31 routes has a corresponding HTML source file changed in this PR; the PR changes all 36 HTML files. The source-level audit on the remediation branch passed, but this does not mean production has been repaired: production remains on the unmerged `main` version.

The 31 affected production routes mapped to the PR's changed HTML files are: `/10000-loan-calculator/`, `/100000-loan-calculator/`, `/15000-loan-calculator/`, `/20000-loan-calculator/`, `/25000-loan-calculator/`, `/30000-loan-calculator/`, `/404.html`, `/50000-loan-calculator/`, `/amortization-calculator/`, `/apr-calculator/`, `/auto-loan-calculator/`, `/bmi-pro/`, `/boat-loan-calculator/`, `/compound-interest/`, `/date-calculator/`, `/dti-calculator/`, `/expense-tracker/`, `/hourly-to-salary/`, `/ideal-weight-women/`, `/lab-age/`, `/loan/`, `/methodology.html`, `/mortgage-calculator/`, `/password-checker/`, `/password/`, `/percentage-calculator/`, `/qr-code/`, `/tdee-calculator/`, `/terms.html`, `/text-case/`, and `/word-counter/`. The remaining five HTML pages are also changed in the PR for related quality/accessibility fixes.
- The previous “66 routes with differences” result is not a valid defect count. The comparison script used a hard-coded Preview URL associated with commit `dd5a843`, not the current PR head, and its counter mixed per-route metadata differences with mojibake findings. The script has now been changed to discover the branch Preview URL from the PR deployment comment, then compare each Preview HTML response with the corresponding checked-out PR source (normalizing line endings). It separately reports unique routes, production/app field differences, mojibake findings, Preview source mismatches, and request errors. The PR comment currently records deployment commit `dd5a843`; the body-by-body source comparison is therefore essential to confirm whether the branch Preview alias actually serves the current source. The new script/workflow changes require a fresh CI run before their behavior can be called verified.
- The corrected comparison completed successfully on run `46652570828`: all 36 Preview HTML responses matched the checked-out PR source; Preview source mismatches 0; request errors 0. Production `lihayo.com` had 54 mojibake marker findings across 31 unique routes. The field-difference breakdown was 138 total: on `lihayo.com`, 18 title differences, 14 canonical differences, and 1 H1 difference; on `app.lihayo.com`, 35 title, 35 H1, and 35 canonical differences. The 33 main-domain metadata differences correspond to content/SEO changes in the PR. The 105 app-subdomain differences are consistent across 35 routes and cannot be called harmless without confirming whether `app.lihayo.com` is intended to mirror the main site or intentionally serves a separate version.
- The old number 66 was not 66 unique routes: its counter added individual mojibake findings and one count for each route with any metadata difference. It was a mixed metric and has been replaced by the breakdown above.
- To honor the explicit instruction not to change Cloudflare configuration, `wrangler.jsonc` and `.assetsignore` have been removed from the PR. The Cloudflare Workers Builds check then reported failure on the branch without those files. The GitHub check summary does not expose the detailed Cloudflare build error, and the Cloudflare dashboard logs were not accessible through this review. This is a release blocker: do not re-add deployment configuration without the user's explicit approval.
- The latest fully successful site-quality run before those comparison-script changes was run `46646802884` on commit `3f4a24f`. It passed static checks, 10 browser smoke tests, desktop/mobile rendering, Firefox/WebKit rendering, the WCAG 2.1 A/AA serious/critical audit and initial keyboard focus, and Chart.js CDN checks.
- PR #1 remains open and Draft. No production deployment or merge has been performed. The report count and previous 66-item figure should not be used as final acceptance evidence until the new current-commit comparison has completed.
- Final source review noted a pre-existing minor Password Generator clipboard UX issue: the fallback path can display “Copied!” even if the browser reports that copying failed. This was not retained in the remediation patch because it is outside the requested encoding, calculator, contrast, and accessibility fixes; it should be addressed in a separate scoped change.

## 1B. PR #1 final code-review findings

- The application-code review includes the latest application change `efb86a354edc2e3f7fa4812900827253db4aa56a`; subsequent commits updated only this report. PR #1 contains 47 changed files, including all 36 HTML pages. It remains open, Draft, and unmerged.
- The GitHub Actions workflow has read-only repository contents permission plus read-only issue-comment permission for retrieving the Preview URL. It contains no production deployment step.
- The two Cloudflare deployment/resource configuration files introduced earlier (`wrangler.jsonc` and `.assetsignore`) were removed from this PR to comply with the instruction not to change Cloudflare configuration. The Cloudflare Workers Builds check subsequently failed on the branch. Its detailed build log is in the Cloudflare dashboard and was not accessible in this review, so the precise cause remains unverified. This blocks merge readiness until the user decides whether those configuration files may be included or supplies an approved existing deployment configuration path.
- The compare API reports the PR branch is 256 commits ahead of `main`, although its net file diff is 47 files. If the PR is eventually approved for merge, a squash merge is recommended to avoid adding the long commit sequence to `main`.
- GitHub currently has no submitted review approvals or inline review threads. The source and test audit in this report is the current review; it is not an independent third-party review.
- Non-blocking QA limitations remain: manual visual review, real Safari and Edge checks, complete keyboard navigation, and screen-reader testing have not been completed. Automated Firefox/WebKit and axe checks passed on the previously successful run noted above.
- A pre-existing Password Generator clipboard fallback can still display “Copied!” if the browser's fallback copy operation fails. It was deliberately left unchanged as outside this remediation scope.

## 2. Critical calculator and tool repairs

| Page | Finding | Change |
|---|---|---|
| `25000-loan-calculator/index.html` | Inputs and result layout had no working calculation engine | Added live fixed-rate payment calculation, input validation, amortization rows, and chart fallback |
| `30000-loan-calculator/index.html` | Inputs and result layout had no working calculation engine | Added live fixed-rate payment calculation, input validation, amortization rows, and chart fallback |
| `50000-loan-calculator/index.html` | Inputs and result layout had no working calculation engine | Added live fixed-rate payment calculation, input validation, amortization rows, and chart fallback |
| `100000-loan-calculator/index.html` | Inputs and result layout had no working calculation engine | Added live fixed-rate payment calculation, input validation, amortization rows, and chart fallback |
| `boat-loan-calculator/index.html` | Source file was truncated and had no working calculator logic | Rebuilt as a complete responsive page with down payment, trade-in, payment, interest, total repayment, input validation, and optional chart |
| `word-counter/index.html` | Damaged Unicode regular expression could stop the page script from parsing | Replaced corrupted word and sentence matching patterns |
| `apr-calculator/index.html` | Newton-Raphson solver could fail to converge or return invalid results; output could be mistaken for fee-inclusive APR | Replaced with bounded bisection; handles zero-rate and unpayable-payment cases; renamed the result as an annual interest-rate estimate; disclosed that lender fees are excluded |
| `auto-loan-calculator/index.html` | Trade-in was referenced in page content but absent from the UI and calculation | Added trade-in input and deducted it from financed principal; added range and over-financing validation |
| `bmi-pro/index.html` | BMI category and visual marker used a rounded value near thresholds; direct metre conversion could produce a floating-point boundary error | Classifies the unrounded BMI and uses the equivalent centimetre-based formula to avoid the 24.999999999... vs 25 boundary error |
| `date-calculator/index.html` | Day offsets accepted decimal values although the control represents whole days | Enforced finite, non-negative integer offsets |
| `loan/index.html` | Chart.js failure could interrupt amortization-table generation | Isolated chart failures so the schedule still generates; added a visible chart-unavailable message |
| `amortization-calculator/index.html` | A Chart.js initialization error could prevent the schedule from being generated; placeholder strings had broken quotes and closing tags | Added chart error isolation and corrected the affected JavaScript strings and result markup |
| `hourly-to-salary/index.html` | Damaged placeholders stopped the script from parsing; unpaid-week and overtime labels/validation were ambiguous | Repaired JavaScript strings and visible text; renamed regular hours; enforced whole paid weeks, a 1–5 overtime multiplier, and a 168-hour combined weekly limit; clarified annual-average weekly figures |
| `dti-calculator/index.html` | DTI result labels could be mistaken for universal lender approval categories | Reworded results as lower, moderate, and higher DTI guidance, with a note that lender requirements vary |
| `ideal-weight-women/index.html` | The page required age even though the Robinson equation in the code only uses height | Removed the unused age input and age validation; explained that the displayed range is a height-based reference, not a medical target |
| `password/index.html` | Generator silently fell back to `Math.random()` when secure randomness was unavailable | Removed the insecure fallback; the page now displays an error instead of generating an insecure password |
| `password-checker/index.html` | Strength score could be mistaken for an actual breach or entropy check | Added a disclosure that the indicator is a basic rule-based estimate and does not check breach databases or calculate true entropy |
| `text-case/index.html` | Very little explanatory content | Added concise instructions describing the four supported conversions |
| `expense-tracker/index.html` | Browser storage behavior was not sufficiently explained on the tool page | Added a visible note explaining local browser storage, device/browser scope, and deletion behavior |

## 3. Encoding and markup corrections

- Repaired corrupted symbols, titles, output placeholders, mathematical operators, and comments across the loan, mortgage, amortization, compound-interest, DTI, BMI, date, TDEE, dog-age, ideal-weight, Hourly to Salary, Percentage, Text Case, QR, Password, Word Counter, and 404 pages.
- Restored missing closing-tag brackets in result placeholders such as `</div>` and `</span>` across multiple calculators.
- Replaced the damaged home-improvement cost/resale-value table on the $50,000 loan page with a qualitative caution. The original numeric ranges were corrupted and did not have a clearly attributable source in the page.

## 4. Privacy, legal, and search documentation

- Updated the Privacy Policy to disclose that the Daily Expense Tracker saves expense names and amounts in browser local storage on the same device/browser.
- Updated the Terms of Service to remove overly broad claims that every interaction is purely local and that no data is stored anywhere; added an explanation of the local expense storage behavior and a canonical URL.
- Repaired mathematical symbols in the Calculation Methodology page.
- Added unique meta descriptions and canonical URLs to pages that were missing them, including the Password Strength Checker, Text Case Converter, Expense Tracker, Labrador Age Calculator, Ideal Weight Calculator, BMI Calculator, QR Code Generator, Password Generator, TDEE Calculator, Date Calculator, Mortgage Calculator, Compound Interest Calculator, and Hourly to Salary Calculator.
- Corrected the Hourly to Salary and Percentage Calculator titles.
- Rewrote `llms.txt` to use canonical `https://lihayo.com/` URLs rather than the inconsistent `app.lihayo.com` host, and to describe the 23 tools actually listed in the homepage directory.
- Updated sitemap `lastmod` dates for the 23 tool entries affected by this remediation.
- Cross-checked the 23 homepage ItemList URLs against the sitemap and `llms.txt`: no missing or extra tool URLs were found.
- AdSense consent management: a repository search found no `googlefc`, `__tcfapi`, Funding Choices, or IAB TCF CMP integration markers. The homepage source contains the AdSense loader, but the account-level AdSense Privacy & messaging configuration was not inspected. The current repository search did not return matches for `googlefc`, `__tcfapi`, Funding Choices, `consent management`, or `IAB TCF`. Before serving personalized ads to users in the EEA, UK, or Switzerland, the publisher must use a Google-certified CMP integrated with IAB TCF. Google's built-in European regulations message is one possible option. See [Google's publisher CMP requirements](https://support.google.com/adsense/answer/11546682?hl=en) and [CMP setup guidance](https://support.google.com/adsense/answer/7670013).


## 4A. Financial and health content accuracy

- Updated Auto Loan visible content and FAQs to match the actual principal formula (price minus down payment and trade-in), clarified excluded taxes/fees/insurance, and renamed the output to Total Repayment.
- Added direction validation to Percentage Increase/Decrease, plus positive-original-value checks, so the selected operation matches the values entered.
- Removed unsupported credit-score minimum/approval tiers from the loan pages and replaced them with lender- and product-specific explanations. The DTI tool and loan content no longer present fixed ratios as universal approval cutoffs.
- Added `noindex,follow` to the 404 page and the iframe embed page, which are not intended as search landing pages.

- Removed unsupported universal credit-score minimums and approval bands from the $10k, $15k, $20k, $25k, $30k, $50k, and $100k loan content. Pages now explain that eligibility and pricing depend on lender, product, income, credit history, debts, loan purpose, collateral, and terms.
- Reworked DTI content to avoid presenting 36% or 43% as universal lender approval cutoffs. The DTI calculator's ranges are explicitly educational. Where 43% remains in worked examples, it is described as a hypothetical arithmetic marker rather than a universal underwriting threshold. See the [CFPB explanation of DTI](https://www.consumerfinance.gov/ask-cfpb/what-is-a-debt-to-income-ratio-en-1791/) and its [Qualified Mortgage rule explanation](https://www.consumerfinance.gov/rules-policy/final-rules/qualified-mortgage-definition-under-truth-in-lending-act-regulation-z-general-qm-loan-definition/).
- Corrected the $100,000 affordability example: a $1,980 monthly payment divided by a hypothetical 43% share equals approximately $4,605 gross monthly income (about $55,256 per year) before other monthly debts. It is not described as an approval threshold.
- Updated the TDEE calculator to restrict age inputs to 19–78, matching the age range of adults in the original Mifflin-St Jeor derivation; renamed user-facing BMR references to resting energy expenditure (REE), clarified that TDEE is an estimate, and described the fixed 500 kcal deficit as a general example rather than a personal prescription. The page links to the [original Mifflin-St Jeor paper](https://pubmed.ncbi.nlm.nih.gov/2305711/).
- Clarified that the Ideal Weight page's ±10% band is an illustrative display choice added by the tool, not part of Robinson's original equation or a clinically validated range. Added a link to the [original Robinson paper](https://pubmed.ncbi.nlm.nih.gov/6869387/).
- Clarified that BMI is a screening measure of weight relative to height and does not directly measure body fat or distinguish muscle from fat.
- Reconciled Auto Loan page text and FAQ with the actual calculation: principal equals vehicle price minus down payment and trade-in value; taxes, registration, dealer fees, insurance, and optional products are not included. Renamed the total output to Total Repayment.
- Repaired Percentage Calculator multiplication/division symbols and added direction checks so Percentage Increase rejects a lower new value, Percentage Decrease rejects a higher new value, and percentage-change modes require a positive original value.

## 5. Files changed

The current PR comparison against `main` shows **47 changed files**:

```text
.github/workflows/site-quality.yml
10000-loan-calculator/index.html
100000-loan-calculator/index.html
15000-loan-calculator/index.html
20000-loan-calculator/index.html
25000-loan-calculator/index.html
30000-loan-calculator/index.html
404.html
50000-loan-calculator/index.html
AUDIT-REMEDIATION-REPORT-2026-11-30.md
about.html
amortization-calculator/index.html
apr-calculator/index.html
auto-loan-calculator/index.html
bmi-pro/index.html
boat-loan-calculator/index.html
compound-interest/index.html
date-calculator/index.html
dti-calculator/index.html
embed/index.html
expense-tracker/index.html
extra-payment-calculator/index.html
hourly-to-salary/index.html
ideal-weight-women/index.html
index.html
lab-age/index.html
llms.txt
loan/index.html
methodology.html
mortgage-calculator/index.html
password-checker/index.html
password/index.html
percentage-calculator/index.html
privacy.html
qr-code/index.html
scripts/accessibility-audit.mjs
scripts/browser-smoke-test.mjs
scripts/cdn-normal-load-test.mjs
scripts/cross-browser-audit.mjs
scripts/full-page-browser-audit.mjs
scripts/production-preview-diff.mjs
scripts/site-audit.mjs
sitemap.xml
tdee-calculator/index.html
terms.html
text-case/index.html
word-counter/index.html
```

## 6. Verification completed

### Source-level checks

- Re-fetched modified files from the remediation branch to confirm the saved source.
- Parsed inline JavaScript in all **36 HTML files** in the repository using the JavaScript runtime. All script blocks passed syntax construction; JSON-LD blocks were checked separately as JSON where present.
- Added `scripts/site-audit.mjs`, `scripts/browser-smoke-test.mjs`, and `.github/workflows/site-quality.yml`. The workflow has read-only repository permissions and contains no deployment steps. It runs both static checks and Playwright/Chromium browser smoke tests against a local copy of the repository.
- The first CI run failed because the iframe embed page lacked an H1. Added an H1 and improved the embed calculator's input validation and chart fallback. The second run passed. The workflow was then upgraded to `actions/checkout@v7.0.1` and `actions/setup-node@v7.1.0` with Node 24. The fourth run also passed after that upgrade: 36 HTML files checked, all site-quality checks passed, and no Node 20 deprecation warning was reported.
- Added ten Playwright/Chromium browser tests for preset loan payments and schedules, Chart.js failure fallback, APR round-trip, Auto Loan trade-in, Boat Loan trade-in, Word Counter English/CJK counting, BMI classification boundary, leap-day date calculations, general Loan Calculator zero-rate behavior, and the embedded calculator's validation/fallback. The run completed with **10 passed, 0 failed**. The browser test deliberately blocks the Chart.js CDN to confirm calculations and repayment schedules remain available when the optional chart cannot load.
- Rechecked the final modified pages after the latest credit-score, DTI, health, and percentage-calculator copy/code changes; no known mojibake markers or malformed result-placeholder closing tags remained.
- Re-scanned result placeholders for the missing HTML closing-tag pattern introduced by the corrupted source; the affected placeholders were corrected.
- Confirmed the four formerly incomplete loan pages contain calculation scripts and the expected result and amortization-table elements.
- Confirmed the Boat Loan page now has complete closing HTML and working calculation code.
- Confirmed the APR solver uses bounded bisection rather than the old Newton-Raphson loop.
- Confirmed the Auto Loan page includes and calculates trade-in value; updated its visible FAQ, description, and result labels to match the actual principal and total repayment formulas.
- Confirmed the general Loan Calculator, Amortization Calculator, and all four preset loan pages continue generating their repayment schedules or preserving payment results when chart initialization is deliberately made to throw in the test harness.
- Confirmed the Password Generator no longer contains a `Math.random()` fallback.

### Mock-DOM execution and calculation checks

These formula-level checks complement the separate headless Chromium tests. They are not a substitute for manual visual, accessibility, cross-browser, or production QA.

- Static loan comparison tables on the $25k, $30k, $50k, and $100k pages were recomputed with the fixed-rate formula; APR table headings were changed to Annual Rate because fees are excluded.
- Loan calculators at 7% over 60 months:
  - $25,000: monthly $495.03; interest $4,701.80; total $29,701.80.
  - $30,000: monthly $594.04; interest $5,642.16; total $35,642.16.
  - $50,000: monthly $990.06; interest $9,403.60; total $59,403.60.
  - $100,000: monthly $1,980.12; interest $18,807.19; total $118,807.19.
- The same loan calculators at 0% interest return zero interest and principal divided by 60 months.
- APR round-trip: a $20,000, 60-month payment derived from a 30% annual rate is solved back to 30.00%.
- Auto Loan example: $30,000 price, $5,000 down, $2,000 trade-in, 6.5%, 36 months produces a $704.93 monthly payment.
- Boat Loan example: $35,000 price, $5,000 down, $2,500 trade-in, 7.5%, 10 years produces $27,500 financed and a $326.43 monthly payment.
- Word Counter: the text `Hello world. 你好。` returns 4 words, 16 characters with spaces, 14 without spaces, 2 sentences, and 1 paragraph under the tool's documented character-based CJK counting rule.
- BMI boundary: 63.9 kg at 160 cm displays 25.0 and remains Normal; 64 kg at 160 cm displays 25.0 and is categorized as Overweight.
- Date Calculator: February 28, 2024 to March 1, 2024 is 2 days; adding 1 day to February 28 returns February 29, 2024; decimal offsets are rejected.
- DTI examples: $1,500 monthly debt against $5,000 income returns 30.0%; $2,200 returns 44.0%. Loan pages no longer present credit-score or DTI cutoffs as universal approval rules. The $100k page's 43% example is explicitly hypothetical and states about $4,605 gross monthly income (about $55,256 annually) for a $1,980 payment, before other debts.
- Percentage Calculator: a 10% increase from 100 to 110 returns 10%; a decrease from 150 to 100 returns 33.33%; reversed directions and zero/negative original values are rejected.
- Loan body examples for remaining balances, month-by-month interest, and lump-sum overpayment savings were recalculated from amortization schedules; rounded display totals are explained in table notes.
- Final syntax and markup recheck: all 36 HTML files parsed; no known corrupted-symbol lines or broken placeholder closing tags were found in that pass. The 404 page's final remaining corrupted arrow was also repaired.
- TDEE page: age boundaries are 19–78; user-facing labels use REE and describe the 500 kcal subtraction as illustrative, not individualized.
- Ideal Weight: 5 ft 4 in produces an illustrative 50.2–61.4 kg band derived from the formula estimate; the page discloses the ±10% band is tool-defined.
- Ideal Weight: 5 ft 4 in produces a Robinson reference range of approximately 50.2–61.4 kg without requesting an age that the formula does not use.
- Password Generator: when secure browser randomness is simulated as unavailable, the page displays an error and does not return a password.
- Hourly to Salary: $20/hour at 40 regular hours for 52 paid weeks returns $41,600 annualized; 5 overtime hours at 1.5x returns $49,400; invalid combined hours and fractional paid weeks are rejected.

### Static loan examples reconciled

The annual-rate comparison tables and term comparison tables on the $25,000, $30,000, $50,000, and $100,000 pages were recalculated with the same fixed-rate amortization formula used by the interactive calculators. Amounts in those tables are rounded to the nearest whole dollar, consistently across monthly payment, total interest, and total repayment.

- Table headings now say **Annual Rate** and the seven loan calculator input fields say **Annual Interest Rate**, rather than APR, because these examples use the interest rate only and do not include lender fees. Static payment examples were also changed from “APR” to “annual interest rate”; APR references for actual credit-card pricing and comparing lender disclosures remain APR.
- Updated repeated FAQ/JSON-LD and body copy where it contained older hand-rounded examples.
- Recalculated term-to-term interest differences and rate-sensitivity statements.
- Added a rounding note below the interest-rate and term tables on the $25k/$30k/$50k/$100k pages: displayed monthly payments are rounded to whole dollars, while totals use unrounded formula values.
- Recomputed the narrative loan examples using month-by-month amortization: remaining balances and next-month interest after months 36/48 were corrected, as were one-time extra-principal savings (for example, $100 extra in month 1 of a $25k/$30k five-year loan at 7% saves about $41, versus about $6 in month 50).
- Corrected the $100,000 DTI illustration: a $1,980 monthly payment equals a hypothetical 43% of about $4,605 gross monthly income (about $55,256 annually) before counting other monthly debts. The page labels this as arithmetic only, not a lender cutoff.
- Corrected the $25,000 down-payment example: an additional $1,000 down reduces the payment by about $20 per month and interest by about $188 over five years at 7%.

## 7. Not yet verified

Automated headless Chromium tests have now run successfully against a local copy of the remediation branch. Manual visual and accessibility review, other browser engines, and production verification remain open. The live production site was not changed or tested as part of this PR. The following remain open:

1. Manual desktop and mobile visual review, plus testing in real Safari and Edge. Automated Chromium desktop/mobile, Firefox, and WebKit desktop/mobile checks passed on commit `3f4a24f`; WebKit automation is not identical to testing the Safari application.
2. Manual visual comparison of Chart.js success versus failure modes on production. The automated Chart.js CDN success-path test passed for the two configured calculator pages; visual review in real production browsers remains open.
3. Full keyboard navigation and screen-reader testing. The automated axe WCAG 2.1 A/AA serious/critical scan and initial Tab-focus check passed, but they are not a substitute for a complete manual assistive-technology review.
4. Testing clipboard permissions and copy/paste behavior in real browser security contexts. Chart.js CDN normal-load automation passed; the Password Generator now reports clipboard failures accurately.
5. Validation of structured data using Google's Rich Results Test or Schema Markup Validator.
6. Live production comparison after an explicitly approved deployment.
7. Legal review of the Privacy Policy and Terms of Service for the operator's actual jurisdiction and third-party arrangements.
8. Confirm the AdSense account uses a Google-certified CMP integrated with IAB TCF when serving personalized ads to users in the EEA, UK, or Switzerland. The repository source did not show a CMP integration marker; the account-level AdSense Privacy & messaging settings remain unverified. Google's publisher requirement is documented at https://support.google.com/adsense/answer/13554116 and CMP setup guidance at https://support.google.com/adsense/answer/7670013. Google says its built-in European regulations message in Privacy & messaging is a certified option: https://support.google.com/adsense/answer/11546682.

## 8. Production and AdSense safety

- `main` remains unchanged.
- The pull request is a draft and has not been merged.
- Cloudflare Pages deployment has not been triggered by this work.
- Existing affiliate modules were not broadly expanded. Their presence in source code does not establish that they are approved for AdSense.
- Do not merge or deploy this branch until browser QA and the current AdSense/affiliate placement decision are complete.

## 9. Next work

The next pass should focus on real-browser tests, source verification for factual claims on financial pages, remaining content-quality and accessibility gaps, and a final AdSense readiness review. Keep further code changes on the remediation branch until verified.
