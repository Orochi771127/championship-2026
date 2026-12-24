// Owner 2026-12-24: players see "Ver 1.0"; the long build number stays for us (pages-build.json, support mail).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { GAME_VERSION, GAME_VERSION_LABEL } from "../src/championship/gameVersion.js";
import { readSupportMessage, supportMail } from "../server/support-desk/worker.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("the player's version is short and readable", () => {
  assert.match(GAME_VERSION, /^\d+\.\d+$/);
  assert.equal(GAME_VERSION_LABEL, `Ver ${GAME_VERSION}`);
});

test("settings shows it under the categories, and the build file carries it beside the commit", () => {
  const panel = read("src/championship/app/settings/settingsPanel.js");
  const nav = panel.slice(panel.indexOf("function renderNav()"), panel.indexOf("function renderContent()"));
  assert.match(nav, /version\.textContent = GAME_VERSION_LABEL;\s+nav\.append\(version\);/);
  assert.match(read("scripts/lib/web-build-artifact.mjs"), /buildId,commit,version:GAME_VERSION,/);
});

test("a support mail names the version and the built file, uncut", () => {
  assert.match(read("src/championship/app/main.js"), /version: `\$\{GAME_VERSION_LABEL\} \$\{bundleName\(\) \?\? 'source'\}`/);
  const version = `${GAME_VERSION_LABEL} main-ABCDEFGH.js`;
  const message = readSupportMessage({ message: "打不開", kind: "bug", version });
  assert.equal(message.value.version, version);
  assert.ok(supportMail(message.value, { sender: "a@b.test", inbox: "c@d.test" }).text.includes(`版本：${version}`));
});
