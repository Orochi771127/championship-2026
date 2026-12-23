// World map: every bullet in one draw call (batch 1, 2026-11-30).
//
// Owner 2026-11-30: minions come in numbers and fire plain bullet patterns, nothing fancy, and
// must cost little. The battle owns the bullets (position, speed, damage); this layer only draws
// state.bullets each frame as glowing dots lying a little above the ground, all in one buffer
// with one additive material. Nothing is created per bullet.

const QUAD_INDEX = [0, 1, 2, 0, 2, 3];
const LIFT = 10;   // world px above the ground: a shot flies at chest height

function dotTexture(THREE) {
  const size = 32, canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d'), glow = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  glow.addColorStop(0, 'rgba(255,255,255,1)'); glow.addColorStop(0.3, 'rgba(255,255,255,0.95)'); glow.addColorStop(0.55, 'rgba(255,255,255,0.35)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.generateMipmaps = false; texture.minFilter = THREE.LinearFilter;
  return texture;
}

/** map: the hunt projection of this field (ground, right, up, k). */
export function createWorldBulletLayer({ THREE, scene, map, capacity = 256 }) {
  const geometry = new THREE.BufferGeometry();
  const index = new Uint16Array(capacity * 6);
  for (let i = 0; i < capacity; i++) for (let k = 0; k < 6; k++) index[i * 6 + k] = i * 4 + QUAD_INDEX[k];
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  const attribute = (name, size) => { const a = new THREE.BufferAttribute(new Float32Array(capacity * 4 * size), size); a.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute(name, a); return a; };
  const position = attribute('position', 3), uv = attribute('uv', 2), color = attribute('color', 4);
  for (let i = 0; i < capacity; i++) { uv.setXY(i * 4, 0, 0); uv.setXY(i * 4 + 1, 0, 1); uv.setXY(i * 4 + 2, 1, 1); uv.setXY(i * 4 + 3, 1, 0); }
  geometry.setDrawRange(0, 0);
  const texture = dotTexture(THREE);
  const material = new THREE.MeshBasicMaterial({ map: texture, vertexColors: true, transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 5;
  scene.add(mesh);
  // Screen-facing quads: the camera's right and up vectors in map units.
  // 52° maps carry the camera basis; the 55° projection looks along [0, sin, cos] with x to the right.
  const right = map.right ?? [1, 0, 0], up = map.right ? map.up : [0, map.c, -map.s], k = map.k;
  const tint = new THREE.Color();
  let count = 0, disposed = false;

  return Object.freeze({
    /** bullets: [{x, y, radius, color}], heightAt(x, y): ground height under a point. time skips unborn shots. */
    draw(bullets, heightAt = () => 0, time = Infinity) {
      if (disposed) return;
      count = 0;
      for (const shot of bullets) {
        if (count >= capacity) break;
        if (shot.bornAt !== undefined && time < shot.bornAt) continue;
        const base = map.ground(shot.x, shot.y, heightAt(shot.x, shot.y));
        // Height is world Y, scaled like a body's height (actorVertex: screen px / (k * cos)).
        const size = (shot.radius ?? 4) * 2.2 / k, cx = base[0], cy = base[1] + LIFT / (k * map.c), cz = base[2];
        tint.set(shot.color ?? 0xff7a5a);
        const corners = [[-1, 1], [-1, -1], [1, -1], [1, 1]];
        corners.forEach(([sx, sy], i) => {
          position.setXYZ(count * 4 + i, cx + (right[0] * sx + up[0] * sy) * size, cy + (right[1] * sx + up[1] * sy) * size, cz + (right[2] * sx + up[2] * sy) * size);
          color.setXYZW(count * 4 + i, tint.r, tint.g, tint.b, 1);
        });
        count++;
      }
      geometry.setDrawRange(0, count * 6);
      if (count) { position.needsUpdate = true; color.needsUpdate = true; }
    },
    diagnostics: () => ({ bullets: count, capacity }),
    dispose() { if (disposed) return; disposed = true; scene.remove(mesh); geometry.dispose(); material.dispose(); texture.dispose(); }
  });
}
