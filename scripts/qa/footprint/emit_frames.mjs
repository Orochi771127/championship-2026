// Lists every frame the contact-footprint table is measured from: the ranch sequences
// (idle 0, walk 2, run 3, sleep 13, eat 14) of every partner, with its page image, page
// rect and foot origin, so measure_shadows.py can read alpha in native px round the origin.
// A species with a reviewed set is measured from that set's General frames, facing the way
// reviewedCharacterLoader.js draws them (generalMirror, generalMirrorFrames); the others
// from their native atlas.
//   node scripts/qa/footprint/emit_frames.mjs OUT.json      (cwd = repo root)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const FOOTPRINT_SEQUENCES = Object.freeze([0, 2, 3, 13, 14]);

export async function emitFootprintFrames(repo) {
  const J = p => JSON.parse(fs.readFileSync(path.join(repo, p), 'utf8'));
  const catalog = J('src/data/championship/public-character-catalog.v1.json');
  const selection = J('src/data/championship/reviewed-animation-selection.v1.json');
  const { reviewedNumericClip } = await import(pathToFileURL(path.join(repo, 'src/championship/presentation/reviewedCharacterAnimation.js')).href);
  const frames = [], done = new Set();
  for (const c of selection.characters) {
    let d = J(c.path);
    if (Array.isArray(d.frames)) d = { ...d, frames: Object.fromEntries(d.frames.map(({ id, ...f }) => [id, f])) };
    const single = new Set(c.generalMirrorFrames ?? []);
    for (const seq of FOOTPRINT_SEQUENCES) {
      const clip = reviewedNumericClip(d, 'main', seq)?.clip ?? null;
      if (!clip) continue;
      clip.frames.forEach((step, idx) => {
        const f = d.frames[step.assetId];
        if (!f) return;
        frames.push({ speciesId: c.speciesId, code: c.displayCode, src: 'reviewed', seq, idx, asset: step.assetId,
          page: path.join(path.dirname(c.path), f.image).replace(/\\/g, '/'), rect: f.frame ?? [0, 0, ...f.sourceSize],
          trimXY: (f.trim ?? [0, 0]).slice(0, 2), origin: f.origin,
          scale: (f.density ?? 4) / (c.generalDisplayScale > 0 ? c.generalDisplayScale : 1),
          mirror: (c.generalMirror === true) !== single.has(step.assetId) });
      });
    }
    done.add(c.speciesId);
  }
  for (const e of catalog.characters) {
    if (done.has(e.speciesId) || !e.runtimePath) continue;
    const r = J(e.runtimePath), base = path.dirname(e.runtimePath);
    const side = r.sides.main, pageOf = r.streaming?.texturePages ?? {};
    const pages = side.atlases.map(a => ({ data: J(path.join(base, a.data)), image: path.join(base, a.image).replace(/\\/g, '/') }));
    for (const seq of FOOTPRINT_SEQUENCES) {
      const a = side.animations.find(x => x.id === seq);
      if (!a) continue;
      a.frames.forEach((fr, idx) => {
        const g = r.geometry.frames[fr.texture];
        if (!g || g.blank) return;
        const p = pages[pageOf[fr.texture] ?? 0], rec = p?.data.frames[fr.texture];
        if (!rec) return;
        frames.push({ speciesId: e.speciesId, code: null, src: 'native', seq, idx, asset: fr.texture, page: p.image,
          rect: [rec.frame.x, rec.frame.y, rec.frame.w, rec.frame.h], trimXY: [rec.spriteSourceSize.x, rec.spriteSourceSize.y],
          origin: g.origin, scale: g.scale, mirror: false });
      });
    }
  }
  return frames;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const frames = await emitFootprintFrames(process.cwd());
  fs.writeFileSync(process.argv[2], JSON.stringify(frames));
  console.log(frames.length, 'frames', new Set(frames.map(f => f.speciesId)).size, 'species',
    frames.filter(f => f.src === 'reviewed').length, 'reviewed');
}
