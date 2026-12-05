# sb122-check — California SB 122 (Jan 1, 2027) SaaS & AI Tax CLI

<!-- SPLEY-HERO-START -->
[![SB122Ready — California SB 122 Jan 1, 2027 SaaS & AI Tax Split Calculator](./docs/preview.png)](https://sb122ready.netlify.app)

> **Live Calculator & $49/$149 Compliance Kit:** [sb122ready.netlify.app](https://sb122ready.netlify.app) · **Technical Deep Dive:** [California SB 122 Jan 1, 2027: Splitting Taxable SaaS/AI vs Exempt IaaS (DEV.to)](https://dev.to/spleyapp/california-sb-122-takes-effect-jan-1-2027-splitting-taxable-saas-ai-apis-from-exempt-iaas-on-2ca4) · **All 9 Live Spley Tools:** [spleyapp.github.io](https://spleyapp.github.io/)
<!-- SPLEY-HERO-END -->

Zero-dependency Node 20+ CLI calculating **California SB 122** `$500,000` current/prior-year economic nexus (**including `--marketplace-ca-revenue` for AWS/Apple/Shopify Marketplace sales while separating direct vs. facilitator collection!**), **bundled vs. separately-stated SKU invoice tax savings** (taxable SaaS/AI/downloads vs. exempt IaaS/PaaS/custom dev/video games), exact **Stripe Product Tax Codes (`txcd_*`)**, and a **3-point pre-Jan-1 Stripe verification checklist**.

- **Live Interactive Calculator, 15 Guides & $49/$149 Stripe Compliance Kit ZIP:** https://sb122ready.netlify.app
- **Compare Merchant of Record Offload (Zero CDTFA Filings):** https://morswitch.netlify.app
- **PayAI x402 API ($0.02 Base USDC):** `POST https://sb122ready.netlify.app/api/x402/sb122-check`

## Quick Start

```bash
# Instant demo ($750k CA SaaS + AI + IaaS + Custom Dev)
npx -y github:spleyapp/sb122-check --demo

# Marketplace-triggered nexus check ($220k direct Stripe + $310k AWS/Shopify Marketplace = $530k -> NEXUS!)
npx -y github:spleyapp/sb122-check --ca-sales=220000 --marketplace-ca-revenue=310000 --mix=saas:60,iaas:40 --rate=9.25

# JSON output for CI / finance scripts
npx -y github:spleyapp/sb122-check --ca-sales=1000000 --mix=saas:50,iaas:50 --json
```

## What's New in `v1.1.0`
- **`--marketplace-ca-revenue=<usd>`:** Counts marketplace-facilitated CA sales (AWS Marketplace, Shopify App Store, Apple App Store, etc.) toward California's `$500,000` current/prior-year economic nexus threshold while cleanly separating direct-billed vs. facilitator-collected tax bases (no double-remittance!).
- **3-Point Stripe Pre-Jan-1 Verification Checklist:**
  1. **`Product.tax_code` inheritance:** Update `Product.tax_code` on every live Stripe Product so existing recurring subscriptions inherit the right taxable vs. exempt code.
  2. **Active California Registration in Stripe Tax:** Enable CA CDTFA registration under `Dashboard -> Tax -> Registrations` (without it, Stripe Tax outputs `$0.00`).
  3. **`stripe.invoices.createPreview()` check:** Preview rendered invoices for real CA customer billing addresses before Jan 1, 2027 to verify split line-item tax behavior.

## Supported SKU Mix Keys & Stripe `txcd_*` Codes
| Key | Category | CA SB 122 Status | Stripe `txcd_*` |
| :--- | :--- | :--- | :--- |
| `saas` | SaaS Seats / Subscriptions | **Taxable** | `txcd_10103001` |
| `ai` | AI API / Token Subscriptions | **Taxable** | `txcd_10103001` |
| `dl` | Downloaded Desktop / CLI Software | **Taxable** | `txcd_10202003` |
| `iaas` | IaaS / PaaS Compute & Hosting | **Exempt** | `txcd_10010001` |
| `dev` | Custom Software & Consulting | **Exempt** | `txcd_10701300` |
| `games` | Video Games & Digital Media | **Exempt** | `txcd_10201000` |

## Disclaimer
Informational tax readiness estimator & billing code toolkit; **not licensed CPA or legal advice**.
