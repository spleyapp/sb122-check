# sb122-check — California SB 122 (Jan 1, 2027) SaaS & AI Tax CLI

<!-- SPLEY-HERO-START -->
[![SB122Ready — California SB 122 Jan 1, 2027 SaaS & AI Tax Split Calculator](./docs/preview.png)](https://sb122ready.netlify.app)

> **Live Calculator & $49/$149 Compliance Kit:** [sb122ready.netlify.app](https://sb122ready.netlify.app) · **Technical Deep Dive:** [California SB 122 Jan 1, 2027: Splitting Taxable SaaS/AI vs Exempt IaaS (DEV.to)](https://dev.to/spleyapp/california-sb-122-takes-effect-jan-1-2027-splitting-taxable-saas-ai-apis-from-exempt-iaas-on-2ca4) · **All 9 Live Spley Tools:** [spleyapp.github.io](https://spleyapp.github.io/)
<!-- SPLEY-HERO-END -->

Zero-dependency Node 22 CLI calculating **California SB 122** `$500,000` economic nexus, **bundled vs. separately-stated SKU invoice tax savings** (taxable SaaS/AI/downloads vs. exempt IaaS/PaaS/custom dev/video games), and exact **Stripe Product Tax Codes (`txcd_*`)**.

- **Live Interactive Calculator, 15 Guides & $49/$149 Stripe Compliance Kit ZIP:** https://sb122ready.netlify.app
- **Compare Merchant of Record Offload (Zero CDTFA Filings):** https://morswitch.netlify.app
- **PayAI x402 API ($0.02 Base USDC):** `GET https://sb122ready.netlify.app/api/x402/sb122-check`

## Quick Start

```bash
# Instant demo ($750k CA SaaS + AI + IaaS + Custom Dev)
npx -y github:spleyapp/sb122-check --demo

# Custom California revenue & SKU mix
npx -y github:spleyapp/sb122-check --ca-sales 650000 --mix saas:60,iaas:40 --rate 9.25

# JSON output for CI / finance scripts
npx -y github:spleyapp/sb122-check --ca-sales 1000000 --mix saas:50,iaas:50 --json
```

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
