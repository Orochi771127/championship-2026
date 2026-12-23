// Measures how large each 3v3 move is drawn (dataArenaGroundSizes.js). Paste into the page's console in a RUNNING 3v3 match on a
// loopback address with ?arenaQa=1; it reads pixels only and changes nothing. Then, for a list of ids:
//   stage every id once and wait a second (their pictures load), then: rows.push(await __measure('pb-061'))
// A row = id, reach past the contact, reach before it, thickness on the way, reach behind the caster, event, pictures read.
// A match lasts three minutes: start a new one (and call __relayer again) after about 80 moves.
// Second argument true = the target stands closer, for moves that fall short.
const P = window.__P = await import('/assets/production/public-runtime/vendor-pixi.mjs');
const proto = P.WebGLRenderer.prototype, own = proto.render;
proto.render = function (o, d) { window.__r = this; const c = o?.container ?? o; if (c && !o?.target) window.__root = c; return own.call(this, o, d); };
window.__relayer = () => { const f = {}; const walk = (c, d = 0) => { if (/^arena /.test(c.label ?? '')) f[c.label] = c; if (d < 7) for (const k of c.children ?? []) walk(k, d + 1); }; walk(__root); window.__layers = f; };
await new Promise(resolve => setTimeout(resolve, 500)); __relayer();
const L = () => ['arena cell fx','arena ground vfx','arena zone sigils','arena shot glow','arena shots','arena beams','arena particles'].map(n => __layers[n]).filter(Boolean); window.__shot = (cx, cy, W = 960, H = 640, res = .25) => { const P = __P, r = __r; window.__rt ??= P.RenderTexture.create({ width: W * res, height: H * res, resolution: 1 }); let first = true;
  for (const l of L()) { if (!l.children.length) continue; r.render({ container: l, target: __rt, clear: first, clearColor: [0,0,0,0], transform: new P.Matrix(res, 0, 0, res, -(cx - W/2) * res, -(cy - H/2) * res) }); first = false; }
  if (first) return null; const o = r.extract.pixels({ target: __rt }); return { p: o.pixels, w: o.width, h: o.height, x0: cx - W/2, y0: cy - H/2, res }; };
window.__measure = async (id, near) => { const q = __dataArenaQA, px = 700, py = 660, rx = near ? 850 : 1000, ry = 660; let contact = null, released = null; const hit = [], path = [], cast = [];
  q.review.freeze(true); q.review.stage({ moveId: id, ultimate: true, px, py, rx, ry }); q.review.step(.1); const t0 = q.events().at(-1)?.t ?? -1; const n0 = q.events().length; q.review.cast('ult');
  const mark = q.events().at(-1) ? JSON.stringify(q.events().at(-1)) : null; let clock = 0;
  for (let i = 0; i < 44; i++) { q.review.step(.05); clock += .05;
    if (!contact || !released) for (const e of q.events()) { if (!(e.t > t0 + 1e-6)) continue; const c = e.contact ? { ...e.contact } : e; if (c.moveId !== id) continue; if (e.type === 'CAST_RELEASE' && !released) released = { x: c.x, y: c.y, i }; if (!contact && ['MOVE_CONTACT','SKILL_HIT','ZONE_BURST'].includes(e.type) && Number.isFinite(c.x)) contact = { x: c.x, y: c.y, i, type: e.type }; }
    if (contact && i - contact.i > 13) break; if (!released && i > 30) break; if (!released && !contact) continue; if (i % 2 && !(contact && i - contact.i < 8)) continue;
    const s = __shot(850, 560); if (!s) continue; const on = (x, y) => s.p[(y * s.w + x) * 4 + 3] > 70;
    const reach = (X, dir, y0, y1) => { let gap = 0, last = 0; for (let c = 0; c < 90; c++) { const x = Math.round((X - s.x0) * s.res) + dir * c; if (x < 0 || x >= s.w) break; let n = 0; for (let y = Math.max(0, y0); y < Math.min(s.h, y1); y++) if (on(x, y)) n++; if (n >= 3) { last = c; gap = 0; } else if (++gap > 5) break; } return last / s.res; };
    const yb = Y => [Math.round((Y - 190 - s.y0) * s.res), Math.round((Y + 90 - s.y0) * s.res)];
    if (contact) hit.push([reach(contact.x, 1, ...yb(contact.y)), reach(contact.x, -1, ...yb(contact.y))]);
    if (released) { const b = yb(py); cast.push(reach(px, -1, ...b)); const t = []; for (let x = Math.round((px + 70 - s.x0) * s.res); x < Math.round(((contact?.x ?? rx) - 70 - s.x0) * s.res); x++) { let a = -1, z = -1; for (let y = b[0]; y < b[1]; y++) if (on(x, y)) { if (a < 0) a = y; z = y; } if (a >= 0) t.push((z - a + 1) / s.res); } if (t.length) { t.sort((a, b) => a - b); path.push(t[Math.floor(t.length / 2)]); } } }
  const second = a => { const s = [...a].sort((x, y) => y - x); return Math.round(s[Math.min(1, s.length - 1)] ?? 0); };
  return [id, second(hit.map(h => h[0])), second(hit.map(h => h[1])), second(path), second(cast), contact ? contact.type[0] : '-', hit.length]; };
