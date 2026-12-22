// Rasterize authored move geometry on the same three-world-pixel grid as Volt Tackle.
// The existing Graphics owns display order, blend, camera transforms and lifetime.
const CELL = 3;
const TAU = Math.PI * 2;
const grid = x => Math.round(x / CELL);
const edge = x => Math.ceil(x / CELL - 0.5);

function polygonRows(points, span) {
  if (points.length < 6) return;
  let low = Infinity, high = -Infinity;
  for (let i = 1; i < points.length; i += 2) {
    low = Math.min(low, points[i]);
    high = Math.max(high, points[i]);
  }
  const crossings = [];
  for (let row = edge(low); row < edge(high); row++) {
    const y = (row + 0.5) * CELL;
    crossings.length = 0;
    for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
      const a = points[j + 1], b = points[i + 1];
      if ((a > y) !== (b > y)) crossings.push(points[j] + (y - a) * (points[i] - points[j]) / (b - a));
    }
    crossings.sort((a, b) => a - b);
    for (let i = 1; i < crossings.length; i += 2) span(row, edge(crossings[i - 1]), edge(crossings[i]));
  }
}

function ovalPoints(x, y, rx, ry, start = 0, sweep = TAU) {
  const points = [];
  const steps = Math.max(4, Math.min(120, Math.ceil(Math.abs(sweep) * Math.sqrt(Math.max(rx, ry, 1)))));
  for (let i = 0; i <= steps; i++) {
    const a = start + sweep * i / steps;
    points.push(x + rx * Math.cos(a), y + ry * Math.sin(a));
  }
  return points;
}

function pixelInk(style) {
  const { color = 0xffffff, alpha = 1 } = typeof style === "number" ? {color: style} : style ?? {};
  // Retain each move's authored hue. Small value steps separate its highlights from its body.
  const channel = shift => Math.round(Math.round(((color >> shift) & 255) * 31 / 255) * 255 / 31);
  return { color: channel(16) << 16 | channel(8) << 8 | channel(0), alpha: Math.min(1, Math.round(alpha * 32) / 32) };
}

/** `oval(brush, line, x, y, rx, ry, color, alpha)` may take over a circle or an ellipse (a drawn part); it returns
 *  false for the ones it leaves to the stepped geometry. */
export function createPbPixelBrush(target, { oval = null } = {}) {
  if (!target?.rect || !target?.fill) return target;
  let paths = [], painted = false;
  function append(points, closed, rect = null, round = null) {
    if (painted) { paths = []; painted = false; }
    paths.push({points, closed, rect, round});
    return brush;
  }
  function paint(style, line) {
    const ink = pixelInk(style);
    painted = true;
    if (ink.alpha <= 0 || !paths.length) return brush;
    let dirty = false;
    function box(x, y, width, height) {
      if (width <= 0 || height <= 0) return;
      target.rect(x * CELL, y * CELL, width * CELL, height * CELL);
      dirty = true;
    }
    const weight = Math.max(1, Math.round((style?.width ?? 1) / CELL));
    for (const {points, closed, rect, round} of paths) {
      if (round && oval?.(brush, line, ...round, ink.color, ink.alpha)) continue;
      if (!line && rect) {
        const [x, y, w, h] = rect;
        box(grid(x), grid(y), Math.max(1, grid(x+w)-grid(x)), Math.max(1, grid(y+h)-grid(y)));
      } else if (!line) {
        polygonRows(points, (row, x0, x1) => box(x0, row, x1 - x0, 1));
      } else {
        // Coalesce horizontal steps. A diagonal or fine curved glint stays at least one cell wide.
        for (let i = 2; i < points.length + (closed ? 2 : 0); i += 2) {
          const j = i % points.length, x = grid(points[i-2]), y = grid(points[i-1]);
          const dx = grid(points[j]) - x, dy = grid(points[j+1]) - y;
          const steps = Math.max(Math.abs(dx), Math.abs(dy), 1), pad = Math.floor(weight / 2);
          let first = x, last = x, row = y;
          for (let k = 1; k <= steps; k++) {
            const nextX = Math.round(x + dx*k/steps), nextY = Math.round(y + dy*k/steps);
            if (nextY !== row) {
              box(Math.min(first,last)-pad, row-pad, Math.abs(last-first)+weight, weight);
              first = nextX; row = nextY;
            }
            last = nextX;
          }
          box(Math.min(first,last)-pad, row-pad, Math.abs(last-first)+weight, weight);
        }
      }
    }
    if (dirty) target.fill(ink);
    return brush;
  }
  const brush = {
    rect(x,y,w,h) {
      if (w < 0) { x += w; w = -w; }
      if (h < 0) { y += h; h = -h; }
      return append([x,y,x+w,y,x+w,y+h,x,y+h], true, [x,y,w,h]);
    },
    ellipse(x,y,rx,ry) { return append(ovalPoints(x,y,rx,ry), true, null, [x,y,rx,ry]); },
    circle(x,y,r) { return this.ellipse(x,y,r,r); },
    poly(points, closed = true) { return append(points, closed); },
    moveTo(x,y) { return append([x,y], false); },
    lineTo(x,y) {
      if (!paths.length || painted) return this.moveTo(x,y);
      paths.at(-1).points.push(x,y);
      return this;
    },
    arc(x,y,r,start,end,ccw = false) {
      let sweep = end-start;
      if (ccw && sweep > 0) sweep -= TAU;
      if (!ccw && sweep < 0) sweep += TAU;
      const pts = ovalPoints(x,y,r,r,start,sweep);
      if (painted || !paths.length) return append(pts,false);
      paths.at(-1).points.push(...pts);
      return this;
    },
    quadraticCurveTo(cx,cy,x,y) {
      const pts = paths.at(-1)?.points;
      if (!pts?.length || painted) return this.moveTo(x,y);
      const sx = pts.at(-2), sy = pts.at(-1);
      const count = Math.max(4, Math.min(96, Math.ceil(Math.sqrt(Math.hypot(x-sx,y-sy)+Math.hypot(cx-sx,cy-sy)))));
      for (let i = 1; i <= count; i++) {
        const t = i/count, u = 1-t;
        pts.push(u*u*sx+2*u*t*cx+t*t*x, u*u*sy+2*u*t*cy+t*t*y);
      }
      return this;
    },
    fill(style) { return paint(style,false); },
    stroke(style) { return paint(style,true); }
  };
  return brush;
}
