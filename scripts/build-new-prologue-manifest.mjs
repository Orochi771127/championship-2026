// Writes assets/production/opening/new-prologue-r1-20261225/manifest.json from the files themselves.
// Usage: node scripts/build-new-prologue-manifest.mjs   (run again whenever a film or picture changes)
import fs from 'node:fs';
import {createHash} from 'node:crypto';

const DIR = 'assets/production/opening/new-prologue-r1-20261225';
/** Width, height and length from the MP4 boxes: no media tool needed. */
function film(bytes) {
  const head = bytes.indexOf('mvhd') + 4, version = bytes[head];
  const scale = bytes.readUInt32BE(head + (version ? 20 : 12)), length = version ? Number(bytes.readBigUInt64BE(head + 24)) : bytes.readUInt32BE(head + 16);
  const track = bytes.indexOf('avc1', bytes.indexOf('stsd')) + 28;
  return {width: bytes.readUInt16BE(track), height: bytes.readUInt16BE(track + 2), seconds: Math.round(length / scale * 1000) / 1000};
}
function picture(bytes) {
  const kind = bytes.subarray(12, 16).toString();
  if (kind === 'VP8X') return {width: bytes.readUIntLE(24, 3) + 1, height: bytes.readUIntLE(27, 3) + 1};
  if (kind === 'VP8L') { const bits = bytes.readUInt32LE(21); return {width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1}; }
  return {width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff};
}
const files = fs.readdirSync(DIR).filter(name => /\.(mp4|webp)$/.test(name)).sort().map(name => {
  const bytes = fs.readFileSync(`${DIR}/${name}`);
  return {src: `${DIR}/${name}`, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), ...(name.endsWith('.mp4') ? film(bytes) : picture(bytes))};
});
fs.writeFileSync(`${DIR}/manifest.json`, `${JSON.stringify({
  schemaVersion: 1,
  assetId: 'art:opening:new-prologue-r1:20261225',
  scope: 'New Game prologue: four silent films (the walk home, the call, the Association, the way to the ranch) upright and sideways, the scenes where the player signs, catches and names, the licence card, the paper note and the stamp. No words are painted in: they are live text.',
  rightsStatus: 'ORIGINAL_GENERATED', productionStatus: 'ORIGINAL_GENERATED_ART_OWNER_REVIEWED', shippingStatus: 'NOT_SHIPPING_READY',
  humanApproved: true, assistantReviewed: true, runtimeEligible: true, publicReleasePermitted: true, shippingReady: false,
  madeBy: 'Paintings by Codex with its built-in image generation; cut, moved and filmed by our own programs (H.264, 24 frames a second, no sound).',
  files
}, null, 2)}\n`);
console.log(`${files.length} files, ${(files.reduce((sum, file) => sum + file.bytes, 0) / 1048576).toFixed(1)} MiB`);
