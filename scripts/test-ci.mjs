import fs from "node:fs";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { HEAVY_TESTS, heavyDecision } from "./lib/ci-heavy-selection.mjs";
const scope = JSON.parse(fs.readFileSync("tests/ci-test-scope.v1.json", "utf8"));
const actual = fs.readdirSync("tests").filter(name => name.endsWith(".mjs")).map(name => `tests/${name}`).sort();
const classified = [...scope.portable, ...Object.keys(scope.localReference)].sort();
assert.equal(new Set(classified).size, classified.length, "Duplicate CI scope classification");
assert.deepEqual(classified, actual, "Every test file must have an explicit CI/local-reference classification");
assert.ok(Object.values(scope.localReference).every(reason => typeof reason === "string" && reason.length > 20));
console.log(`Portable test modules: ${scope.portable.length}; local-reference modules: ${Object.keys(scope.localReference).length}`);
for (const [file, reason] of Object.entries(scope.localReference)) console.log(`LOCAL REFERENCE: ${file}: ${reason}`);
assert.ok(HEAVY_TESTS.every(file => scope.portable.includes(file)), "A heavy test is missing from the CI scope");
// Only the hosted check sets CI_CHANGED_FROM; run by hand, every test runs.
let selected = scope.portable;
if (process.env.CI_CHANGED_FROM) {
  const diff = spawnSync("git", ["diff", "--name-only", "--no-renames", "-z", process.env.CI_CHANGED_FROM, "HEAD"], { encoding: "utf8", maxBuffer: 1 << 28 });
  const { run, reason } = heavyDecision(diff.status === 0 ? diff.stdout.split("\0").filter(Boolean) : null);
  if (!run) selected = scope.portable.filter(file => !HEAVY_TESTS.includes(file));
  console.log(`Boss fight simulations: ${run ? "RUN" : "SKIPPED"}, ${reason}`);
}
const result = spawnSync(process.execPath, ["--test", "--test-concurrency=2", ...selected], { stdio: "inherit" });
if (result.error) throw result.error;
process.exit(result.status ?? 1);
