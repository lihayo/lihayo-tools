# Lihayo Tools — AdSense Readiness Audit (Initial Pass)
Date: 2026-12-07
Base commit: 38e3a1960489817a62f4513b4fdfb9cbabfda34a
Branch: audit/adsense-readiness-2026-12-07

## Scope and limitations
This is an initial repository-source audit, not a completed 36-page live-site audit and not an AdSense approval prediction. No production files or Cloudflare settings were changed. Live public pages and Google Search Console/AdSense account state still require verification.

## Confirmed findings from main branch
1. `sitemap.xml` currently lists 22 canonical URLs: homepage, four policy/about/methodology pages, and 17 tools. This is not inherently wrong. Separate amount-specific loan pages present in the repository are not in this sitemap; decide inclusion based on unique user value, not page count.
2. Homepage JSON-LD declares an ItemList of 17 tools and includes a WebSite, Organization, WebApplication, and FAQPage graph. The listed tools correspond to the 17 tool URLs in sitemap.
3. The repository contains amount-specific loan calculator HTML paths, including `10000-loan-calculator/index.html`. These pages are outside the current 22-URL sitemap. They need a content-differentiation review before indexing or promotion. Do not automatically add them to sitemap.
4. `robots.txt` allows general crawling and explicitly references `https://lihayo.com/sitemap.xml`.
5. `llms.txt` lists the main tools and notes the Daily Expense Tracker local-storage behavior and third-party services.
6. `about.html` describes the site's purpose, local processing for supported tools, third-party services, and provides `contact@lihayo.com`.
7. `privacy.html` documents local calculator processing, Daily Expense Tracker local storage, advertising cookies, affiliate links, hosting, and contact details.
8. `terms.html` describes tool scope, local storage, acceptable use, disclaimers, and service limitations.
9. `methodology.html` contains formula-oriented explanatory content and should be cross-checked against each live calculator's actual implementation.
10. Two source files inspected (`qr-code/index.html` and `bmi-pro/index.html`) contain mojibake in CSS comments: `椤堕儴鐣欑櫧`. These comments appear in CSS comments and are not necessarily visible page text, but they indicate an encoding/source hygiene issue worth cleaning only if broader scan finds similar artifacts.

## Priority work queue
- P0: Enumerate every deployable HTML page and compare it with the 36-page audit inventory; test public HTTP status, rendered text, encoding/mojibake, console/runtime errors, and canonical/index directives.
- P1: Compare all amount-specific loan pages and core loan tools for substantive duplication, formula accuracy, assumptions, worked examples, fees excluded, and limitations.
- P1: Verify BMI page's adult-only scope, category thresholds/source, limitations, and that no misleading medical claims appear.
- P1: Cross-check Methodology explanations against the actual JavaScript formulas used by the calculators.
- P2: Review every tool page for distinct purpose, clear instructions, meaningful examples, limitations, FAQ usefulness, and navigation.
- P2: Verify About, Contact, Privacy, Terms and actual contact route against live site behavior.
- P2: Validate sitemap URLs, canonical URLs, robots rules, redirects, noindex directives, and Search Console coverage.

## Important decisions
- Do not add all repository HTML pages to sitemap merely to increase indexed page count.
- Do not bulk-generate filler paragraphs or FAQs. Add only accurate, page-specific guidance.
- Do not remove or consolidate pages until their live traffic, backlinks, and unique value have been reviewed.
- No production deployment, Cloudflare configuration change, or AdSense resubmission is authorized by this audit branch.

## Current release context
The currently accepted Expense Tracker fix is on main at the base commit above. User confirmed Cloudflare production version `b4ade2a1` at 100% traffic and verified add, persistence after refresh, and delete behavior.
