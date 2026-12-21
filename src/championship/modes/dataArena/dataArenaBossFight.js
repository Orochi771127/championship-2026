// The simulation, renderer and accessibility tests all consume the same
// clipped polygons. Damage tests the ground contact point, never sprite bounds.
// Seconds on the paused encounter clock. Last Breath of Heaven, downbeat
// 0.114 + 8 * 0.5 plus four ticks for the measured media start lag.
export const LAMP_RISE = Object.freeze({
  push: .32, drink: 1.1, pulses: Object.freeze([2.60, 3.05, 3.37]),
  panel: 3.6, burst: 251/60, exit: 5.1, end: 5.6
});
// The upright form's track is set at the break so that its first full hit (rageMusicDrop seconds in) lands on the
// comic panel's burst; the burst already allows four ticks for the media to start. A skip asks for the hit half a
// second after the tap.
const RISE_MUSIC_LAG = 4/60;
export function riseMusicFrom(spec, before = LAMP_RISE.burst - RISE_MUSIC_LAG) {
  return Number.isFinite(spec?.rageMusicDrop) ? Math.max(0, spec.rageMusicDrop - before) : null;
}
// In the true ending the music is held low from the Lord's first word and lets go as he is forced out (EXPEL, 53
// ticks after CHARGE). Set at CHARGE, the track's hit lands on EXPEL.
const RESCUE_CHARGE = 112, RESCUE_EXPEL = 165;
export const EXPEL_MUSIC_LEAD = (RESCUE_EXPEL - RESCUE_CHARGE)/60 - RISE_MUSIC_LAG;
const riseBeats = [
  [LAMP_RISE.push,'RISE'], [LAMP_RISE.drink,'DRAW'], [1.77,'CLOSE'],
  ...LAMP_RISE.pulses.map((at,i)=>[at,'PULSE',i]),
  [LAMP_RISE.panel,'UNFOLD'], [LAMP_RISE.burst-.1,'DUCK'],
  [LAMP_RISE.burst,'STAND'], [LAMP_RISE.exit,'HIGH'], [5.37,'LOW']
];

const TAU = 2 * Math.PI;
const point = (p, a, d) => ({ x: p.x + Math.cos(a)*d, y: p.y + Math.sin(a)*d });
const bearing = (p, q) => Math.atan2(q.y-p.y, q.x-p.x);
const range = (p, q) => Math.hypot(q.x-p.x, q.y-p.y);
const arc = (p, radius, a, width, n) => Array.from({ length: n+1 }, (_, i) => point(p, a+width*i/n, radius));

// One hill size for Journey. Coordinates are feet. Grid SOLID guards the
// bounding box. The same ellipse limits walks, dashes and projected tells.
const x=1184, y=768, rx=1152, ry=736;
export const court=Object.freeze({x,y,rx,ry,left:x-rx,right:x+rx,top:y-ry,bottom:y+ry,entry:400});
export function courtRatio(px,py,pad=0) {
  return Math.hypot((px-x)/(rx-pad),(py-y)/(ry-pad));
}
export function rimReach(p,a) {
  const dx=Math.cos(a)/rx, dy=Math.sin(a)/ry, u=(p.x-x)/rx, v=(p.y-y)/ry;
  const k=dx*dx+dy*dy, b=dx*u+dy*v;
  return (Math.sqrt(b*b+k*(1-u*u-v*v))-b)/k;
}
// Half-planes of an inscribed 96-gon, <0.62 world px inside the lip.
const rim=Array.from({length:96},(_,i)=>{
  const angle=(i+.5)*TAU/96;
  return [Math.cos(angle)/rx,Math.sin(angle)/ry,Math.cos(Math.PI/96)];
});
function clip(vertices) {
  if (vertices.every(p=>courtRatio(p.x,p.y)<rim[0][2])) return vertices;
  for (const [nx,ny,d] of rim) {
    const out=[];
    let a=vertices.at(-1), u=(a.x-x)*nx+(a.y-y)*ny-d;
    for(const b of vertices) {
      const v=(b.x-x)*nx+(b.y-y)*ny-d;
      if ((u<=0)!==(v<=0)) {
        const t=u/(u-v);
        out.push({x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y)});
      }
      if(v<=0) out.push(b);
      a=b;u=v;
    }
    if (!out.length) return [];
    vertices=out;
  }
  return vertices;
}

// Take the middle berth when clear. Search the lower arc on both sides
// for a free landing pad including clearance for the newcomer's feet.
export function bossEntry(body,w) {
  // Under a wave the only fair landing is dry ground, the lowest patch on the court.
  if (w?.dry?.length) { const {x,y}=[...w.dry].sort((a,b)=>b.y-a.y)[0]; return {x,y}; }
  // Under the big one it is the lowest spot of the outer ring.
  if (w?.reach) return { x, y:y+ry-28 };
  for(let i=0;i<=24;i++) for(const sign of [-1,1]) {
    const a=i*.045*sign;
    const p={x:x+(rx-64)*Math.sin(a),y:y+court.entry*Math.cos(a)};
    if (range(p,body)<380 || (w && (bossContains(w,p) ||
        Array.from({length:12},(_,j)=>point(p,j*TAU/12,39)).some(q=>bossContains(w,q))))) continue;
    return p;
  }
  // Everything far off is marked: the clear ground is close under it, below if there is room.
  for (let d=360;d>=150;d-=10) for (let i=0;i<=24;i++) for (const sign of [-1,1]) {
    const p=point(body,Math.PI/2+i*Math.PI/24*sign,d);
    if (courtRatio(p.x,p.y,28)<=1 && !bossContains(w,p) && !Array.from({length:12},(_,j)=>point(p,j*TAU/12,30)).some(q=>bossContains(w,q))) return p;
  }
  throw new RangeError('No clear Journey entry');
}

function gapAreas(p, aim, inner, outer, wedge=.64, count=6) {
  return Array.from({length:count}, (_,i) => {
    const a = aim+i*TAU/count-wedge/2;
    return [...arc(p,outer,a,wedge,12), ...arc(p,inner,a+wedge,-wedge,12)];
  });
}

// Out to one pool beyond the partner, then round the boss: the whole chain stays near the fight and in view.
// Past the bend it only swings outwards, so the ground beside the boss stays a way out.
// Of the two ways round it takes the one with more court, then the upper one, away from both thumbs.
function chainPath(move, boss, target, aim) {
  const turn = Math.max(1,Math.min(move.count-1,Math.ceil((range(boss,target)-move.first)/move.step)));
  const r = move.first+turn*move.step;
  const ways = [1,-1].map(way=>{
    const path = [];
    for (let i=0; i<move.count; i++) {
      const bend = Math.max(0,i-turn)*move.step/r*way, out = Math.min(i,turn)*move.step+move.first, sway = i===turn ? 0 : i%2 ? move.sway : -move.sway;
      const p = i<=turn ? point(point(boss,aim,out),aim+Math.PI/2,sway*way) : point(boss,aim+bend,out+Math.max(0,sway));
      if (courtRatio(p.x,p.y,-move.radius*.5)>1) break;
      path.push(p);
    }
    return path;
  });
  const high = path => path.reduce((sum,p)=>sum+p.y,0)/path.length;
  return ways[0].length!==ways[1].length ? ways[ways[0].length>ways[1].length ? 0 : 1]
    : ways[high(ways[0])<=high(ways[1]) ? 0 : 1];
}

// Dry ground left by a wave. The first patch is the nearest one the partner can
// walk to without rounding the boss; the rest lie across the court. None touches
// a patch of the wave before, and none is under the partner's feet already.
const ring = k => Array.from({length:96},(_,i)=>({x:x+rx*k*Math.cos(i*TAU/96),y:y+ry*k*Math.sin(i*TAU/96)}));
const shore = ring(1);
function dryGround(move, boss, target, old) {
  const r = move.radius, dry = [], away = bearing(boss,target);
  const free = p => courtRatio(p.x,p.y,r+14)<=1 && range(p,boss)>=r+124 && range(p,target)>=r+64 &&
    [...old,...dry].every(q=>range(p,q)>=r+q.r+16);
  const clear = p => {
    const dx=p.x-target.x, dy=p.y-target.y;
    const t=Math.max(0,Math.min(1,((boss.x-target.x)*dx+(boss.y-target.y)*dy)/(dx*dx+dy*dy)));
    return Math.hypot(target.x+dx*t-boss.x,target.y+dy*t-boss.y)>=Math.min(134,range(boss,target)-1);
  };
  const turn = old.length && range(old[0],target)<r*1.6 ? bearing(old[0],target) : away+Math.PI/2;
  // Both thumbs sit along the bottom of the screen. At an equal walk, the patch beside or above the partner wins.
  for (let d=r+66; d<=r+330 && !dry.length; d+=22) for (const low of [r*.4,Infinity]) for (let i=0; i<24 && !dry.length; i++) {
    const p = point(target, turn+(i%2 ? 1 : -1)*Math.ceil(i/2)*TAU/24, d);
    if (p.y-target.y<=low && free(p) && clear(p)) dry.push({...p,r});
  }
  for (let n=1; n<move.patches; n++) {
    let best=null, room=-1;
    for (const d of [.42,.66]) for (let i=0; i<24; i++) {
      const p={x:x+rx*d*Math.cos(i*TAU/24),y:y+ry*d*Math.sin(i*TAU/24)};
      if (!free(p)) continue;
      const gap=Math.min(...dry.map(q=>range(p,q)),620);
      if (gap>room+1e-6) { room=gap; best=p; }
    }
    if (best) dry.push({...best,r});
  }
  return dry;
}

// How a wave closes: the old patches go under first, then the water draws in
// round the new ones. Everything inside a hole is still dry at time t.
export function bossWet(w, t) {
  const k=Math.max(0,Math.min(1,t));
  return { areas:w.areas, holes:w.dry.map(p=>({...p,r:p.r+1500*(1-k)**2.4})),
    flooded:w.old.map(p=>({...p,r:p.r*Math.min(1,k/.3)})).filter(p=>p.r>0) };
}

// Parts of one attack that land on their own beat.
const live = w => w.parts.filter(p=>!p.done).flatMap(p=>p.areas);
function circlePart(p, radius, born, at) {
  return { x:p.x, y:p.y, born, at, done:false, areas:[clip(arc(p,radius,0,TAU,40).slice(1))].filter(a=>a.length>=3) };
}

// A slice, half disc or ring that lands on its own beat. With `turns` the ground of a landed part is safe.
function sector(p, r0, r1, from, arcLength, n=48) {
  const inner = r0>0 ? arc(p,r0,from+arcLength,-arcLength,n) : [{x:p.x,y:p.y}];
  return [clip([...arc(p,r1,from,arcLength,n),...inner])].filter(a=>a.length>=3);
}
function sectorPart(p, r0, r1, from, arcLength, born, at) {
  return { x:p.x, y:p.y, r0, r1, from, arc:arcLength, born, at, done:false, areas:sector(p,r0,r1,from,arcLength) };
}

// A strip of ground along `aim`, `side` px off the line and `width` across.
function lane(p, aim, width, length, side=0, from=0) {
  const l = point(point(p,aim,from), aim-Math.PI/2, width/2-side), r = point(point(p,aim,from), aim+Math.PI/2, width/2+side);
  return [l, point(l, aim, length-from), point(r, aim, length-from), r];
}
// Split ice: one crack runs straight at the partner, so backing off in a line is not enough.
const rays = (move, boss, aim) => Array.from({length:move.rays},(_,i)=>lane(boss,aim+i*TAU/move.rays,move.width,1500,0,move.radius*.72)).map(clip).filter(a=>a.length>=3);

export function bossWarning(move, boss, target, old=[]) {
  const { x, y } = boss, aim = bearing(boss, target);
  const disk = (p) => arc(p, move.radius, 0, TAU, 56).slice(1);
  let areas, centres, parts, dry;
  switch (move.shape) {
    case 'WINGS':
      parts = [-1,0].map((side,i)=>sectorPart(boss,0,move.radius,aim+side*Math.PI/2,Math.PI/2,i*move.gap,move.windup+i*move.gap));
      areas = parts.flatMap(p=>p.areas);
      break;
    case 'CANNONS':
      areas = [-170,170].map(offset=>lane(boss,aim,move.width,move.length,offset));
      break;
    case 'SNUFF': {
      const p = move.lamp ?? target;
      return { x:p.x, y:p.y, shape:move.shape, aim, radius:move.radius, areas:[clip(disk(p))] };
    }
    case 'LANE': {
      areas = [lane(boss,aim,move.width,move.length,0,move.from)];
      break;
    }
    case 'RUSH': areas = [lane(boss,aim,move.width,move.length)]; break;
    // A row of shields across the court with one place left open, next to the partner and on the side with more court.
    case 'WALL': {
      const beside = way => point(target,aim+Math.PI/2,way*move.width);
      const open = courtRatio(beside(1).x,beside(1).y)<=courtRatio(beside(-1).x,beside(-1).y) ? 1 : -1;
      areas = Array.from({length:move.count},(_,i)=>i-(move.count-1)/2).filter(i=>i!==open).map(i=>lane(boss,aim,move.width,move.length,i*move.width));
      break;
    }
    // The shield comes down, then the ice gives.
    case 'CRACK':
      parts = [circlePart(boss,move.radius,0,move.windup),
        { x, y, rays:true, aim, n:move.rays, born:move.gap, at:move.windup+move.gap, done:false, areas:rays(move,boss,aim) }];
      areas = parts.flatMap(p=>p.areas);
      break;
    case 'FALL': {
      // Two separate fruit shadows, never a wall across the court.
      const a = point(target, aim+Math.PI/2, move.radius*2.22);
      const b = point(target, aim-Math.PI/2, move.radius*2.22);
      const room = p => 1-courtRatio(p.x,p.y);
      centres = [{ x:target.x, y:target.y }, room(a)>room(b) ? a : b];
      areas = centres.map(disk);
      break;
    }
    case 'GAPS':
      areas = gapAreas(boss, aim, move.inner, move.outer, move.wedge, move.count);
      break;
    case 'ARC': areas = [[{x,y}, ...arc(boss, move.radius, aim-move.arc/2, move.arc, 32)]]; break;
    case 'CHASE': case 'BREACH': case 'DISC': areas = [disk(boss)]; break;
    case 'TAIL': areas = [[...arc(boss,move.outer,aim-move.arc/2,move.arc,36), ...arc(boss,move.inner,aim+move.arc/2,-move.arc,36)]]; break;
    case 'CHAIN':
      parts = chainPath(move,boss,target,aim).map((p,i)=>circlePart(p,move.radius,0,move.windup+i*move.gap));
      areas = parts.flatMap(p=>p.areas);
      break;
    case 'TRAIL': parts = [circlePart(target,move.radius,0,move.windup)]; areas = parts[0].areas; break;
    // Its own right foot first, then the lame left. The line lies just past the partner, one step away.
    case 'FEET':
      parts = [-move.lead, Math.PI-move.lead].map((from,i)=>sectorPart(boss,0,move.radius,aim+from,Math.PI,i*move.gap,move.windup+i*move.gap));
      areas = parts.flatMap(p=>p.areas);
      break;
    case 'ROLL':
      parts = Array.from({length:move.count},(_,i)=>sectorPart(boss,move.inner+i*move.band,move.inner+(i+1)*move.band,aim,TAU,i*move.gap,move.windup+i*move.gap))
        .filter(p=>p.areas.length);
      areas = parts.flatMap(p=>p.areas);
      break;
    // Rings that close in: what lies farthest out is struck first, and the ground by the boss never. The outermost
    // edge is one step inside the partner, and a ring that has fallen is safe again.
    case 'CLOSE': {
      const count = Math.max(move.count,Math.ceil((range(boss,target)-90-move.inner)/move.band)+1);
      parts = Array.from({length:count},(_,i)=>{
        const r0 = i===count-1 ? move.inner : Math.max(range(boss,target)-90,move.inner+(move.count-1)*move.band)-i*move.band;
        return { r0, i };
      }).map(({r0,i},_,all)=>sectorPart(boss,r0,i ? all[i-1].r0 : 2400,aim,TAU,i*move.gap,move.windup+i*move.gap));
      areas = parts.flatMap(p=>p.areas);
      break;
    }
    // It comes down where the partner stands now, as far out as its body fits.
    case 'DIVE': {
      const k = Math.max(1,courtRatio(target.x,target.y,140));
      centres = [{ x:court.x+(target.x-court.x)/k, y:court.y+(target.y-court.y)/k }];
      areas = [disk(centres[0])];
      break;
    }
    case 'FAN':
      parts = Array.from({length:move.count},(_,i)=>sectorPart(boss,0,move.radius,aim+((move.count-2)/2-i)*move.arc+(move.lead ?? 0),move.arc,i*move.gap,move.windup+i*move.gap));
      areas = parts.flatMap(p=>p.areas);
      break;
    // The last phase's big one: the whole court but its outermost ring. Measured from the court, not from the boss.
    case 'ALL': areas = [ring(move.reach)]; break;
    case 'UNDERTOW': areas = [shore]; dry = dryGround(move,boss,target,old); break;
    default: throw new RangeError('Unknown Journey attack '+move.shape);
  }
  const w = { x, y, aim, shape:move.shape, radius:move.radius, arc:move.arc, inner:move.inner, outer:move.outer, count:move.count,
    width:move.width, length:move.length, wedge:move.wedge, reach:move.reach, centres, areas:dry||parts ? areas : areas.map(clip).filter(p => p.length>=3) };
  if (dry) Object.assign(w,{dry,old:old.map(p=>({...p}))});
  if (parts) Object.assign(w,{parts,clock:0,span:parts.at(-1).at+(move.shape==='TRAIL' ? (move.count-1)*move.gap : 0)});
  return w;
}

const middle = poly => ({ x:poly.reduce((v,q)=>v+q.x,0)/poly.length, y:poly.reduce((v,q)=>v+q.y,0)/poly.length });
// The part of a strip the ink has reached, running out from p along `aim`.
function upTo(line, p, aim, t) {
  const dx=Math.cos(aim), dy=Math.sin(aim), project=q=>(q.x-p.x)*dx+(q.y-p.y)*dy;
  const along=line.map(project), near=Math.max(0,Math.min(...along)), stop=near+(Math.max(...along)-near)*t;
  const out=[];
  let a=line.at(-1), u=project(a);
  for (const b of line) {
    const v=project(b);
    if ((v<=stop)!==(u<=stop)) {
      const f=(stop-u)/(v-u);
      out.push({x:a.x+(b.x-a.x)*f, y:a.y+(b.y-a.y)*f});
    }
    if (v<=stop) out.push(b);
    a=b; u=v;
  }
  return out;
}

// The moving ink is strictly inside the advertised footprint. Grow the
// concave sectors from the safe bore before clipping to the play surface.
export function bossFill(w, t) {
  if (t >= 1) return w.areas;
  if (t <= 0) return [];
  if (w.parts) return w.parts.filter(p=>!p.done && p.born<=w.span*t).flatMap(p=>{
    const k=Math.min(1,(w.span*t-p.born)/(p.at-p.born));
    if (!(k>0)) return [];
    if (p.arc) return sector(p,p.r0,p.r0+(p.r1-p.r0)*k,p.from,p.arc);
    if (p.rays) return p.areas.map(a=>upTo(a,p,bearing(p,middle(a)),k)).filter(a=>a.length>=3);
    return p.areas.map(poly=>{
      const cx=poly.reduce((v,q)=>v+q.x,0)/poly.length, cy=poly.reduce((v,q)=>v+q.y,0)/poly.length;
      return poly.map(q=>({x:cx+(q.x-cx)*k,y:cy+(q.y-cy)*k}));
    });
  });
  if (w.shape === 'UNDERTOW') return [];
  if (w.shape === 'ALL') return [ring(w.reach*t)];
  if (w.shape === 'TAIL') {
    const r=w.inner+(w.outer-w.inner)*t, a=w.aim-w.arc/2;
    return [clip([...arc(w,r,a,w.arc,36),...arc(w,w.inner,a+w.arc,-w.arc,36)])].filter(p=>p.length>=3);
  }
  if (w.shape === 'GAPS') {
    return gapAreas(w,w.aim,w.inner,w.inner+(w.outer-w.inner)*t,w.wedge,w.count).map(clip).filter(a=>a.length>=3);
  }
  if (w.shape === 'CANNONS' || w.shape === 'LANE' || w.shape === 'RUSH' || w.shape === 'WALL') return w.areas.map(a=>upTo(a,w,w.aim,t)).filter(a=>a.length>=3);
  // The arc and disks remain convex after clipping. A fruit centre may
  // itself be beyond the court, so start at the clipped disk's centroid.
  return w.areas.map(poly=>{
    let x=w.x, y=w.y;
    if (w.shape==='FALL' || w.shape==='DIVE') {
      x=0; y=0;
      for (const p of poly) { x+=p.x/poly.length; y+=p.y/poly.length; }
    }
    return poly.map(p=>({x:x+(p.x-x)*t,y:y+(p.y-y)*t}));
  });
}

export function bossContains(warning, p) {
  if (warning.dry?.some(q=>range(p,q)<q.r)) return false;
  return warning.areas.some(poly => {
    let inside = false, a = poly.at(-1);
    for (const b of poly) {
      if ((b.y>p.y) !== (a.y>p.y) && p.x < (a.x-b.x)*(p.y-b.y)/(a.y-b.y)+b.x) inside = !inside;
      a = b;
    }
    return inside;
  });
}

export function bossReplayInput(input) {
  const key = n => Number.isFinite(n) ? Math.round(n*1000)/1000 : n;
  return { ...input, moveX:key(input.moveX), moveY:key(input.moveY),
    aimX:key(input.aimX)||null, aimY:key(input.aimY)||null };
}

export function createBossFight(spec, body, player, { emit, damage, perfectDodge, facing8 }) {
  const home = { x:body.x, y:body.y }, tempo = spec.tempo ?? 1;
  const state = { tier:spec.tier ?? 'NORMAL', leash:spec.leash, phase:1, action:'ENTER', left:0, age:0, serial:0, warning:null, impact:null, multiplier:spec.armor, kneel:false, endured:false };
  let anchor = home;
  let string = 0, index = 0, stepFrom, stepTo, duration, autoGoal, dry = [], rush = null, dive = null, rang = 0, strings = 0;
  if (spec.shield) state.face = bearing(body,player);
  // One lamp of five is lit, the next one every other string: a neighbour, the one with him farther off.
  const lampAt = i => ({ index:i, r:spec.lamps.radius, x:x+rx*spec.lamps.ring*Math.cos(Math.PI/2+i*TAU/spec.lamps.count), y:y+ry*spec.lamps.ring*Math.sin(Math.PI/2+i*TAU/spec.lamps.count) });
  if (spec.rage) spec={...spec,moves:{...spec.moves,...spec.rage}};
  const rageMoves = ['wings','cannons','snuff'];
  const challenge = spec.lamps && state.tier !== 'NORMAL';
  if (spec.lamps) Object.assign(state,{lamp:lampAt(0), grace:3, sparks:3, lit:true, rage:false});
  if (challenge && spec.rage) {
    state.reserve = Math.round(body.maxHp*.30);
    body.maxHp = body.hp = Math.round(body.maxHp*.90);
  }
  const inLight = (p=player) => range(state.lamp,p)<=state.lamp.r;
  const release = p => state.warning?.shape==='ALL' ? 1 : inLight(p) ? spec.lamps.lit : spec.lamps.dark;
  const moveSpec = () => state.move==='snuff' ? {...spec.moves.snuff,lamp:state.lamp} : spec.moves[state.move];
  // A conservative detour round the solid body on the way to the near rim.
  function walkingTime() {
    const l=state.lamp, d=range(player,l), r=body.radius+player.radius+8;
    const along=Math.max(0,Math.min(d-l.r,((body.x-player.x)*(l.x-player.x)+(body.y-player.y)*(l.y-player.y))/(d||1)));
    const obstructed=range(point(player,bearing(player,l),along),body)<r;
    return Math.max(3,.3+(d-l.r+(obstructed ? Math.PI*r : 0))/183);
  }
  let protectedWalk=false, nextTick=0;
  function relight() {
    if (!spec.lamps) return;
    state.grace=walkingTime();
    state.sparks=3;
    state.ash=nextTick=0;
  }
  function overlaps(w,l) {
    return bossContains(w,l) || w.areas.some(poly=>poly.some((p,i)=>{
      const q=poly[(i+1)%poly.length], d=range(p,q);
      const t=Math.max(0,Math.min(d,((l.x-p.x)*(q.x-p.x)+(l.y-p.y)*(q.y-p.y))/(d||1)));
      return range(point(p,bearing(p,q),t),l)<=l.r;
    }));
  }
  function shadows(dt) {
    if (!spec.lamps) return;
    const lit=inLight();
    if (lit!==state.lit && state.warning?.shape!=='ALL') cue(lit?'RETURN':'LEAVE');
    state.lit=lit;
    const paused=player.recall || state.action==='REST' || protectedWalk;
    if (lit || paused) { relight(); return; }
    if (!challenge) return;
    const before=state.grace;
    state.grace=Math.max(0,before-dt);
    state.sparks=Math.min(3,Math.ceil(state.grace-1e-8));
    if (before>.50000001 && state.grace<=.50000001) cue('INHALE');
    if (state.grace>1e-8 || (nextTick-=dt)>1e-8) return;
    nextTick=1;
    state.ash=true;
    const loss=Math.min(player.hp-1,player.maxHp*(state.tier==='HARD'?.01:.015));
    if (loss>0) { player.hp-=loss; cue('ASH'); }
  }
  function previewLamp() {
    if (state.nextLamp) return;
    const n=spec.lamps.count, [a,b]=[1,n-1].map(d=>lampAt((state.lamp.index+d)%n));
    state.nextLamp=Math.abs(range(a,body)-range(b,body))<60 ? (state.serial%2?a:b) : range(a,body)>range(b,body)?a:b;
    state.wickAge=0;
    cue('WICK');
  }
  function changeLamp() {
    state.previousLamp=state.lamp;
    state.lamp=state.nextLamp;
    state.nextLamp=null;
    state.changeAge=0;
    relight();
    cue('LAMP');
  }
  function transform() {
    if (!state.reserve || state.rage) return false;
    state.warning=state.impact=state.nextLamp=null;
    state.endured=false;
    state.move=null;
    enter('TRANSFORM',LAMP_RISE.end);
    cue('BREAK');
    return true;
  }
  function transformStep(dt,skip) {
    const before=state.age;
    const skipTo=LAMP_RISE.end-.25;
    // A skip after the burst says so: its music hit has already landed and must not be asked for twice.
    if (skip && before<skipTo) { state.skippedRise=true; state.age=skipTo; cue('SKIP',before>=LAMP_RISE.burst ? 'late' : null); }
    else state.age+=dt;
    state.left=Math.max(0,LAMP_RISE.end-state.age);
    for (const [at,beat,part] of riseBeats) {
      if (before>=at-1e-8 || state.age<at-1e-8) continue;
      if (beat==='STAND') {
        state.upright=true;
        body.hp=body.maxHp=state.reserve;
        state.reserve=0;
      }
      if (!state.skippedRise || beat==='STAND') cue(beat,part);
    }
    if (state.left>1e-8) return;
    state.rage=true;
    protectedWalk=false;
    relight();
    string=index=0;
    walk();
    cue('READY');
  }
  const current = () => spec.phases[state.phase-1].strings[string];
  const cue = (beat,part) => emit({ type:'BOSS_BEAT', beat, ...(part==null ? {} : {part}), phase:state.phase, move:state.move,
    shape:spec.moves[state.move]?.shape, windup:spec.moves[state.move]?.windup, x:body.x, y:body.y });
  function enter(action, seconds) {
    state.action = action;
    state.preview = null;
    state.age = 0;
    state.left = duration = seconds;
    const shape = spec.moves[state.move]?.shape;
    state.submerged = shape === 'BREACH' && (action === 'WALK' || action === 'WARN') || shape === 'DIVE' && action === 'WARN'; // out of reach: under the water, or up in the air
    state.kneel = action === 'REST' && state.endured;
    state.multiplier = state.submerged ? 0 : state.kneel ? spec.kneel.vulnerability : action === 'REST' ? spec.vulnerability : spec.armor;
    body.vx = body.vy = 0;
  }
  function walk() {
    state.move = state.rage ? rageMoves[string] : current()[index];
    state.flit = false;
    if (spec.lamps && !index && !state.rage) strings++;
    const shape = spec.moves[state.move].shape, chase = shape === 'CHASE' || shape === 'BREACH';
    enter('WALK', state.rage ? 1 : (chase || !index ? 1.14 : spec.link ?? .36)/tempo);
    stepFrom = { x:body.x, y:body.y };
    const turn = state.serial%2 ? 1 : -1;
    const angle = bearing(body, player) + (chase ? 0 : turn*(range(body,player)<210 ? 1.7 : .43));
    // The big one is always called from the middle of the court.
    if (shape === 'ALL') { stepTo = home; return; }
    // Come near and it is off to the other side, over your head. From wherever it dived it flies back to its own ground.
    const near = spec.shy && range(body,player)<spec.shy, back = range(home,body)-spec.leash;
    if (near || back>1) {
      const far = bearing(player,home)+turn*.5;
      stepTo = point(home,range(player,home)<40 ? angle+Math.PI : far,spec.leash);
      state.left = duration = Math.max(duration,range(stepTo,body)/620/tempo);
      state.flit = true;
      return;
    }
    const dest = point(body, angle, spec.stride*duration*tempo*(chase ? 2.3 : 1));
    stepTo = point(home, bearing(home,dest), Math.min(spec.leash, range(home,dest)));
    if (range(stepTo,body)<24) stepTo = point(home, bearing(home,body)+turn*.52, spec.leash*.83);
  }
  function face(angle) {
    state.face = angle;
    body.facing8 = facing8(angle);
    if (Math.abs(Math.cos(angle))>.03) body.facing = Math.cos(angle)>0 ? 1 : -1;
  }
  function fade(dt) {
    state.age += dt;
    if (state.impact && (state.impact.age += dt) >= .66) state.impact = null;
  }
  function strike(w, area) {
    const move = spec.moves[state.move], sweep = move.shape==='ALL';
    if (sweep || move.shape==='SNUFF') state.endured = true; // until it is seen to hurt: behind a guard or out on the rim, the gatekeeper has spent itself for nothing
    if (w.struck || !bossContains(area,player)) return;
    w.struck = true;
    if (player.dashGrace>0 && !sweep) perfectDodge(area.x,area.y);
    else if (damage(Math.round(player.maxHp*move.damage),area,{ sweep, lethal:spec.lethal===true })) state.endured = false;
  }
  // Each part lands where it was drawn. A trail drops its next ring where the partner stands now.
  function beats(dt) {
    const w = state.warning, move = spec.moves[state.move];
    w.clock += dt;
    while (move.shape==='TRAIL' && w.parts.length<move.count && w.clock+1e-8>=w.parts.length*move.gap) {
      const born = w.parts.length*move.gap;
      w.parts.push(circlePart(player,move.radius,born,born+move.windup));
    }
    w.parts.forEach((p,i)=>{
      if (p.done || w.clock+1e-8<p.at) return;
      p.done = true;
      state.impact = { ...w, x:p.x, y:p.y, areas:p.areas, part:i, age:0 };
      cue('LAND',i);
      strike(w,{ x:p.x, y:p.y, areas:p.areas });
    });
    w.areas = live(w);
  }
  function step(dt) {
    if (body.hp<=0) return;
    fade(dt);
    rang = Math.max(0,rang-dt);
    if (player.hp<=0 || body.homeRun) {
      state.warning = null;
      enter('ENTER',0);
      return;
    }
    if (spec.lamps) {
      shadows(dt);
      if (state.previousLamp && (state.changeAge+=dt)>.8) state.previousLamp=null;
      if (state.nextLamp) {
        state.wickAge+=dt;
        if (state.wickAge>=.25-1e-8 && state.wickAge-dt<.25-1e-8) cue('WICK');
      }
      if (state.action==='REST' && state.left<=1.000001 && (state.rage ? state.move!=='snuff' : strings>=spec.lamps.every)) previewLamp();
      if (state.action==='WARN') {
        const times={wings:[.85,1.65],cannons:[.9],snuff:[1.35],spears:[duration-.36]}[state.move];
        times?.forEach((at,i)=>{if(state.age>=at-1e-8 && state.age-dt<at-1e-8) cue('RELEASE',i);});
      }
    }
    state.left = Math.max(0, state.left-dt);
    if (state.action === 'WALK') {
      const t = 1-state.left/duration;
      // Two weight transfers per long stride, one for the short connecting step.
      const steps = duration > .5 ? 2 : 1;
      const k = t - Math.sin(TAU*steps*t)/(TAU*steps);
      const foot = t*steps+.24;
      if (Math.floor(foot-dt*steps/duration) < Math.floor(foot)) cue('STEP');
      const x = stepFrom.x+(stepTo.x-stepFrom.x)*k, y = stepFrom.y+(stepTo.y-stepFrom.y)*k;
      body.vx = (x-body.x)/dt; body.vy = (y-body.y)/dt;
      body.x=x; body.y=y; anchor = {x,y};
      face(bearing(stepFrom,stepTo));
    }
    // Behind its shield it goes where it struck, and stays on its own ground.
    if (state.action==='LAND' && rush) {
      const k = 1-(state.left/duration)**2, p = { x:rush.from.x+(rush.to.x-rush.from.x)*k, y:rush.from.y+(rush.to.y-rush.from.y)*k };
      body.vx = (p.x-body.x)/dt; body.vy = (p.y-body.y)/dt;
      body.x=p.x; body.y=p.y; anchor = p;
    }
    // Show the director the pending footprint from the end of the stride.
    // Aim can still track the player until the actual WARN locks it.
    if (state.action==='WALK') state.preview=bossWarning(moveSpec(),stepTo,player,dry);
    if (state.action==='WARN' && state.warning.parts) beats(dt);
    // Aloft, then straight down onto the mark.
    if (state.action==='WARN' && state.warning.shape==='DIVE') {
      const k = Math.min(1,state.age/(duration*.7))**2, to = state.warning.centres[0];
      body.x = dive.x+(to.x-dive.x)*k; body.y = dive.y+(to.y-dive.y)*k; anchor = { x:body.x, y:body.y };
    }
    if (state.left > 1e-8 && state.action !== 'ENTER') return;
    if (state.action === 'WARN') {
      const w = state.warning;
      if (!w.parts) state.impact = { ...w, age:0 };
      state.warning = null;
      if (w.dry) state.dry = dry = w.dry;
      if (!w.parts) {
        cue('LAND');
        strike(w,w);
      }
      if (state.move==='snuff') changeLamp();
      enter('LAND',state.rage ? .25 : .32/tempo);
      rush = null;
      if (w.shape==='RUSH') {
        let d = spec.moves[state.move].stop;
        while (d>0 && range(point(body,w.aim,d),home)>spec.leash) d -= 6;
        rush = { from:{ x:body.x, y:body.y }, to:point(body,w.aim,Math.max(0,d)) };
      }
      return;
    }
    if (state.action==='REST' && spec.lamps) {
      if (state.nextLamp) { changeLamp(); strings=0; }
      relight();
    }
    const next = !state.rage && spec.phases[state.phase];
    if (next && body.hp <= body.maxHp*next.hp) {
      state.phase++; string = index = 0;
      enter('PHASE',.82); cue('PHASE'); return;
    }
    if (state.action === 'WALK') {
      const move = spec.moves[state.move];
      state.serial++;
      const w = bossWarning(moveSpec(),body,player,dry);
      if (spec.lamps) {
        if (state.move==='snuff') previewLamp();
        protectedWalk ||= ['ALL','UNDERTOW','SNUFF'].includes(w.shape) || inLight() && overlaps(w,state.lamp);
      }
      state.warning = { ...w, windup:w.span??move.windup, serial:state.serial };
      face(state.warning.aim);
      dive = { x:body.x, y:body.y };
      autoGoal = null;
      enter('WARN',state.warning.windup); cue('WARN'); return;
    }
    if (state.action === 'LAND' && (state.rage || ++index >= current().length)) {
      const rest = state.endured ? spec.kneel.seconds : spec.moves[state.move].rest ?? spec.rest;
      string = (string+1)%(state.rage ? rageMoves.length : spec.phases[state.phase-1].strings.length);
      protectedWalk=false;
      index = 0;
      enter('REST',state.rage || state.endured ? rest : rest/tempo); cue(state.kneel ? 'KNEEL' : 'REST'); state.endured = false; return;
    }
    walk();
  }
  // What a blow from `from` does to it. A raised shield covers its front, a wind takes the weight out of what comes
  // from afar, the dark hides him from whoever does not stand in the lamplight; all of it is gone while he lies open.
  function taken(from, power) {
    const f = spec.shield, g = spec.wind, lamp = state.lamp;
    if (!f && !g && !lamp || state.submerged || state.action==='REST') return state.multiplier;
    if (lamp) {
      const share=power ?? release(from);
      return share===spec.lamps.dark ? turned(from,share) : share;
    }
    if (g) return range(body,from)<=g.range ? g.near : turned(from,g.far);
    const turn = Math.abs(Math.atan2(Math.sin(bearing(body,from)-state.face),Math.cos(bearing(body,from)-state.face)));
    if (turn>f.arc/2) return f.back;
    return turned(from,f.front);
  }
  // A blow that hardly marks it rings, at most every third of a second.
  function turned(from, share) {
    if (!rang) { rang = .3; emit({ type:'BOSS_BEAT', beat:'BLOCK', phase:state.phase, move:state.move, angle:bearing(body,from), x:body.x, y:body.y }); }
    return share;
  }
  // Anchor the trunk independently of knockback/grab animations. A dash can
  // cross the trunk. On ordinary contact slide the partner around its roots.
  function settle() {
    body.kbx = body.kby = body.airZ = 0;
    body.air = null;
    body.x=anchor.x; body.y=anchor.y;
    const pad=player.radius*.8, ratio=courtRatio(player.x,player.y,pad);
    if (ratio>1) {
      player.x=x+(player.x-x)/ratio;
      player.y=y+(player.y-y)/ratio;
    }
    if (state.submerged) return;
    if (player.hp<=0 || player.state==='DASH' || player.lunge || player.air) return;
    const min = body.radius+player.radius+6;
    if (range(body,player)<min) Object.assign(player, point(body,bearing(body,player),min));
  }
  // After a short reaction delay. Choose the
  // nearest clear point on a walkable spoke. Leave attacks to the relay AI.
  // AUTO misses every third tell: it can finish an easy stage, but a gatekeeper has to be beaten by hand.
  const reads = serial => serial%3!==0;
  // A move once begun is played to its end, so AUTO starts none while the ground it has read is still live under it.
  const calm = input => ({ ...input, cast:null, ult:false, fire:false, tactical:false, dash:false });
  function assist(input) {
    const w = state.warning;
    if (!w && state.lamp && state.action==='WALK' && !inLight()) {
      const a=bearing(player,state.lamp);
      return {...input,moveX:Math.cos(a),moveY:Math.sin(a)};
    }
    if (w?.reach) return sweeping(w,input);
    if (!w || !reads(w.serial) || state.left > w.windup-.23) return input;
    if (w.parts?.[0].arc) return crossing(w,input);
    if (w.dry && !autoGoal && bossContains(w,player)) autoGoal = [...w.dry].sort((a,b)=>range(a,player)-range(b,player))[0];
    if (w.parts && autoGoal && bossContains(w,autoGoal)) autoGoal = null;
    if (!autoGoal && bossContains(w,player)) {
      for (let d=63; d<=315 && !autoGoal; d+=21) for (let i=0; i<16; i++) {
        const p = point(player,i*TAU/16,d);
        if (courtRatio(p.x,p.y,26)>1 ||
            range(p,body)<body.radius+32 || bossContains(w,p)) continue;
        autoGoal=p; break;
      }
    }
    if (!autoGoal) return input;
    const still = bossContains(w,player) ? calm(input) : { ...input, dash:false };
    if (state.left<.12 && bossContains(w, player) && player.dashCharges) return { ...still, dash:true };
    const d = Math.max(25,range(player,autoGoal));
    return { ...still, moveX:(autoGoal.x-player.x)/d, moveY:(autoGoal.y-player.y)/d };
  }
  // Nothing but a raised guard or the outer ring answers the big one. AUTO guards when it can and runs when it cannot.
  function sweeping(w, input) {
    if (state.left > w.windup-.23) return input;
    const rest = calm(input);
    if ((player.guardTimer ?? 0)>0 || (player.barrier ?? 0)>0) return { ...rest, moveX:0, moveY:0 };
    if ((player.guardCooldown ?? 0) <= Math.max(0,state.left-.3)) return state.left>2.6 ? { ...input, dash:false }
      : { ...rest, moveX:0, moveY:0, guard:state.left<.3 };
    // Once on the ring it stays there until the blow has landed.
    if (courtRatio(player.x,player.y)>(1+w.reach)/2-.01) return { ...rest, moveX:0, moveY:0 };
    const dx = (player.x-x)/rx, dy = (player.y-y)/ry, d = Math.hypot(dx*rx,dy*ry) || 1;
    return { ...rest, moveX:d>1 ? dx*rx/d : 0, moveY:d>1 ? dy*ry/d : 1, dash:player.dashCharges>0 };
  }

  // Ground that was just struck is safe, so leave only what lands on the partner next and what follows at once.
  function crossing(w, input) {
    const due = w.parts.filter(p=>!p.done && bossContains(p,player)).sort((a,b)=>a.at-b.at)[0];
    if (due) input = calm(input);
    if (!due) {
      const step = point(player,bearing(player,body),48);
      return bossContains(w,step) ? { ...input, moveX:0, moveY:0, dash:false } : input;
    }
    const left = due.at-w.clock, bad = w.parts.filter(p=>!p.done && p.at<due.at+.3);
    for (let d=12; d<=330; d+=12) for (let i=0; i<24; i++) {
      const p = point(player,i*TAU/24,d);
      if (courtRatio(p.x,p.y,26)>1 || range(p,body)<body.radius+27 || bad.some(q=>bossContains(q,p) || bossContains(q,point(p,i*TAU/24,-10)) || bossContains(q,point(p,i*TAU/24,10)))) continue;
      if (left<.12 && player.dashCharges) return { ...input, moveX:(p.x-player.x)/d, moveY:(p.y-player.y)/d, dash:true };
      return { ...input, moveX:(p.x-player.x)/d, moveY:(p.y-player.y)/d, dash:false };
    }
    return input;
  }
  // A fixed-step epilogue. Only the answer and the repeat-view skip are
  // recorded inputs. No combat time, damage or status ticks during the hold.
  function lock(slot,timeSeconds,fainted) {
    body.hp=1;
    player.hp=Math.max(1,player.hp);
    state.move=state.warning=state.impact=state.nextLamp=null;
    enter('LOCK',0);
    state.rescue={slot,partnerId:player.partnerId,tick:0,knocks:0,release:null,
      fromX:player.x,fromY:player.y,bossX:body.x,bossY:body.y};
    emit({type:'BOSS_BEAT',beat:'LOCK',x:body.x,y:body.y,
      victory:{outcome:'VICTORY',timeSeconds,fainted}});
  }
  function rescueStep(answer,skip) {
    const film=state.rescue;
    const frame=++film.tick;
    state.age=frame/60;
    if(skip) { film.skipped=true; return true; }
    if(frame===45) cue('SEIZE');
    if(frame===139) cue('VOICE');
    if(frame===360 || frame===383) cue('KNOCK');
    if(frame>=390 && film.release===null) {
      if(answer) {
        film.knocks++;
        film.echo=frame;
        cue('ANSWER');
      }
      if(film.knocks===2 || frame>=714) {
        film.release=frame;
        cue('WILL');
      }
    }
    if(film.release===null) return false;
    const elapsed=frame-film.release;
    if(elapsed===RESCUE_CHARGE) cue('CHARGE');
    if(elapsed===RESCUE_EXPEL) cue('EXPEL');
    if(elapsed===226) cue('RETURN');
    return elapsed>=327;
  }
  function end(winner) {
    state.nextLamp=state.warning=null;
    enter((winner ? winner==='player' : body.hp<=0) ? 'DOWN' : 'WIN',0);
  }
  return { state, lock, rescueStep, step, settle, assist, taken, end, fade, release, transform, transformStep, relight };
}

