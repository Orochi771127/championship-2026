// The page's own mood over a hunt (ambienceLayer.js) must not colour or spark over a map that brings its own air.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { AMBIENCE_BY_BIOME } from '../src/championship/app/ui/ambienceLayer.js';

test('desert and canyon have no glow and no sparks of the page over their bright sand; the volcano keeps them', () => {
  assert.equal(AMBIENCE_BY_BIOME.Desert, 'plain'); assert.equal(AMBIENCE_BY_BIOME.Canyon, 'plain'); assert.equal(AMBIENCE_BY_BIOME.Volcano, 'ember');
  const source = fs.readFileSync('src/championship/app/ui/ambienceLayer.js', 'utf8'), css = fs.readFileSync('src/championship/app/ui/screenLayout.css', 'utf8');
  assert.match(source, /plain: \{ count: 0,[^}]*glow: false \}/); assert.match(source, /\|\| THEMES\[current\]\.count === 0/, 'and no loop runs for nothing');
  assert.doesNotMatch(css, /data-ambience(-theme)?="?plain/, 'no colour of its own');
  for (const theme of Object.values(AMBIENCE_BY_BIOME)) assert.ok(source.includes(`  ${theme}: {`), theme);
});
