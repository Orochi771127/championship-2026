const clamp = n => Math.min(1, Math.max(0, n));
const cycle = n => n - Math.floor(n);

// Keep the silhouette upright when facing left. Tilt with the attack plane.
export function jawParts(g, x, y, angle, gap, scale, alpha, element, age = 0) {
  const tilt = Math.atan2(Math.sin(angle) * 0.78, Math.max(0.22, Math.abs(Math.cos(angle)))) * (Math.cos(angle) < 0 ? -1 : 1);
  const dx = -Math.sin(tilt) * gap, dy = Math.cos(tilt) * gap;
  const opts = {rotation: tilt, scale, alpha, flip: Math.cos(angle) < 0 ? -1 : 1};
  if (!g.part?.('fangs','upper',0,x-dx,y-dy,opts)) return false;
  g.part('fangs','lower',0,x+dx,y+dy,opts);
  if (element && (gap < 12 || element === 'arc')) {
    g.part('fangs',element,cycle(age*4),x,y-3,opts);
  }
  if (gap < 8) g.part('fangs','indent',0,x,y,{...opts,scale:scale*0.8});
  return true;
}

// Components share a phase, so turning petals cross the actor's depth plane once per orbit.
export function petalColumn(g, x, baseY, radius, height, lean, turns, alpha, rows) {
  for (let i=0;i<rows;i++) {
    const u=i/Math.max(1,rows-1), phase=cycle(turns + i*0.21);
    const cx=x+lean*u*height*0.32, cy=baseY-height*u;
    const scale=radius*(0.58+0.42*u)/40;
    if (!g.part?.('petals','ring-back',phase,cx,cy,{layer:'under',scale,alpha})) return false;
    g.part('petals','ring-front',phase,cx,cy,{scale,alpha});
  }
  return true;
}

export function blossomFall(g,x,y,t,scale=1) {
  for(let i=0;i<8;i++){
    const a=i*2.4, dx=Math.cos(a)*(8+34*t)+7*Math.sin(t*8+i);
    const py=y+Math.sin(a)*(10+16*t)-24*Math.sin(t*Math.PI)+36*t*t;
    g.part?.('petals','flip',cycle(t*1.3+i*.23),x+scale*dx,py,{rotation:a+1.4*t,scale:scale*(0.54+i%3*.15),alpha:1-t*t});
  }
}

// Thorny roots breaking out of the ground: the soil heaves, shoots come up, the clump stands, then it snaps and
// falls back as clods. `grow` runs the first three drawings, `broken` the last three.
export function briar(g, clip, grow, broken, x, y, options) {
  const frame = broken > 0 ? 3 + Math.min(2, Math.floor(clamp(broken) * 3)) : Math.min(2, Math.floor(clamp(grow) * 3));
  return !!g.part?.('undergrowth', clip, (frame + 0.5) / 6, Math.round(x), Math.round(y), options);
}

// One stretch of a root running under the soil. `since` is the seconds since its tip passed.
export function rootRun(g, clip, since, spent, x, y, options) {
  const frame = spent > 0 ? (spent < 0.5 ? 4 : 5) : since < 0.04 ? 0 : since < 0.08 ? 1 : since < 0.12 ? 2 : 3;
  return !!g.part?.('undergrowth', clip, (frame + 0.5) / 6, Math.round(x), Math.round(y), { layer: 'under', ...options });
}

// Ingrain: eight roots creep out from under the feet and take hold of the ground, then draw back in.
// Each is [direction x, direction y, length, which way its twigs bend].
const ROOT_SPOKES = [
  [0.18, -0.94, 0.78, -1], [0.66, -0.74, 0.86, -1], [-0.68, -0.72, 0.88, 1], [0.98, -0.05, 1.05, -1],
  [-0.98, 0.06, 1.06, 1], [0.80, 0.58, 0.95, 1], [-0.78, 0.62, 0.96, -1], [-0.14, 0.96, 0.82, 1]
];
export function rootRing(g, x, y, grow, broken, alpha = 1) {
  const reach = broken > 0 ? 1 - clamp(broken) : clamp(grow);
  const phase = (Math.min(11, Math.floor(reach * 12)) + 0.5) / 12;
  let drawn = false;
  for (const [dx, dy, length, bend] of ROOT_SPOKES) {
    const flat = dy * 0.74, angle = Math.atan2(flat, dx), scale = 1.6 * Math.max(0.62, length * Math.hypot(dx, flat));
    const start = 28 * scale - 4;
    drawn = !!g.part?.('seeds', 'creeping-root', phase, Math.round(x + Math.cos(angle) * start), Math.round(y + Math.sin(angle) * start),
      { layer: 'under', rotation: angle, scaleX: scale, scaleY: scale * bend, tint: 0xd69668, alpha }) || drawn;
  }
  return drawn;
}

export function groundRoots(g,fo,source,age,alpha) {
  const ground=fo.footY ?? fo.y+22;
  const angle=source ? Math.atan2(ground-(source.footY??source.y+22),fo.x-source.x) : 0;
  const dx=Math.cos(angle),dy=Math.sin(angle);
  const phase=clamp(age/.32);
  if (!g.part?.('seeds','creeping-root',phase,fo.x-25*dx,ground-25*dy,{layer:'under',rotation:angle,scale:1.1,alpha})) return false;
  g.part('seeds','soil-sprout',clamp(age/.27),fo.x-48*dx,ground-48*dy,{layer:'under',scale:1.12,alpha});
  if(age>.18){
    const rise=clamp((age-.18)/.34);
    g.part('seeds','coil-back',rise,fo.x,ground-1,{layer:'under',scale:1.4,alpha});
    g.part('seeds','coil-front',rise,fo.x,ground-1,{scale:1.4,alpha});
  }
  return true;
}

export function powderPlume(g,sx,sy,ex,ey,age,mint) {
  const tone=mint?'mint':'amber';
  const side=ex>=sx?1:-1;
  const sacScale=clamp(1-(age-.22)*6);
  let drawn=false;
  if(sacScale>0) drawn=!!g.part?.('spores',tone+'-sac',clamp(age/.18),sx,sy,{flip:side,scale:sacScale*1.34});
  for(let i=0;i<7;i++){
    const u=(age-.11-i*.027)/(.43+i*.025);
    if(u<=0||u>=1) continue;
    const x=sx+(ex-sx)*u, y=sy+(ey-sy)*u-Math.sin(u*Math.PI)*(12+i%3*7)+Math.sin(i*2.3+u*7)*6;
    drawn=!!g.part?.('spores',tone+'-cloud',u,x,y,{scale:.66+i%3*.16,alpha:clamp(u*9)*clamp((1-u)*6)})||drawn;
  }
  if(age>.5 && age<1.04){
    const u=clamp((age-.5)/.54);
    drawn=!!g.part?.('spores',tone+'-specks',u,ex-side*7,ey-9,{scale:1.1,alpha:clamp(u*7)*clamp((1-u)*6)})||drawn;
  }
  return drawn;
}

export function rockScatter(live,x,ground,angle=0,scale=1) {
  live(0.55,(h,t,dt,g)=>{
    const alpha=clamp((1-t)*5);
    g.part?.('rocks','fault',clamp(t*4),x,ground,{layer:'under',rotation:angle,scale,alpha});
    g.part?.('rocks','bounce',t,x,ground,{scale,flip:Math.cos(angle)<0?-1:1,alpha});
    for(let i=0;i<3;i++){
      const dir=angle+i*2.26-0.45, r=(10+32*t)*scale;
      const lift=Math.abs(Math.sin(t*Math.PI*2))*(1-t)*(23+i*4);
      g.part?.('rocks','shale',cycle(t+i*.3),x+Math.cos(dir)*r,ground+Math.sin(dir)*r*.55-lift,{scale:scale*(.5+i*.12),alpha});
    }
  });
}
