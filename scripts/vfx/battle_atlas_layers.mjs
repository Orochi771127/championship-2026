// Bake the same authored, move-aware silhouettes used by the battle and Dex.
import fs from 'node:fs';
import {paintRemadedCell} from '../../src/championship/presentation/vfx/remadeEffectCells.js';
const art = JSON.parse(fs.readFileSync('assets/production/public-runtime/battle-effects.render.v1.json'));
const doc = {createElement() {
  const canvas = {};
  canvas.getContext = () => ({
    createImageData(w, h) { return {data:new Uint8ClampedArray(w*h*4)}; },
    putImageData(image) { canvas.bytes = Buffer.from(image.data.buffer); }
  });
  return canvas;
}};
for (const cell of art.cells) {
  if (cell.blank || cell.bankId === 1) continue;
  const painted = paintRemadedCell(cell.bankId, cell.cell, cell, {doc});
  if (!painted) continue;
  const {width,height,bytes} = painted.canvas;
  process.stdout.write(JSON.stringify({bank:cell.bankId,cell:cell.cell,width,height,origin:painted.origin,
    pixels:bytes.toString('base64')})+'\n');
}
