# Lihayo Tools — Phase 2 Audit & Remediation Report

Date: 2026-11-30  
Scope: First remediation batch based on static source inspection of the public website repository.

## Executive summary

A first batch of source-level defects has been corrected on a separate Git branch. The default `main` branch has not been changed and no production deployment has been triggered.

## Changes made

| File | Finding | Remediation |
|---|---|---|
| `25000-loan-calculator/index.html` | Calculator UI had no working calculation logic | Added live payment calculation, input validation, amortization rows, and chart fallback |
| `30000-loan-calculator/index.html` | Calculator UI had no working calculation logic | Added live payment calculation, input validation, amortization rows, and chart fallback |
| `50000-loan-calculator/index.html` | Calculator UI had no working calculation logic | Added live payment calculation, input validation, amortization rows, and chart fallback |
| `100000-loan-calculator/index.html` | Calculator UI had no working calculation logic | Added live payment calculation, input validation, amortization rows, and chart fallback |
| `boat-loan-calculator/index.html` | File ended mid-HTML and had no calculation implementation | Rebuilt as a complete responsive page; added down-payment/trade-in handling, amortized payments, validation, and optional chart |
| `word-counter/index.html` | Corrupted sentence punctuation regex could prevent the entire script from parsing | Replaced damaged regex patterns with valid Unicode-aware word and sentence matching |
| `apr-calculator/index.html` | Newton-Raphson solver could fail or return invalid values; copy implied fee-inclusive APR | Replaced solver with bounded bisection; handles zero-rate and unpayable-payment cases; clarified that fees are excluded |
| `auto-loan-calculator/index.html` | FAQ referred to trade-in but UI/formula did not support it; validation was incomplete | Added trade-in input and included it in principal; added range and over-financing validation |
| `bmi-pro/index.html` | Category threshold was evaluated after rounding BMI to one decimal place | Category and marker now use unrounded BMI; only the displayed value is rounded |
| `date-calculator/index.html` | Day offset accepted decimal values although the control represents whole days | Enforced finite non-negative integer day offsets |

## Calculation behavior covered in the new code

- Standard fixed-rate amortization formula.
- Explicit zero-interest handling.
- Final payment capped at the remaining balance plus interest.
- Input checks for empty, negative, non-finite, or out-of-range values.
- Loan schedules are generated independently of the optional chart library.
- Boat and auto principal amounts account for down payment and trade-in value.

## Verification performed

- Re-fetched all 10 modified files from the remediation branch.
- Confirmed the four loan pages contain the expected result/table elements and calculation scripts.
- Confirmed the Boat Loan page now has complete closing HTML and a calculation script.
- Confirmed the corrupted Word Counter punctuation pattern is no longer present; replacement Unicode regular expressions were constructed successfully in the JavaScript runtime.
- Confirmed the APR solver no longer uses the previous Newton-Raphson implementation.
- Confirmed the Auto Loan page contains the new trade-in input and calculation code.

## Not yet verified

This is not a full browser QA sign-off. The following still require browser/device testing:

1. Actual desktop and mobile rendering and interaction.
2. Live Chart.js loading/failure behavior in a real browser.
3. Full input edge-case testing on every affected page.
4. Cross-browser checks (Chrome, Safari, Firefox, Edge).
5. Screen-reader and keyboard accessibility review.
6. Live production URL comparison after an approved deployment.

## Production and review status

- Branch: `fix/phase2-calculator-reliability-2026-11-30`
- `main`: unchanged by this remediation batch.
- Production deployment: not triggered.
- AdSense/affiliate modules: not broadly changed; existing affiliate placement is not a statement that it has been approved for AdSense.
- Further repository-wide audit items remain, including encoding/mojibake cleanup, sitemap and tool-directory consistency, privacy wording/localStorage disclosures, thin tool pages, and remaining formula/content checks.

## Recommendation

Review the pull request and complete browser QA before merging. Do not merge or deploy this batch until the affected calculator pages have been tested and the AdSense/affiliate placement decision has been made.
