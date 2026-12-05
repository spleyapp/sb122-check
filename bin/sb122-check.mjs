#!/usr/bin/env node
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * sb122-check v1.1.0 — Zero-Dependency California SB 122 (Effective Jan 1, 2027) SaaS & AI Tax CLI
 *
 * Usage:
 *   npx -y github:spleyapp/sb122-check --demo
 *   npx -y github:spleyapp/sb122-check --ca-sales=220000 --marketplace-ca-revenue=310000 --mix=saas:60,iaas:40 --rate=9.25 [--resale=10] [--physical] [--json]
 */

const LIVE_URL = "https://sb122ready.netlify.app";
const MORSWITCH_URL = "https://morswitch.netlify.app";
const NEXUS_USD = 500_000;
const HIGH_VOL_CAP_USD = 5_000_000;

const SKU_RULES = {
  saas: { label: "SaaS Seats / Subscriptions", taxable: true, txcd: "txcd_10103001" },
  ai: { label: "AI API / Token Credits", taxable: true, txcd: "txcd_10103001" },
  dl: { label: "Downloaded Desktop / CLI Software", taxable: true, txcd: "txcd_10202003" },
  iaas: { label: "IaaS / PaaS Compute & Hosting", taxable: false, txcd: "txcd_10010001" },
  dev: { label: "Custom Dev / Prof Services", taxable: false, txcd: "txcd_10701300" },
  games: { label: "Video Games / Digital Media", taxable: false, txcd: "txcd_10201000" },
};

const STRIPE_VERIFICATION_CHECKLIST = [
  {
    step: 1,
    key: "product_tax_code_inheritance",
    title: "Update Product.tax_code on every live Stripe Product (not just new Prices)",
    detail:
      "Existing recurring subscriptions inherit taxability from Product.tax_code. Split taxable SaaS/AI (txcd_10103001) and downloads (txcd_10202003) onto separate Products from exempt IaaS (txcd_10010001), custom dev (txcd_10701300), or games (txcd_10201000).",
  },
  {
    step: 2,
    key: "active_ca_registration",
    title: "Enable active California registration in Stripe Tax (Dashboard -> Tax -> Registrations)",
    detail:
      "Stripe Tax returns $0.00 in California even with valid txcd_* codes until an active CA CDTFA registration is enabled for the relevant effective date.",
  },
  {
    step: 3,
    key: "invoices_create_preview",
    title: "Verify rendered invoices with stripe.invoices.createPreview() before Jan 1, 2027",
    detail:
      "Preview real existing CA customer subscriptions (e.g. 94107 / 90210 billing address) via stripe.invoices.createPreview() to confirm taxable SaaS/AI lines collect 8.5%-10.75% while separately-stated exempt IaaS/service lines stay $0.00.",
  },
];

function r2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function parseMix(raw) {
  const out = { saas: 0, ai: 0, dl: 0, iaas: 0, dev: 0, games: 0 };
  if (!raw) return { saas: 50, ai: 20, dl: 5, iaas: 15, dev: 10, games: 0 };
  for (const part of String(raw).split(",")) {
    const [k, v] = part.split(":").map((s) => s.trim().toLowerCase());
    if (k in out && Number.isFinite(Number(v))) out[k] = Math.max(0, Number(v));
  }
  const sum = Object.values(out).reduce((a, b) => a + b, 0);
  if (sum <= 0) return { saas: 60, ai: 0, dl: 0, iaas: 40, dev: 0, games: 0 };
  return out;
}

/**
 * Parse both `--flag=value` and `--flag value` CLI styles cleanly.
 */
function getFlagValue(args, names, def) {
  const flagList = Array.isArray(names) ? names : [names];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    for (const flag of flagList) {
      if (arg === flag && args[i + 1] !== undefined && !args[i + 1].startsWith("--")) {
        return args[i + 1];
      }
      if (arg.startsWith(`${flag}=`)) {
        return arg.slice(flag.length + 1);
      }
    }
  }
  return def;
}

export function computeSb122({
  caSales = 650_000,
  marketplaceCaRevenue = 0,
  mix = { saas: 50, ai: 20, dl: 5, iaas: 15, dev: 10, games: 0 },
  ratePct = 9.25,
  resalePct = 10,
  physical = false,
  maxBuyer = 0,
} = {}) {
  const directCaSales = Math.max(0, Number(caSales) || 0);
  const marketplaceCaSales = Math.max(0, Number(marketplaceCaRevenue) || 0);
  const totalCaNexusRevenue = r2(directCaSales + marketplaceCaSales);

  const sum = Object.values(mix).reduce((a, b) => a + b, 0) || 100;
  const rate = Math.min(11.5, Math.max(7.25, Number(ratePct))) / 100;
  const resale = Math.min(100, Math.max(0, Number(resalePct))) / 100;

  let taxableRev = 0;
  let exemptRev = 0;
  const breakdown = [];

  // Direct collection math applies ONLY to direct-billed CA revenue
  // (marketplace-facilitated CA sales are collected/remitted by the marketplace facilitator,
  //  but still count toward California's $500k current/prior-year economic nexus threshold!)
  for (const [key, rule] of Object.entries(SKU_RULES)) {
    const pct = ((mix[key] || 0) / sum) * 100;
    if (pct <= 0) continue;
    const rev = r2(directCaSales * (pct / 100));
    if (rule.taxable) taxableRev += rev;
    else exemptRev += rev;
    breakdown.push({
      key,
      label: rule.label,
      pct: r2(pct),
      revenueUsd: rev,
      taxable: rule.taxable,
      stripeTaxCode: rule.txcd,
      estimatedTaxUsd: rule.taxable ? r2(rev * (1 - resale) * rate) : 0,
    });
  }

  const nexusTriggered = Boolean(physical) || totalCaNexusRevenue >= NEXUS_USD;
  const nexusTriggeredByMarketplace =
    !Boolean(physical) && directCaSales < NEXUS_USD && totalCaNexusRevenue >= NEXUS_USD;

  const bundledTaxUsd = r2(directCaSales * (1 - resale) * rate);
  const splitTaxUsd = r2(taxableRev * (1 - resale) * rate);
  const splitSavingsUsd = r2(Math.max(0, bundledTaxUsd - splitTaxUsd));
  const auditRiskUsd = nexusTriggered ? r2(splitTaxUsd * 1.15) : 0;
  const daysToJan1 = Math.max(
    0,
    Math.ceil((new Date("2027-01-01T00:00:00Z").getTime() - Date.now()) / 86_400_000)
  );

  return {
    version: "1.1.0",
    effectiveDate: "2027-01-01",
    daysToJan1,
    caAnnualSalesUsd: r2(directCaSales),
    directCaSalesUsd: r2(directCaSales),
    marketplaceCaRevenueUsd: r2(marketplaceCaSales),
    totalCaNexusRevenueUsd: totalCaNexusRevenue,
    caDistrictRatePct: r2(rate * 100),
    nexusThresholdUsd: NEXUS_USD,
    nexusTriggered,
    nexusTriggeredByMarketplace,
    physicalPresence: Boolean(physical),
    highVolume5mRuleApplies: maxBuyer > HIGH_VOL_CAP_USD,
    collectionSeparation: {
      directCollectionBaseUsd: r2(directCaSales),
      marketplaceFacilitatorCollectedUsd: r2(marketplaceCaSales),
      note:
        marketplaceCaSales > 0
          ? "Marketplace-facilitated CA sales (AWS/Apple/Shopify/etc.) count toward California's $500k current/prior-year economic nexus threshold, while direct tax collection applies only to your direct-billed CA invoices (keep marketplace facilitator statements on file)."
          : "All entered CA revenue is direct-billed (no marketplace-facilitated CA revenue specified).",
    },
    taxableRevenueUsd: r2(taxableRev),
    exemptRevenueUsd: r2(exemptRev),
    bundledAnnualTaxUsd: bundledTaxUsd,
    splitAnnualTaxUsd: splitTaxUsd,
    annualTaxSavedBySplittingUsd: splitSavingsUsd,
    uncollectedAuditRiskUsd: auditRiskUsd,
    breakdown,
    stripeVerificationChecklist: STRIPE_VERIFICATION_CHECKLIST,
    links: {
      interactiveCalculatorAndKit: LIVE_URL,
      morSwitchboard: MORSWITCH_URL,
      x402Endpoint: `${LIVE_URL}/api/x402/sb122-check`,
    },
    disclaimer:
      "Informational tax readiness estimator & billing code toolkit; not licensed CPA/legal advice.",
  };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    console.log(`sb122-check v1.1.0 — California SB 122 (Jan 1, 2027) SaaS & AI Tax CLI
Usage:
  sb122-check --demo
  sb122-check --ca-sales=650000 [--marketplace-ca-revenue=0] --mix=saas:60,iaas:40 [--rate=9.25] [--resale=10] [--physical] [--max-buyer=0] [--json]

Flags (both --flag=val and --flag val supported):
  --ca-sales                Direct-billed annual California revenue (USD)
  --marketplace-ca-revenue  Marketplace-facilitated CA revenue (AWS/Shopify/Apple, USD) —
                            counted toward the $500k CA current/prior-year nexus test,
                            separated from your direct tax-collection base
  --mix                     Comma-separated SKU weights: saas, ai, dl, iaas, dev, games
  --rate                    Estimated CA district tax rate % (default: 9.25)
  --resale                  Verified B2B CDTFA-230 resale-exempt share % (default: 10)
  --physical                Flag if you have CA employees, office, or inventory
  --max-buyer               Largest single CA buyer spend (checks $5M Direct Pay rule)
  --json                    Emit machine-readable JSON

Interactive Calculator & $49/$149 Stripe txcd Kit: ${LIVE_URL}`);
    return;
  }

  const isDemo = args.includes("--demo") || args.length === 0;
  const result = computeSb122({
    caSales: isDemo ? 750_000 : Number(getFlagValue(args, "--ca-sales", 650_000)),
    marketplaceCaRevenue: isDemo
      ? Number(getFlagValue(args, ["--marketplace-ca-revenue", "--marketplace-sales"], 0))
      : Number(getFlagValue(args, ["--marketplace-ca-revenue", "--marketplace-sales"], 0)),
    mix: isDemo
      ? parseMix("saas:45,ai:25,iaas:20,dev:10")
      : parseMix(getFlagValue(args, "--mix", "")),
    ratePct: Number(getFlagValue(args, "--rate", 9.25)),
    resalePct: Number(getFlagValue(args, "--resale", 10)),
    physical: args.includes("--physical"),
    maxBuyer: Number(getFlagValue(args, "--max-buyer", 0)),
  });

  if (args.includes("--json")) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  console.log(`\n=== California SB 122 Readiness Check v1.1.0 (${result.daysToJan1} days to Jan 1, 2027) ===`);
  console.log(`Direct CA Sales:        $${result.directCaSalesUsd.toLocaleString()} (you collect/remit on taxable SKUs)`);
  if (result.marketplaceCaRevenueUsd > 0) {
    console.log(
      `Marketplace CA Sales:   $${result.marketplaceCaRevenueUsd.toLocaleString()} (counts toward $500k nexus; facilitator collects)`
    );
    console.log(
      `Total CA Nexus Sales:   $${result.totalCaNexusRevenueUsd.toLocaleString()} (Current/Prior-Year Economic Nexus: $500,000)`
    );
  } else {
    console.log(`Economic Nexus Test:    $${result.totalCaNexusRevenueUsd.toLocaleString()} vs $500,000 threshold (current/prior year)`);
  }

  if (result.nexusTriggeredByMarketplace) {
    console.log(
      `Nexus Status:           🚨 NEXUS TRIGGERED BY MARKETPLACE SALES — Direct sales ($${result.directCaSalesUsd.toLocaleString()}) + Marketplace ($${result.marketplaceCaRevenueUsd.toLocaleString()}) >= $500k; you MUST collect on direct CA invoices!`
    );
  } else {
    console.log(
      `Nexus Status:           ${result.nexusTriggered ? "🚨 NEXUS TRIGGERED — Must collect on direct CA sales or offload to MoR" : "✅ Below $500k remote nexus (verify prior-year CA + marketplace total too)"}`
    );
  }

  if (result.highVolume5mRuleApplies) {
    console.log(`$5M Buyer Rule:         ⚠️  Single CA buyer >$5M — collect Direct Pay Permit`);
  }

  console.log(`\nDirect-Billed CA Tax Impact ($${result.directCaSalesUsd.toLocaleString()} direct base @ ${result.caDistrictRatePct}%):`);
  console.log(`  If Bundled (100% tax):  $${result.bundledAnnualTaxUsd.toLocaleString()}/yr`);
  console.log(`  With Clean SKU Split:   $${result.splitAnnualTaxUsd.toLocaleString()}/yr`);
  console.log(`  Legal Savings / Yr:     $${result.annualTaxSavedBySplittingUsd.toLocaleString()}/yr saved by unbundling exempt IaaS/services`);
  console.log(`  Uncollected Audit Risk: $${result.uncollectedAuditRiskUsd.toLocaleString()}/yr (+15% est. CDTFA penalty/interest)\n`);

  console.log(`Stripe Product Tax Code (txcd_*) Mapping (Direct Base):`);
  for (const row of result.breakdown) {
    console.log(
      `  - ${row.label.padEnd(34)} ${String(row.pct + "%").padStart(5)} | ${row.taxable ? "TAXABLE" : "EXEMPT "} | ${row.stripeTaxCode} | Est Tax: $${row.estimatedTaxUsd.toLocaleString()}`
    );
  }

  console.log(`\n3-Point Stripe Pre-Jan-1 Verification Checklist:`);
  for (const item of result.stripeVerificationChecklist) {
    console.log(`  [${item.step}] ${item.title}`);
    console.log(`      ${item.detail}`);
  }

  console.log(`\n→ Full Interactive Calculator & $49/$149 Stripe txcd/CDTFA-230 Kit: ${LIVE_URL}`);
  console.log(`→ Offload CA Tax Entirely to a Merchant of Record:                 ${MORSWITCH_URL}`);
  console.log(`Note: ${result.disclaimer}\n`);
}

const isDirectRun = (() => {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return /(?:^|[/\\])sb122-check(?:\.mjs)?$/.test(process.argv[1]);
  }
})();

if (isDirectRun) {
  main();
}
