// Scene-owned pixel accents. All coordinates below use the existing care clock
// and projected origin. No separate timer, simulation, or persistent particles.
const kinds = ['meat', 'protein', 'feast', 'cake'];
const grain = [0xffad52, 0xfff1d3, 0xe09446, 0xffda9f];
const ink = 0x271c35;

export function foodPicture(kind, quarter, spoiled, phase) {
  const role = kinds[kind];
  return spoiled ? `${role}-rot-${2 * quarter + phase}` : `${role}-${quarter}`;
}

export function foodContact(kind, quarter) {
  // The plate never shrinks. Loose servings share a measured contact with
  // both spoiled poses, so neither a bite nor the fly lifts the shadow.
  return foodPicture(kind, kind >= 2 ? 0 : quarter, false, 0);
}

function pixel(g, x, y, width, height, color, alpha = 1) {
  g.rect(Math.round(x), Math.round(y), width, height).fill({color, alpha});
}

// The remaining meat and tablet lie to the left, the last slice to the right.
const centres = [[0,-1,-3,-5],[0,-1,-2,-4],[0,1,2,-2],[0,1,3,5]];
const heights = [[11,11,9,8],[10,10,8,6],[15,15,14,9],[20,19,18,17]];

export function drawPantryFly(g, root, kind, quarter, slot, elapsed, scale) {
  const t = ((elapsed + slot * 761) % 2420) / 2420;
  // Land, take off, circle and settle. Slots do not flap in unison.
  const arc = Math.max(0, (t - .22) / .78) * 2 * Math.PI;
  const radius = kind < 2 ? 3.1 : 4.7;
  const x = root.x + (centres[kind][quarter] + radius * Math.sin(arc)) * scale;
  const y = root.y - (heights[kind][quarter] + 1.2 + (1 - Math.cos(arc)) * 3.3
    + Math.sin(arc * 3) * .64) * scale;
  const p = Math.max(1, Math.round(scale * .62));
  const raised = arc > 0 && Math.floor((elapsed + 97 * slot) / 96) % 2;
  const dy = raised ? 3 : 2;
  pixel(g,x-2*p,y-p,4*p,3*p,ink);
  pixel(g,x-p,y+2*p,2*p,p,ink);
  for(const side of [-1,1]){
    const sx = x + (side < 0 ? -4 : 0)*p;
    pixel(g,sx,y-dy*p,4*p,3*p,ink);
    pixel(g,sx+p,y-(dy-1)*p,2*p,p,0xbceefd);
  }
}

export function drawBite(g, root, kind, quarter, age, scale) {
  if (age < 0 || age >= 310) return;
  const t = age / 310;
  const x = root.x + (kind === 3 ? 0 : 6 - quarter * 2) * scale;
  const y = root.y - heights[kind][quarter] * .46 * scale;
  const p = Math.max(1, Math.round(scale));
  for (let k = -1; k <= 1; k++) {
    const dx = (k * 6 + 1) * t;
    const dy = 17 * t * t - (k === 0 ? 15 : 12) * t;
    pixel(g, x + dx*scale, y + dy*scale, p, p, grain[kind], 1-t*t);
  }
}

// Read the successful intent's result rather than approximating its hit box.
// A miss, a food removal, or an ambiguous change must not create a waste image.
export function removedWaste(before, after) {
  if (before.length !== after.length + 1) return null;
  const slots = new Set(after.map(item => item.slot));
  const gone = before.filter(item => !slots.has(item.slot));
  if (gone.length !== 1) return null;
  const [x,y] = gone[0].positionQ12;
  return {x:x/4096, y:y/4096};
}

// Keep the feet on the original anchor during the brief landing.
export function dropScale(age) {
  const t = Math.max(0,Math.min(1,age/260));
  const rise = 1-(1-Math.min(1,t*3))**2;
  const press = Math.sin(3*Math.PI*t)*(1-t)*rise;
  return {x:.72+.28*rise+.24*press, y:.35+.65*rise-.30*press};
}

// The broom winds up on the right, then sweeps left to the dustpan.
export function sweepIntoPan(progress) {
  if (progress < 0 || progress >= .68) return null;
  const t = Math.max(0,(progress-.26)/.42);
  const u = t*t*(3-2*t);
  return {x:-8*u, y:-2.5*Math.sin(u*Math.PI), size:1-u*u};
}

export function drawSweepDust(g, x, y, scale, t) {
  if (t <= .14 || t >= .86) return;
  const u = (t - .14) / .72;
  const p = Math.max(1, Math.round(scale));
  for (let i = 0; i < 4; i++) {
    pixel(g, x + (i-1.5)*u*7*scale, y - (2+i%2*3)*scale*Math.sin(u*Math.PI),
      p * (i%2+1), p, 0xffefd1, .86*(1-u));
  }
}

export function drawCareSuccess(g, wound, t) {
  const p = 1, x = 0, y = -4*(1-(1-t)**3);
  const alpha = Math.min(1, (1-t)*3);
  const motif = (dx,dy,w,h,c) => pixel(g, x+dx*p, y+dy*p, w*p, h*p, c, alpha);
  if (wound) {
    // An adhesive strip with a small dressing pad and perforated ends.
    motif(-6,-2,12,5,ink); motif(-5,-3,10,7,ink);
    motif(-5,-1,10,3,0xeea35d); motif(-4,-2,8,5,0xffc685);
    motif(-2,-2,4,5,0xfff2da); motif(-4,0,1,1,0x9c5351); motif(3,0,1,1,0x9c5351);
  } else {
    // The existing medicine action has succeeded. A single blue drop rises.
    motif(-1,-5,2,10,ink); motif(-2,-3,4,8,ink); motif(-3,-1,6,5,ink); motif(-4,0,8,3,ink);
    motif(-1,-3,2,7,0x5be0fd); motif(-2,-1,4,5,0x3095ee);
    motif(-3,0,6,3,0x52daff); motif(-2,0,1,2,0xf0ffff);
  }
  const dx = 5 + Math.round(t*4);
  for (const side of [-1,1]) {
    const sx = side*dx, sy = -side*3;
    motif(sx-1,sy,3,1,0xfff1a2); motif(sx,sy-1,1,3,0xfaffea);
  }
}
