// Oriented pixel clusters for the PB jets. The scene supplies both ends of the stroke.
function jetBrush(graphics, x, y, dx, dy, length) {
  const c = dx / length, s = dy / length;
  return (points, color, alpha = 1) => {
    const xy = [];
    for (let i = 0; i < points.length; i += 2) {
      const u = points[i], v = points[i + 1];
      xy.push(2 * Math.round((x + u * c - v * s) / 2), 2 * Math.round((y + u * s + v * c) / 2));
    }
    graphics.poly(xy).fill({ color, alpha });
  };
}

function fillBands(paint, length, segments, edge, palette) {
  const centers = [], radii = [];
  for (let i = 0; i <= segments; i++) {
    const [center, radius] = edge(i / segments);
    centers.push(center);
    radii.push(radius);
  }
  for (const [color, width, offset] of palette) {
    const points = [];
    for (let i = 0; i <= segments; i++) points.push(length * i / segments, centers[i] + radii[i] * (offset - width));
    for (let i = segments; i >= 0; i--) points.push(length * i / segments, centers[i] + radii[i] * (offset + width));
    paint(points, color);
  }
}

const waterBands = [[0x164579, 1, 0], [0x218ab8, .85, -.035], [0x42c4de, .58, -.15], [0xc1f7f4, .19, -.29]];
const fireBands = [[0xb6452d, 1, 0], [0xf47527, .85, 0], [0xffb33c, .59, -.03], [0xffeb9c, .32, -.04]];
const tongue = [-12, 1, -8, -2, -10, -6, -15, -10, -8, -9, -1, -6, 3, -3, 6, -4, 8, -7, 10, -4, 8, 1, 3, 4, -5, 4];

export function drawFireJet(graphics, from, to, age, part = null) {
  const dx = to.x - from.x, dy = to.y - from.y, length = Math.hypot(dx, dy);
  if (length < 2) return;
  const paint = jetBrush(graphics, from.x, from.y, dx, dy, length);
  const swell = q => Math.sin(q * 18 - age * 19);
  const edge = q => [q * (2.7 * swell(q) + 1.2 * Math.cos(q * 31 - age * 20)),
    (3 + (15 + Math.min(10, length / 33)) * Math.sqrt(q) * q ** .25)
      * (.89 + .19 * swell(q)) * Math.min(1, (1 - q) * 10 + .48)];
  fillBands(paint, length, Math.min(32, Math.max(4, Math.ceil(length / 6))), edge, fireBands);
  paint([0, -2, length * .22, -2, length * .53, 0, length * .26, 2, 0, 2], 0xfff8ce);
  for (let i = 0; i < 8; i++) {
    const q = (age * 1.23 + i / 8) % 1;
    if (q < .14) continue;
    const size = (.46 + q * .69) * Math.min(1, length / 52);
    const side = i % 2 ? 1 : -1;
    const [center, radius] = edge(q);
    const u = q * length, v = center + side * radius * .72, c = dx/length, s = dy/length;
    if (part?.('forge','ember',(age*3+i/8)%1,from.x+u*c-v*s,from.y+u*s+v*c,
      {scale:(.63+.42*q)*size, rotation:Math.atan2(dy,dx), flip:side})) continue;
    for (const [k, color] of [[1, 0xc8492c], [.76, 0xff862c], [.43, 0xffd24d]]) {
      paint(tongue.map((n, j) => j % 2 ? edge(q)[0] + n * size * k * side : q * length + n * size * k), color);
    }
  }
}

// The drawn stream laid along the jet in short lengths, so its pixels keep their size however far it reaches.
export function drawStream(part, sx, sy, ex, ey, age, baseWidth, endWidth, alpha = 1) {
  const dx = ex - sx, dy = ey - sy, length = Math.hypot(dx, dy);
  if (!part || length < 2) return length < 2;
  let drawn = false;
  for (let d = 0; d < length - 1;) {
    const scale = Math.max(0.35, (baseWidth + (endWidth - baseWidth) * (d / length)) / 8.5), left = length - d;
    const fit = Math.min(1, left / (90 * scale));
    drawn = !!part("estuary", "pressure-stream", (age * 4) % 1, sx + dx * d / length, sy + dy * d / length,
      { rotation: Math.atan2(dy, dx), scaleX: scale * fit, scaleY: scale, alpha }) || drawn;
    if (!drawn) return false;
    d += 90 * scale * 0.72;
  }
  return drawn;
}

export function drawWaterJet(graphics, sx, sy, ex, ey, age, baseWidth, endWidth, ribbed, extending, part = null) {
  const dx = ex - sx, dy = ey - sy, length = Math.hypot(dx, dy);
  if (length < 2 || drawStream(part, sx, sy, ex, ey, age, baseWidth, endWidth)) return;
  const paint = jetBrush(graphics, sx, sy, dx, dy, length);
  const width = q => {
    const collar = ribbed ? 1 + .14 * Math.cos(q * Math.PI * 9 - age * 20) : 1;
    const tip = extending ? Math.min(1, .14 + (1 - q) * 8) : 1;
    return (baseWidth + (endWidth - baseWidth) * q) * collar * tip;
  };
  fillBands(paint, length, ribbed ? 32 : 20, q => [.8 * Math.sin(q * 15 - age * 15), width(q)], waterBands);
  const count = ribbed ? 5 : 7;
  for (let i = 0; i < count; i++) {
    const q = (age * (ribbed ? 1.75 : 2.2) + i / count) % 1;
    const x = length * q, r = width(q);
    if (ribbed) {
      // Partial hoops leave the bright upper surface legible between pressure collars.
      paint([x - 3, -r * .80, x, -r * .91, x + 3, -r * .48, x + 2, r * .21, x, r * .60, x + 1, -r * .25], 0x83e9e8);
    } else {
      const sign = i % 2 ? 1 : -1;
      paint([x, sign*r*.85, x + 3, sign*(r+2), x + 7, sign*(r+1), x + 8, sign*r*.9], 0x79dfea);
    }
  }
}
