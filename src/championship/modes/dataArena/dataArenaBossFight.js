// The simulation, renderer and accessibility tests all consume the same
// clipped polygons. Damage tests the ground contact point, never sprite bounds.
const TAU = 2 * Math.PI;
const point = (p, a, d) => ({ x: p.x + Math.cos(a)*d, y: p.y + Math.sin(a)*d });
const bearing = (p, q) => Math.atan2(q.y-p.y, q.x-p.x);
const range = (p, q) => Math.hypot(q.x-p.x, q.y-p.y);
const arc = (p, radius, a, width, n) => Array.from({ length: n+1 }, (_, i) => point(p, a+width*i/n, radius));

// One hill size for Journey. Coordinates are feet. Grid SOLID guards the
// bounding box. The same ellipse limits walks, dashes and projected tells.
const x=1184, y=768, rx=1152, ry=736;
export const court=Object.freeze({x,y,rx,ry,left:x-rx,right:x+rx,top:y-ry,bottom:y+ry,entry:672});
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
  for(let i=0;i<=24;i++) for(const sign of [-1,1]) {
    const a=i*.045*sign;
    const p={x:x+(rx-64)*Math.sin(a),y:y+court.entry*Math.cos(a)};
    if (range(p,body)<460 || (w && (bossContains(w,p) ||
        Array.from({length:12},(_,j)=>point(p,j*TAU/12,39)).some(q=>bossContains(w,q))))) continue;
    return p;
  }
  throw new RangeError('No clear Journey entry');
}

function gapAreas(p, aim, inner, outer) {
  return Array.from({length:6}, (_,i) => {
    const a = aim+i*TAU/6-.32;
    return [...arc(p,outer,a,.64,12), ...arc(p,inner,a+.64,-.64,12)];
  });
}

export function bossWarning(move, boss, target) {
  const { x, y } = boss, aim = bearing(boss, target);
  const disk = (p) => arc(p, move.radius, 0, TAU, 56).slice(1);
  let areas, centres;
  switch (move.shape) {
    case 'LANE': {
      const l = point(boss, aim-Math.PI/2, move.width/2);
      const r = point(boss, aim+Math.PI/2, move.width/2);
      areas = [[l, point(l, aim, move.length), point(r, aim, move.length), r]];
      break;
    }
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
      areas = gapAreas(boss, aim, move.inner, move.outer);
      break;
    case 'ARC': areas = [[{x,y}, ...arc(boss, move.radius, aim-move.arc/2, move.arc, 32)]]; break;
    case 'CHASE': areas = [disk(boss)]; break;
    default: throw new RangeError('Unknown Journey attack '+move.shape);
  }
  return { x, y, aim, shape:move.shape, radius:move.radius, arc:move.arc, inner:move.inner, outer:move.outer,
    width:move.width, length:move.length, centres, areas:areas.map(clip).filter(p => p.length>=3) };
}

// The moving ink is strictly inside the advertised footprint. Grow the
// concave sectors from the safe bore before clipping to the play surface.
export function bossFill(w, t) {
  if (t >= 1) return w.areas;
  if (t <= 0) return [];
  if (w.shape === 'GAPS') {
    return gapAreas(w,w.aim,w.inner,w.inner+(w.outer-w.inner)*t).map(clip).filter(a=>a.length>=3);
  }
  if (w.shape === 'LANE') {
    const dx=Math.cos(w.aim), dy=Math.sin(w.aim);
    const project=p=>(p.x-w.x)*dx+(p.y-w.y)*dy;
    const line=w.areas[0], stop=Math.max(...line.map(project))*t;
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
    return [out];
  }
  // The arc and disks remain convex after clipping. A fruit centre may
  // itself be beyond the court, so start at the clipped disk's centroid.
  return w.areas.map(poly=>{
    let x=w.x, y=w.y;
    if (w.shape==='FALL') {
      x=0; y=0;
      for (const p of poly) { x+=p.x/poly.length; y+=p.y/poly.length; }
    }
    return poly.map(p=>({x:x+(p.x-x)*t,y:y+(p.y-y)*t}));
  });
}

export function bossContains(warning, p) {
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
  const home = { x:body.x, y:body.y };
  const state = { leash:spec.leash, phase:1, action:'ENTER', left:0, age:0, serial:0, warning:null, impact:null, multiplier:1 };
  let anchor = home;
  let string = 0, index = 0, stepFrom, stepTo, duration, autoGoal;
  const current = () => spec.phases[state.phase-1].strings[string];
  const cue = (beat) => emit({ type:'BOSS_BEAT', beat, phase:state.phase, move:state.move,
    shape:spec.moves[state.move]?.shape, windup:spec.moves[state.move]?.windup, x:body.x, y:body.y });
  function enter(action, seconds) {
    state.action = action;
    state.preview = null;
    state.age = 0;
    state.left = duration = seconds;
    state.multiplier = action === 'REST' ? spec.vulnerability : 1;
    body.vx = body.vy = 0;
  }
  function walk() {
    state.move = current()[index];
    const chase = spec.moves[state.move].shape === 'CHASE';
    enter('WALK', chase ? 1.14 : index ? .36 : 1.14);
    stepFrom = { x:body.x, y:body.y };
    const turn = state.serial%2 ? 1 : -1;
    const angle = bearing(body, player) + (chase ? 0 : turn*(range(body,player)<210 ? 1.7 : .43));
    const dest = point(body, angle, spec.stride*duration*(chase ? 2.3 : 1));
    stepTo = point(home, bearing(home,dest), Math.min(spec.leash, range(home,dest)));
    if (range(stepTo,body)<24) stepTo = point(home, bearing(home,body)+turn*.52, spec.leash*.83);
  }
  function face(angle) {
    body.facing8 = facing8(angle);
    if (Math.abs(Math.cos(angle))>.03) body.facing = Math.cos(angle)>0 ? 1 : -1;
  }
  function fade(dt) {
    state.age += dt;
    if (state.impact && (state.impact.age += dt) >= .66) state.impact = null;
  }
  function step(dt) {
    if (body.hp<=0) return;
    fade(dt);
    if (player.hp<=0 || body.homeRun) {
      state.warning = null;
      enter('ENTER',0);
      return;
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
    // Show the director the pending footprint from the end of the stride.
    // Aim can still track the player until the actual WARN locks it.
    if (state.action==='WALK') state.preview=bossWarning(spec.moves[state.move],stepTo,player);
    if (state.left > 1e-8 && state.action !== 'ENTER') return;
    if (state.action === 'WARN') {
      const w = state.warning;
      state.impact = { ...w, age:0 };
      state.warning = null;
      cue('LAND');
      if (bossContains(w,player)) {
        if (player.dashGrace>0) perfectDodge(w.x,w.y);
        else damage(Math.round(player.maxHp*spec.moves[state.move].damage),w);
      }
      enter('LAND',.32);
      return;
    }
    const next = spec.phases[state.phase];
    if (next && body.hp <= body.maxHp*next.hp) {
      state.phase++; string = index = 0;
      enter('PHASE',.82); cue('PHASE'); return;
    }
    if (state.action === 'WALK') {
      const move = spec.moves[state.move];
      state.serial++;
      state.warning = { ...bossWarning(move,body,player), windup:move.windup, serial:state.serial };
      face(state.warning.aim);
      autoGoal = null;
      enter('WARN',move.windup); cue('WARN'); return;
    }
    if (state.action === 'LAND' && ++index >= current().length) {
      string = (string+1)%spec.phases[state.phase-1].strings.length;
      index = 0;
      enter('REST',spec.rest); cue('REST'); return;
    }
    walk();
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
    if (player.hp<=0 || player.state==='DASH' || player.lunge || player.air) return;
    const min = body.radius+player.radius+6;
    if (range(body,player)<min) Object.assign(player, point(body,bearing(body,player),min));
  }
  // AUTO reads alternating tells after a short reaction delay. Choose the
  // nearest clear point on a walkable spoke. Leave attacks to the relay AI.
  function assist(input) {
    const w = state.warning;
    if (!w || w.serial%2===0 || state.left > w.windup-.23) return input;
    if (!autoGoal && bossContains(w,player)) {
      for (let d=63; d<=315 && !autoGoal; d+=21) for (let i=0; i<16; i++) {
        const p = point(player,i*TAU/16,d);
        if (courtRatio(p.x,p.y,26)>1 ||
            range(p,body)<body.radius+32 || bossContains(w,p)) continue;
        autoGoal=p; break;
      }
    }
    if (!autoGoal) return input;
    if (state.left<.12 && bossContains(w, player) && player.dashCharges) return { ...input, dash:true };
    const d = Math.max(25,range(player,autoGoal));
    return { ...input, moveX:(autoGoal.x-player.x)/d, moveY:(autoGoal.y-player.y)/d, dash:false };
  }
  function end() {
    state.warning = null;
    enter(body.hp<=0 ? 'DOWN' : 'WIN',0);
  }
  return { state, step, settle, assist, end, fade };
}

