// Bakes the water wave template (wave-scene.js, three.js) into the pixel part packs the battles draw from.
//
//   node scripts/vfx/water/bake-water-waves.mjs [great-wave|crown-wave]
//   python scripts/vfx/encode_pb_pixel_parts_webp.py      afterwards: the lossless WebP beside each PNG
//
// Pack format: assets/production/data-arena/pb-pixel-parts/<pack>.png + .json {frames: [x, y, w, h, pivotX, pivotY],
// clips: {name: [frame, ...]}}; the pivot is the point on the floor under the crest. Clips that run a way of their own are
// named <clip>-<heading>; a wave to the left is the same clip mirrored.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = path.join(root, 'assets/production/data-arena/pb-pixel-parts'), WIDTH = 1024;
const PACKS = {
  'great-wave': [...['rise', 'roll', 'crash'].flatMap(clip => ['r', 'dr', 'd', 'ur', 'u'].map(heading => [clip, heading, `${clip}-${heading}`]))],
  // normal battle shows its fighters from the side only: one heading, turned a little to the viewer so all five spikes show
  'crown-wave': [['crown-rise', 42, 'rise'], ['crown-roll', 42, 'roll'], ['crown-crash', 42, 'crash']]
};

const CRC = Int32Array.from({length: 256}, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
function png(width, height, rgba) {
  const chunk = (type, data) => { const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8); out.writeUInt32BE(data.length, 0); body.copy(out, 4); let c = -1; for (const b of body) c = CRC[(c ^ b) & 255] ^ (c >>> 8); out.writeInt32BE(~c, body.length + 4); return out; };
  const head = Buffer.alloc(13); head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head.set([8, 6, 0, 0, 0], 8);
  const rows = Buffer.alloc((width * 4 + 1) * height); for (let y = 0; y < height; y++) rgba.copy(rows, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(rows, {level: 9})), chunk('IEND', Buffer.alloc(0))]);
}
function trim({w, h, ox, oy, data}) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) return {w: 1, h: 1, px: 0, py: 0, data: Buffer.alloc(4)};
  const tw = x1 - x0 + 1, th = y1 - y0 + 1, out = Buffer.alloc(tw * th * 4); for (let y = 0; y < th; y++) data.copy(out, y * tw * 4, ((y + y0) * w + x0) * 4, ((y + y0) * w + x0 + tw) * 4);
  return {w: tw, h: th, px: ox - x0, py: oy - y0, data: out};
}

const types = {'.js': 'text/javascript', '.html': 'text/html'};
const server = http.createServer((q, r) => { const file = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, {'content-type': types[path.extname(file)] ?? 'application/octet-stream'}); fs.createReadStream(file).pipe(r); });
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const browser = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage(); await page.goto(`http://127.0.0.1:${server.address().port}/scripts/vfx/water/wave-scene.html?bake=1`); await page.waitForFunction('window.waveReady', null, {timeout: 60000});
  for (const [pack, list] of Object.entries(PACKS)) {
    if (process.argv[2] && process.argv[2] !== pack) continue;
    const frames = [], clips = {};
    for (const [clip, heading, name] of list) {
      const shots = await page.evaluate(([clip, heading]) => Array.from({length: window.waveClips[clip].frames}, (_, n) => { const f = window.waveScene.frame(clip, n, heading); let s = ''; for (let i = 0; i < f.rgba.length; i += 32768) s += String.fromCharCode.apply(null, f.rgba.subarray(i, i + 32768)); return {w: f.w, h: f.h, ox: f.ox, oy: f.oy, data: btoa(s)}; }), [clip, heading]);
      clips[name] = shots.map(shot => frames.push(trim({...shot, data: Buffer.from(shot.data, 'base64')})) - 1);
    }
    // shelves, tallest first
    let x = 0, y = 0, shelf = 0; for (const f of [...frames].sort((a, b) => b.h - a.h)) { if (x + f.w > WIDTH) { x = 0; y += shelf + 1; shelf = 0; } f.x = x; f.y = y; x += f.w + 1; shelf = Math.max(shelf, f.h); }
    const height = y + shelf, sheet = Buffer.alloc(WIDTH * height * 4); for (const f of frames) for (let row = 0; row < f.h; row++) f.data.copy(sheet, ((f.y + row) * WIDTH + f.x) * 4, row * f.w * 4, (row + 1) * f.w * 4);
    const file = png(WIDTH, height, sheet); fs.writeFileSync(path.join(OUT, `${pack}.png`), file);
    fs.writeFileSync(path.join(OUT, `${pack}.json`), JSON.stringify({frames: frames.map(f => [f.x, f.y, f.w, f.h, f.px, f.py]), clips}));
    console.log(pack, `${frames.length} frames`, `${WIDTH}x${height}`, `${Math.round(file.length / 1024)} KB png`);
  }
} finally { await browser.close(); server.close(); }
