// Called with the live story director. The runner supplies the stage clock, never wall-clock sleeps.
const assert = require("node:assert/strict");
exports.measure = async (page, key) => {
  const m = await page.evaluate(() => {
    const root = document.querySelector(".cm-vn");
    const panel = root.querySelector(".cm-vn-panel");
    const rect = el => el.getBoundingClientRect().toJSON();
    const box = rect(panel);
    const ui = [...root.querySelectorAll(".cm-vn__box,.cm-vn__plate,.cm-vn-bust")]
      .filter(el => !el.hidden && el.offsetWidth && getComputedStyle(el).visibility !== "hidden");
    const hits = ui.filter(el => {
      const r = rect(el);
      return Math.min(r.right,box.right) > Math.max(r.left,box.left) &&
        Math.min(r.bottom,box.bottom) > Math.max(r.top,box.top);
    }).map(el => el.className);
    return { key:root.dataset.lineKey, id:panel.dataset.key, count:root.querySelectorAll(".cm-vn-panel").length,
      hits, box, ui:ui.map(el=>[el.className,rect(el)]), scene:rect(root.querySelector(".cm-vn-scene")),
      loaded:[...new Map([...panel.querySelectorAll("img")].map(img=>[img.src,img])).values()].map(el=>el.naturalWidth),
      end:panel.dataset.settled, overflow:document.documentElement.scrollWidth - innerWidth,
      viewport:[innerWidth,innerHeight] };
  });
  assert.equal(m.key, key);
  assert.equal(m.id, key);
  assert.equal(m.count, 1);
  assert.deepEqual(m.loaded, [1600,1600]);
  assert.deepEqual(m.hits, [], JSON.stringify(m));
  assert.ok(m.overflow <= 0 && m.box.y >= 0 && m.box.bottom <= m.viewport[1], JSON.stringify(m));
  const portrait = m.viewport[0] < m.viewport[1];
  assert.ok(Math.abs(m.box.width - m.scene.width * (portrait ? .94 : .52)) < 2, JSON.stringify(m));
  if (portrait) assert.ok(m.box.height <= .6 * m.scene.height, key);
  return m;
};
exports.absent = async page => {
  assert.equal(await page.locator(".cm-vn-panel,.cm-vn-props img,[data-vn-panel]").count(), 0);
};
exports.lifecycle = async ({page, start, stop, tick, advance}) => {
  for (const mode of ["skip","quit","auto","rotate","reduce","tap"]) {
    await start("12_27", { reduced:mode === "reduce" });
    await exports.absent(page);
    await advance();
    if (mode === "rotate") await page.setViewportSize({width:844,height:390});
    if (mode === "tap") await page.locator(".cm-vn__box").click();
    if (mode === "reduce" || mode === "tap")
      assert.equal(await page.locator(".cm-vn-panel").getAttribute("data-settled"), "true");
    if (mode === "skip") await page.keyboard.press("Escape");
    else if (mode === "auto") await page.locator('[data-vn-action="auto"]').click();
    else if (mode === "quit") await stop();
    else {
      await tick(1000);
      await exports.measure(page,"NM_CH12_27");
      await advance();
    }
    await tick(3100);
    await exports.absent(page);
    if (mode !== "quit") await stop();
    await exports.absent(page);
    if (mode === "rotate") await page.setViewportSize({width:390,height:844});
  }
};
