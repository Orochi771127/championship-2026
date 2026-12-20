// Use the director in a single Chromium page. Sample while a picture is held and again after stop.
const assert = require("node:assert/strict");
exports.inspect = async (page, id, orientation) => {
  const result = await page.evaluate(() => {
    const shot = document.querySelector(".cm-vn-still");
    const rect = el => el?.getBoundingClientRect().toJSON();
    const actor = shot.querySelector(".cm-vn-actor");
    const images = [...shot.querySelectorAll("img[data-layer]")];
    return { id:shot.dataset.still, files:images.map(el=>el.getAttribute("src")),
      count:document.querySelectorAll(".cm-vn-still").length,
      bytes:images.reduce((n,el)=>n+el.naturalWidth*el.naturalHeight*4,0),
      loaded:images.every(el=>el.complete && el.naturalWidth),
      actor:rect(actor?.querySelector(".cm-vn-actor__body > :first-child")),
      ratio:actor?.dataset.ratio, hand:rect(shot.querySelector('[data-ink="bandage"]')),
      claw:rect(shot.querySelector('[data-layer="claw"]')), tag:rect(shot.querySelector('[data-layer="tag"]')),
      ink:[...shot.querySelectorAll("[data-ink]")].map(el=>[el.dataset.ink,rect(el)]),
      box:rect(document.querySelector(".cm-vn__box")), width:innerWidth, height:innerHeight,
      overflow:document.documentElement.scrollWidth-innerWidth };
  });
  const {files,actor,hand,claw,tag,width,height}=result;
  assert.equal(result.id,id);
  assert.equal(result.count,1);
  assert.ok(result.loaded && files[0].endsWith(id+"-"+orientation+".webp"), files.join(","));
  assert.ok(result.bytes < 20*1024**2);
  assert.ok(result.overflow <= 0);
  if (["cover","stranger"].includes(id)) {
    assert.ok(actor?.width>0 && actor.left>=-1 && actor.right<=width+1 && actor.top>=0 && actor.bottom<=height+1, JSON.stringify(actor));
    if (hand) assert.ok(actor.left >= hand.right || actor.bottom <= hand.top || actor.top >= hand.bottom, "partner covers hand");
    if (claw) assert.ok(claw.right < tag.left && actor.right > claw.right, "claw reached the tag");
  }
  for (const [key,r] of result.ink) assert.ok(r.left>=-1 && r.right<=width+1 && r.top>=0 && r.bottom<=height+1,key);
  return result;
};
exports.clean = async (page, tickers) => {
  assert.equal(tickers,0);
  assert.equal(await page.locator('.cm-vn-still,.cm-vn,img[src*="/stills/events/"]').count(),0);
};
