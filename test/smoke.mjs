import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = dirname(fileURLToPath(import.meta.url));
const BIN = resolve(DIR, "../bin/sb122-check.mjs");

console.log("=== sb122-check v1.1.0 CLI Smoke Test ===");

// 1. Direct-only bundled vs split ($1M 50/50 @ 10% -> $100k bundled vs $50k split = $50k saved)
const out1 = JSON.parse(
  execSync(`node "${BIN}" --ca-sales 1000000 --mix saas:50,iaas:50 --rate 10 --resale 0 --json`, {
    encoding: "utf8",
  })
);
assert.equal(out1.version, "1.1.0");
assert.equal(out1.nexusTriggered, true);
assert.equal(out1.nexusTriggeredByMarketplace, false);
assert.equal(out1.bundledAnnualTaxUsd, 100000);
assert.equal(out1.splitAnnualTaxUsd, 50000);
assert.equal(out1.annualTaxSavedBySplittingUsd, 50000);
assert.equal(out1.stripeVerificationChecklist.length, 3);
console.log("✅ Direct bundled ($100k) vs split ($50k) = $50k saved PASS");

// 2. Marketplace-triggered nexus trap (--flag=val syntax):
//    $220k direct + $310k marketplace = $530k >= $500k -> NEXUS TRIGGERED!
//    Direct collection base MUST remain $220k (not $530k -> no double-remittance!)
const out2 = JSON.parse(
  execSync(
    `node "${BIN}" --ca-sales=220000 --marketplace-ca-revenue=310000 --mix=saas:60,iaas:40 --rate=10 --resale=0 --json`,
    { encoding: "utf8" }
  )
);
assert.equal(out2.directCaSalesUsd, 220000);
assert.equal(out2.marketplaceCaRevenueUsd, 310000);
assert.equal(out2.totalCaNexusRevenueUsd, 530000);
assert.equal(out2.nexusTriggered, true);
assert.equal(out2.nexusTriggeredByMarketplace, true);
assert.equal(out2.bundledAnnualTaxUsd, 22000);
assert.equal(out2.splitAnnualTaxUsd, 13200);
assert.equal(out2.annualTaxSavedBySplittingUsd, 8800);
assert.equal(out2.collectionSeparation.directCollectionBaseUsd, 220000);
assert.equal(out2.collectionSeparation.marketplaceFacilitatorCollectedUsd, 310000);
console.log("✅ Marketplace-triggered $500k nexus + direct/facilitator separation PASS");

// 3. Below threshold with marketplace ($150k direct + $200k marketplace = $350k < $500k)
const out3 = JSON.parse(
  execSync(`node "${BIN}" --ca-sales=150000 --marketplace-ca-revenue=200000 --json`, {
    encoding: "utf8",
  })
);
assert.equal(out3.nexusTriggered, false);
assert.equal(out3.uncollectedAuditRiskUsd, 0);
console.log("✅ Sub-$500k combined nexus PASS");

// 4. Demo JSON + Human output + 3-point Stripe verification checklist assertions
const outDemo = JSON.parse(execSync(`node "${BIN}" --demo --json`, { encoding: "utf8" }));
assert.equal(outDemo.nexusTriggered, true);
assert.equal(outDemo.links.interactiveCalculatorAndKit, "https://sb122ready.netlify.app");

const humanOut = execSync(
  `node "${BIN}" --ca-sales=220000 --marketplace-ca-revenue=310000 --mix=saas:60,iaas:40`,
  { encoding: "utf8" }
);
assert.ok(humanOut.includes("NEXUS TRIGGERED BY MARKETPLACE SALES"));
assert.ok(humanOut.includes("Product.tax_code"));
assert.ok(humanOut.includes("Dashboard -> Tax -> Registrations"));
assert.ok(humanOut.includes("stripe.invoices.createPreview()"));
assert.ok(humanOut.includes("https://sb122ready.netlify.app"));
assert.ok(humanOut.includes("https://morswitch.netlify.app"));
console.log("✅ Human CLI output + 3-point Stripe verification checklist PASS");
console.log("🎉 ALL sb122-check v1.1.0 SMOKE TESTS PASSED!");
