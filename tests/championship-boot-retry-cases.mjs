// The page's own boot script (no module graph). When the game's files do not arrive, the page loads
// itself once more before it asks the player to press 重新載入. Seen on 2026-12-16: an HTTP/3
// connection dropped mid-download and a first-time visitor met 遊戲未能啟動.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** The inline boot script of a page, run against a stand-in page. */
function boot(page, { navigation = [{ type: "navigate" }], throws = false } = {}) {
  const html = fs.readFileSync(path.join(ROOT, page), "utf8");
  const script = html.match(/<script>\s*\/\/ Runs without the module graph\.[\s\S]*?<\/script>/)?.[0].replace(/^<script>|<\/script>$/g, "");
  assert.ok(script, `${page}: boot script not found`);
  const node = () => ({ textContent: "", hidden: false, disabled: false, listeners: {}, addEventListener(type, fn) { this.listeners[type] = fn; } });
  const nodes = {}, windowListeners = {}, state = { reloads: 0, module: null, timers: new Set() };
  const documentElement = { lang: "zh-Hant", dataset: {} };
  const context = vm.createContext({
    document: { documentElement, getElementById: id => (nodes[id] ??= node()), querySelector: id => (nodes[id] ??= node()),
      createElement: () => (state.module = node()), body: { appendChild() {} } },
    window: { location: { protocol: "https:", reload() { state.reloads++; } },
      addEventListener(type, fn) { (windowListeners[type] ??= []).push(fn); }, removeEventListener(type, fn) { windowListeners[type] = (windowListeners[type] ?? []).filter(item => item !== fn); } },
    performance: { getEntriesByType(kind) { if (throws) throw new Error("unsupported"); return kind === "navigation" ? navigation : []; } },
    setTimeout: () => { const id = Symbol("timer"); state.timers.add(id); return id; }, clearTimeout: id => state.timers.delete(id),
  });
  vm.runInContext(script, context);
  return { state, nodes, documentElement, fire: type => (windowListeners[type] ?? []).forEach(fn => fn()) };
}

for (const page of ["championship.html"]) {
  test(`${page}: files that did not arrive are loaded once more without asking`, () => {
    const page1 = boot(page);
    assert.equal(page1.documentElement.dataset.bootState, "loading");
    page1.nodes["cm-boot-retry"].hidden = true;
    page1.state.module.listeners.error();
    assert.equal(page1.state.reloads, 1);
    assert.equal(page1.nodes["cm-boot-retry"].hidden, true, "no reload key yet");
    assert.equal(page1.documentElement.dataset.bootState, "loading");
  });

  test(`${page}: a second failure, on the reload, shows the message and the reload key`, () => {
    const page2 = boot(page, { navigation: [{ type: "reload" }] });
    page2.nodes["cm-boot-retry"].hidden = true;
    page2.state.module.listeners.error();
    assert.equal(page2.state.reloads, 0, "never a loop");
    assert.equal(page2.documentElement.dataset.bootState, "error");
    assert.equal(page2.nodes["cm-boot-retry"].hidden, false);
    assert.match(page2.nodes["cm-boot-message"].textContent, /遊戲未能啟動/);
  });

  test(`${page}: a browser that cannot tell a reload never reloads by itself`, () => {
    for (const options of [{ navigation: [] }, { throws: true }]) {
      const old = boot(page, options);
      old.state.module.listeners.error();
      assert.equal(old.state.reloads, 0);
      assert.equal(old.documentElement.dataset.bootState, "error");
    }
  });

  test(`${page}: an error thrown by the running game is not retried, and nothing happens once the game is up`, () => {
    const thrown = boot(page);
    thrown.fire("error");
    assert.equal(thrown.state.reloads, 0);
    assert.equal(thrown.documentElement.dataset.bootState, "error");
    const up = boot(page);
    up.fire("championship:ready");
    up.state.module.listeners.error();
    assert.equal(up.state.reloads, 0);
    assert.equal(up.documentElement.dataset.bootState, "ready");
  });
}
