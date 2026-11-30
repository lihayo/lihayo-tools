# Lihayo Tools — Audit and Remediation Report

**Date:** 2026-11-30  
**Repository:** `lihayo/lihayo-tools`  
**Base branch:** `main`  
**Remediation branch:** `fix/phase2-calculator-reliability-2026-11-30`  
**Pull request:** [#1 — Phase 2 calculator and site reliability fixes](https://github.com/lihayo/lihayo-tools/pull/1)

## 1. Executive summary

A static source audit identified broken or incomplete calculators, damaged JavaScript regular expressions, incorrect or misleading calculation descriptions, corrupted visible text, and inconsistencies in privacy and AI crawler documentation.

The remediation branch now changes **31 website files**, plus this report (**32 changed files total** in the comparison against `main`). The default `main` branch has not been changed. Nothing has been merged or deployed to the production website.

## 2. Critical calculator repairs

| Page | Finding | Change |
|---|---|---|
| `25000-loan-calculator/index.html` | Inputs and result layout had no working calculation engine | Added live fixed-rate payment calculation, input validation, amortization rows, and chart fallback |
| `30000-loan-calculator/index.html` | Inputs and result layout had no working calculation engine | Added live fixed-rate payment calculation, input validation, amortization rows, and chart fallback |
| `50000-loan-calculator/index.html` | Inputs and result layout had no working calculation engine | Added live fixed-rate payment calculation, input validation, amortization rows, and chart fallback |
| `100000-loan-calculator/index.html` | Inputs and result layout had no working calculation engine | Added live fixed-rate payment calculation, input validation, amortization rows, and chart fallback |
| `boat-loan-calculator/index.html` | Source file was truncated and had no working calculator logic | Rebuilt as a complete responsive page with down payment, trade-in, payment, interest, total repayment, input validation, and optional chart |
| `word-counter/index.html` | Malformed Unicode regular expression could stop the page script from parsing | Replaced corrupted word and sentence matching patterns |
| `apr-calculator/index.html` | Newton-Raphson solver could fail to converge or return invalid results; output could be mistaken for fee-inclusive APR | Replaced with bounded bisection, added zero-rate and invalid-payment handling, renamed the result as an annual interest-rate estimate, and disclosed that fees are excluded |
| `auto-loan-calculator/index.html` | Trade-in was referenced in page content but absent from the UI and calculation | Added trade-in input and deducted it from the financed principal; added validation |
| `bmi-pro/index.html` | BMI category and visual marker used a rounded value near classification thresholds | Category and marker now use the unrounded BMI; only the displayed value is rounded |
| `date-calculator/index.html` | Day offsets accepted decimal values although the control represents whole days | Enforced finite, non-negative integer offsets |
| `loan/index.html` | Chart.js failure could interrupt the following amortization-table generation | Isolated chart errors so the table generation continues; added a visible chart-unavailable message |
| `password/index.html` | Password generator silently fell back to `Math.random()` when secure randomness was unavailable | Removed the insecure fallback and display an error instead of generating a weakly-random password |

## 3. Content, encoding, and privacy corrections

- Cleaned corrupted punctuation, mathematical symbols, titles, empty-state placeholders, and comments in the loan, mortgage, amortization, compound-interest, DTI, BMI, date, TDEE, dog-age, ideal-weight, text-case, QR, password, and word-counter pages.
- Replaced the damaged home-improvement cost/resale-recovery table on the $50,000 loan page with a qualitative caution. The original numeric ranges were corrupted and did not have a clearly attributable source in the page.
- Repaired the credit-score range labels on the $25,000 and $30,000 loan pages so the score tiers are readable.
- Updated the Privacy Policy to disclose that the Daily Expense Tracker stores expense names and amounts in browser local storage on the same device/browser.
- Updated the Terms of Service to remove overly broad claims that every interaction is purely local and that no data is stored anywhere; added an explanation of the local expense storage behavior and a canonical URL.
- Repaired corrupted symbols on the methodology page.

## 4. Search and AI crawler documentation

- Rewrote `llms.txt` to use the site's canonical `https://lihayo.com/` domain rather than the inconsistent `app.lihayo.com` host.
- Expanded `llms.txt` to describe the 23 tools currently linked from the homepage directory, and added accurate notes about local browser storage and third-party services.
- Updated sitemap `lastmod` dates for the 23 entries affected by this remediation branch. The homepage directory itself was not changed.
- Did not add unlisted tools such as the Daily Expense Tracker to the homepage or sitemap in this pass; they need a separate decision about whether they should become public directory tools.

## 5. Files changed

The branch comparison against `main` currently shows 32 changed files:

```text
10000-loan-calculator/index.html
100000-loan-calculator/index.html
15000-loan-calculator/index.html
20000-loan-calculator/index.html
25000-loan-calculator/index.html
30000-loan-calculator/index.html
50000-loan-calculator/index.html
amortization-calculator/index.html
apr-calculator/index.html
auto-loan-calculator/index.html
bmi-pro/index.html
boat-loan-calculator/index.html
compound-interest/index.html
date-calculator/index.html
dti-calculator/index.html
expense-tracker/index.html
ideal-weight-women/index.html
lab-age/index.html
llms.txt
loan/index.html
methodology.html
mortgage-calculator/index.html
password-checker/index.html
password/index.html
privacy.html
qr-code/index.html
sitemap.xml
tdee-calculator/index.html
terms.html
text-case/index.html
word-counter/index.html
AUDIT-REMEDIATION-REPORT-2026-11-30.md
```

## 6. Verification completed

The checks below are static/source checks, not browser QA:

- Re-fetched modified files from the remediation branch to confirm the saved source.
- Confirmed the four formerly incomplete loan pages contain calculation scripts and the expected result and amortization-table elements.
- Confirmed the Boat Loan page now has complete closing HTML and working calculation code.
- Confirmed the Word Counter's replacement Unicode regular expressions construct successfully in JavaScript.
- Confirmed the APR solver uses a bounded bisection search rather than the old Newton-Raphson loop.
- Confirmed the Auto Loan page includes and calculates the trade-in value.
- Confirmed the general Loan Calculator catches chart failures before continuing to generate the amortization schedule.
- Confirmed the password generator no longer contains a `Math.random()` fallback.
- Re-scanned the previously identified damaged pages for the known encoding-corruption character patterns; those checked pages no longer contain the identified mojibake sequences.
- Confirmed the AI crawler file uses the canonical main-site domain and the sitemap's changed entries use the current remediation date.

## 7. Not yet verified

No full browser or production testing has been performed yet. The following remain open:

1. Desktop and mobile interaction testing in a real browser.
2. Actual browser execution tests for default values, 0% interest, boundary values, and invalid inputs across the affected calculators.
3. Chart.js success and failure behavior in Chrome, Safari, Firefox, and Edge.
4. Visual layout, accessibility, keyboard navigation, and screen-reader testing.
5. Validation of structured data, canonical URLs, and sitemap behavior with search-engine testing tools.
6. Live production comparison after an explicitly approved deployment.
7. Legal review of the Privacy Policy and Terms of Service for the operator's actual jurisdiction and third-party arrangements.

## 8. Production and AdSense safety

- `main` remains unchanged.
- The branch is not merged.
- Cloudflare Pages deployment has not been triggered by this work.
- Existing affiliate links have not been broadly removed or expanded in this pass. Their presence in source code does not establish that they are approved for AdSense.
- Do not merge or deploy this branch until browser QA is complete and the current AdSense/affiliate strategy has been reviewed.

## 9. Next work

The next remediation pass should focus on browser-based tests, remaining thin-content and metadata gaps, source-backed factual claims on financial pages, and a final AdSense readiness review. Any further code changes should remain on the remediation branch until verified.
