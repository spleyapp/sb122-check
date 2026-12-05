#!/usr/bin/env node
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * sb122-check — Zero-Dependency California SB 122 (Effective Jan 1, 2027) SaaS & AI Tax CLI
 *
 * Usage:
 *   npx -y github:spleyapp/sb122-check --demo
 *   npx -y github:spleyapp/sb122-check --ca-sales 650000 --mix saas:60,iaas:40 --rate 9.25 [--resale 10] [--physical] [--json]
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

export function computeSb122({
  caSales = 650_000,
  mix = { saas: 50, ai: 20, dl: 5, iaas: 15, dev: 10, games: 0 },
  ratePct = 9.25,
  resalePct = 10,
  physical = false,
  maxBuyer = 0,
} = {}) {
  const sum = Object.values(mix).reduce((a, b) => a + b, 0) || 100;
  const rate = Math.min(11.5, Math.max(7.25, Number(ratePct))) / 100;
  const resale = Math.min(100, Math.max(0, Number(resalePct))) / 100;

  let taxableRev = 0;
  let exemptRev = 0;
  const breakdown = [];

  for (const [key, rule] of Object.entries(SKU_RULES)) {
    const pct = ((mix[key] || 0) / sum) * 100;
    if (pct <= 0) continue;
    const rev = r2(caSales * (pct / 100));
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

  const nexusTriggered = Boolean(physical) || caSales >= NEXUS_USD;
  const bundledTaxUsd = r2(caSales * (1 - resale) * rate);
  const splitTaxUsd = r2(taxableRev * (1 - resale) * rate);
  const splitSavingsUsd = r2(Math.max(0, bundledTaxUsd - splitTaxUsd));
  const auditRiskUsd = nexusTriggered ? r2(splitTaxUsd * 1.15) : 0;
  const daysToJan1 = Math.max(0, Math.ceil((new Date("2027-01-01T00:00:00Z").getTime() - Date.now()) / 86_400_000));

  return {
    effectiveDate: "2027-01-01",
    daysToJan1,
    caAnnualSalesUsd: r2(caSales),
    caDistrictRatePct: r2(rate * 100),
    nexusThresholdUsd: NEXUS_USD,
    nexusTriggered,
    physicalPresence: Boolean(physical),
    highVolume5mRuleApplies: maxBuyer > HIGH_VOL_CAP_USD,
    taxableRevenueUsd: r2(taxableRev),
    exemptRevenueUsd: r2(exemptRev),
    bundledAnnualTaxUsd: bundledTaxUsd,
    splitAnnualTaxUsd: splitTaxUsd,
    annualTaxSavedBySplittingUsd: splitSavingsUsd,
    uncollectedAuditRiskUsd: auditRiskUsd,
    breakdown,
    links: {
      interactiveCalculatorAndKit: LIVE_URL,
      morSwitchboard: MORSWITCH_URL,
      x402Endpoint: `${LIVE_URL}/api/x402/sb122-check`,
    },
    disclaimer: "Informational tax readiness estimator & billing code toolkit; not licensed CPA/legal advice.",
  };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    console.log(`sb122-check — California SB 122 (Jan 1, 2027) SaaS & AI Tax CLI
Usage:
  sb122-check --demo
  sb122-check --ca-sales 650000 --mix saas:60,iaas:40 [--rate 9.25] [--resale 10] [--physical] [--max-buyer 0] [--json]
Mix keys: saas, ai, dl, iaas, dev, games
Interactive Calculator & $49 Stripe txcd Kit: ${LIVE_URL}`);
    return;
  }

  const get = (flag, def) => {
    const i = args.indexOf(flag);
    return i >= 0 && args[i + 1] ? args[i + 1] : def;
  };

  const isDemo = args.includes("--demo") || args.length === 0;
  const result = computeSb122({
    caSales: isDemo ? 750_000 : Number(get("--ca-sales", 650_000)),
    mix: isDemo ? parseMix("saas:45,ai:25,iaas:20,dev:10") : parseMix(get("--mix", "")),
    ratePct: Number(get("--rate", 9.25)),
    resalePct: Number(get("--resale", 10)),
    physical: args.includes("--physical"),
    maxBuyer: Number(get("--max-buyer", 0)),
  });

  if (args.includes("--json")) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  console.log(`\n=== California SB 122 Readiness Check (${result.daysToJan1} days to Jan 1, 2027) ===`);
  console.log(`CA Annual Sales:        $${result.caAnnualSalesUsd.toLocaleString()} (Economic Nexus: $500,000)`);
  console.log(`Nexus Status:           ${result.nexusTriggered ? "🚨 NEXUS TRIGGERED — Must collect or offload to MoR" : "✅ Below $500k remote nexus"}`);
  if (result.highVolume5mRuleApplies) {
    console.log(`$5M Buyer Rule:         ⚠️  Single CA buyer >$5M — collect Direct Pay Permit`);
  }
  console.log(`If Bundled (100% tax):  $${result.bundledAnnualTaxUsd.toLocaleString()}/yr`);
  console.log(`With Clean SKU Split:   $${result.splitAnnualTaxUsd.toLocaleString()}/yr`);
  console.log(`Legal Savings / Yr:     $${result.annualTaxSavedBySplittingUsd.toLocaleString()}/yr saved by unbundling exempt IaaS/services`);
  console.log(`Uncollected Audit Risk: $${result.uncollectedAuditRiskUsd.toLocaleString()}/yr (+15% est. CDTFA penalty/interest)\n`);
  console.log(`Stripe Product Tax Code (txcd_*) Mapping:`);
  for (const row of result.breakdown) {
    console.log(
      `  - ${row.label.padEnd(34)} ${String(row.pct + "%").padStart(5)} | ${row.taxable ? "TAXABLE" : "EXEMPT "} | ${row.stripeTaxCode} | Est Tax: $${row.estimatedTaxUsd.toLocaleString()}`
    );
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
