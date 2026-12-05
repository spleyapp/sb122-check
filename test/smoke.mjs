import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = dirname(fileURLToPath(import.meta.url));
const BIN = resolve(DIR, "../bin/sb122-check.mjs");

console.log("=== sb122-check CLI Smoke Test ===");
const out1 = JSON.parse(execSync(`node "${BIN}" --ca-sales 1000000 --mix saas:50,iaas:50 --rate 10 --resale 0 --json`, { encoding: "utf8" }));
assert.equal(out1.nexusTriggered, true);
assert.equal(out1.bundledAnnualTaxUsd, 100000);
assert.equal(out1.splitAnnualTaxUsd, 50000);
assert.equal(out1.annualTaxSavedBySplittingUsd, 50000);
console.log("✅ Exact bundled ($100k) vs split ($50k) = $50k saved PASS");

const out2 = JSON.parse(execSync(`node "${BIN}" --demo --json`, { encoding: "utf8" }));
assert.equal(out2.nexusTriggered, true);
assert.ok(out2.links.interactiveCalculatorAndKit === "https://sb122ready.netlify.app");
console.log(`✅ --demo JSON PASS (saved $${out2.annualTaxSavedBySplittingUsd}/yr)`);

const humanOut = execSync(`node "${BIN}" --demo`, { encoding: "utf8" });
assert.ok(humanOut.includes("https://sb122ready.netlify.app") && humanOut.includes("https://morswitch.netlify.app"));
console.log("✅ Human CLI output PASS");
console.log("🎉 ALL sb122-check SMOKE TESTS PASSED!");
