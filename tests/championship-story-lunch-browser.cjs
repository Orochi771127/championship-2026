// Inspect the real director after a line settles, including the end of its slow push.
const assert = require("node:assert/strict");
module.exports = async function lunchFrame(page, key) {
  const result = await page.evaluate(() => {
    const rect = node => node?.getBoundingClientRect().toJSON();
    const q = s => document.querySelector(".cm-vn " + s);
    const cel = s => q(".cm-vn-lunch__" + s);
    const plate = '.cm-vn-scene__plate[data-on="true"] ';
    const image = cel("laugh");
    return {
      width: innerWidth, height: innerHeight,
      src: q(plate + "img")?.getAttribute("src"),
      clip: q(plate + "video")?.getAttribute("src"),
      backdrop: getComputedStyle(q(".cm-vn__stage")).getPropertyValue("--vn-backdrop"),
      snow: rect(q(".cm-vn-window-snow")),
      snowHost: q(".cm-vn-window-snow")?.parentElement.className,
      frame: rect(cel("frame")), table: rect(cel("table")), photo: rect(image), file: image?.currentSrc,
      tray: rect(cel("tray")), partner: rect(q(".cm-vn-lunch__seat .cm-vn-actor__body > :first-child")),
      top: rect(q(".cm-vn__top")).bottom, bottom: rect(q(".cm-vn__box")).top
    };
  });
  const {width, height, top, bottom, photo, src, clip, snow, table} = result;
  const n = Number(key.slice(-2));
  const issues = [];
  const check = (ok, msg) => { if (!ok) issues.push(key + " " + msg); };
  if (n === 13) check(/\/train\./.test(src) && !snow, "A must show the sea");
  if (n >= 16 && n <= 29) check(table?.width >= width && table?.height >= height, "table must cover the windows");
  if (n >= 31 && n <= 48) {
    const landscape = n < 33 ? "snow-train.webp" : "mountains.webp";
    check(src.endsWith("/"+landscape) && result.backdrop.includes(landscape) && !clip, "snowy view lost");
    check(snow?.width && snow.height, "window flakes missing");
    const owner = n <= 32 ? "cm-vn-lunch__windows" : n <= 35 ? "cm-vn-lunch__group" : "cm-vn-scene__plate";
    check(result.snowHost === owner, "flakes not on the current window");
  }
  if (n >= 55) check(/\/icestation\.[a-f0-9]{16}\.webp$/.test(src) && !clip && !snow, "arrival view");
  if (n === 33 || n === 35) {
    const portrait = height > width;
    if (portrait) {
      check(Math.abs(result.frame.top - top) < 1 && Math.abs(result.frame.bottom - bottom) < 1, "frame gap");
      check(result.file.endsWith("laugh-portrait.webp"), "portrait art");
      check(photo.top <= top + 1 && photo.bottom >= bottom - 1 && photo.left <= 1 && photo.right >= width - 1, "empty band");
    } else check(photo.width >= width-1 && photo.height >= height-1 && photo.left <= 1 && photo.top <= 1, "full-bleed landscape");
    // Safe rectangles around Rin, Lava, Subaru and the knight, as fractions of the painted file.
    const faces = portrait ? [[.10,.36,.33,.50],[.30,.44,.47,.54],[.48,.42,.71,.55],[.79,.48,.94,.56]]
      : [[.26,.23,.38,.44],[.40,.33,.49,.50],[.54,.29,.66,.50],[.71,.35,.81,.52]];
    const right = width;
    const dialogue = await page.locator(".cm-vn__box").boundingBox();
    const visible = (l,t,r,b) => l >= -1 && r <= right+1 && t >= (portrait ? top-1 : 0) && b <= (portrait ? bottom+1 : height) && (portrait || !dialogue || r <= dialogue.x || b <= dialogue.y);
    for (const [i,[l,t,r,b]] of faces.entries()) {
      check(visible(photo.x+l*photo.width, photo.y+t*photo.height, photo.x+r*photo.width, photo.y+b*photo.height), "face "+i);
    }
    for (const name of ["tray","partner"]) {
      const r = result[name];
      check(r?.width > 0 && r.height > 0 && visible(r.left,r.top,r.right,r.bottom), name);
    }
  }
  return {...result, key, issues};
};
module.exports.verify = frames => {
  for (const n of [13,16,31,33,35,37,48,56]) assert.ok(frames.some(f => f.key.endsWith("_"+n)), "missing line "+n);
  assert.deepEqual(frames.flatMap(f => f.issues), []);
};


// With the worktree server on 8793, run this file directly for the static version.
// The motion capture runner uses the same assertions at normal speed and after zoom.
async function reducedLunch(page) {
  await page.setViewportSize({width: 375, height: 812});
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("http://127.0.0.1:8793/championship.html", { waitUntil: "domcontentloaded" });
  await page.evaluate(async () => {
    const { createStoryVnDirector } = await import("/src/championship/presentation/story/storyVnDirector.js");
    const { storyVnChapter, storyVnBeats } = await import("/src/championship/data/storyVnCampaign.js");
    const callbacks = new Set();
    const director = createStoryVnDirector({ticker: {
      add: fn => callbacks.add(fn), remove: fn => callbacks.delete(fn)
    }});
    const beats = [...storyVnBeats(storyVnChapter("vn2-c1").beats)];
    // Keep the actual backdrops, inserts, cast and the named lines, taking Rin's branch.
    const play = director.playScene(beats.filter(b =>
      ["bg","enter","write","still"].includes(b.type) ||
      (b.type === "prop" && b.to !== "subaru" && b.to !== "shield") ||
      /^NM_CH08_(13|16|22|29|31|33|35|37|48|56)$/.test(b.key)
    ), {partnerSpecies: 33});
    window.lunchTest = {
      step() { for (const fn of [...callbacks]) fn({deltaMS: 100}); },
      async stop() { director.stop(); await play; return callbacks.size; }
    };
  });
  const frames = [];
  try {
    for (const n of [13,16,22,29,31,33,35,37,48,56]) {
      const key = "NM_CH08_"+n;
      await page.waitForFunction(k => {
        window.lunchTest.step();
        const root = document.querySelector(".cm-vn");
        return root?.dataset.lineKey === k && root.querySelector('.cm-vn__box[data-phase="done"]:not([hidden])');
      }, key, {timeout: 10000});
      const flakes = () => page.locator(".cm-vn-window-snow__flake").evaluateAll(nodes => nodes.map(x => x.style.transform));
      const before = await flakes();
      await page.evaluate(() => { for (let i = 0; i < 12; ++i) window.lunchTest.step(); });
      assert.deepEqual(await flakes(), before, key+" must stay still");
      if (n === 31 || n === 33 || n === 37) assert.equal(before.length, 18);
      frames.push(await module.exports(page, key));
      if (n !== 56) await page.locator(".cm-vn__box").click();
    }
    module.exports.verify(frames);
    return frames;
  } finally {
    assert.equal(await page.evaluate(() => window.lunchTest.stop()), 0);
    assert.equal(await page.locator(".cm-vn-window-snow,.cm-vn-lunch").count(), 0);
  }
}
module.exports.reducedLunch = reducedLunch;
if (require.main === module) {
  (async () => {
    const browser = await require("playwright").chromium.launch();
    try {
      const frames = await reducedLunch(await browser.newPage({isMobile:true, hasTouch:true}));
      console.log("Reduced motion and framing passed for", frames.length, "lines");
    } finally { await browser.close(); }
  })().catch(error => { console.error(error); process.exitCode = 1; });
}
