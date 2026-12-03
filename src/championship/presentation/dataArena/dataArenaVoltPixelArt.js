// Volt Tackle artwork. Coordinates are world pixels, except for the screen-space ink rays.
const TILE = 3;
const TAU = Math.PI * 2;
const ink = 0xa46530, gold = 0xffcd46, sun = 0xffed96, white = 0xfffee7;
const snap = n => Math.round(n / TILE) * TILE;

// Scanline edges stay on the sprite grid, including diagonals and rotated silhouettes.
function polygon(g, points, color, alpha = 1, cell = TILE) {
  if (alpha <= 0) return;
  const ys = points.map(p => p[1]);
  const first = Math.floor(Math.min(...ys) / cell), last = Math.ceil(Math.max(...ys) / cell);
  let drawn = false;
  for (let row = first; row < last; row++) {
    const y = (row + 0.5) * cell, crossings = [];
    for (let i = 0; i < points.length; i++) {
      const [x0,y0] = points[i], [x1,y1] = points[(i + 1) % points.length];
      if ((y0 > y) !== (y1 > y)) crossings.push(x0 + (y-y0) * (x1-x0) / (y1-y0));
    }
    crossings.sort((a,b) => a-b);
    for (let i = 1; i < crossings.length; i += 2) {
      const left = Math.ceil(crossings[i-1]/cell-0.5), right = Math.ceil(crossings[i]/cell-0.5);
      if (right > left) { g.rect(left*cell,row*cell,(right-left)*cell,cell); drawn = true; }
    }
  }
  if (drawn) g.fill({color,alpha});
}

function stroke(g, points, color, width = 1, alpha = 1) {
  for (let i = 1; i < points.length; i++) {
    const [ax,ay] = points[i-1], [bx,by] = points[i];
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(bx-ax),Math.abs(by-ay))/TILE));
    for (let j = 0; j < steps; j++) {
      g.rect(snap(ax+(bx-ax)*j/steps),snap(ay+(by-ay)*j/steps),TILE*width,TILE*width);
    }
  }
  g.fill({color,alpha});
}

export function voltRing(g,x,y,rx,ry,alpha) {
  function band(dx,dy,thick,color,opacity) {
    const rows=Math.max(2,Math.round(ry/TILE));
    for(let i=-rows;i<=rows;i++) {
      const outer=Math.max(1,Math.round(rx/TILE*Math.sqrt(Math.max(0,1-(i/rows)**2))));
      const innerRows=Math.max(1,rows-thick);
      const inner=Math.abs(i)>=innerRows?0:Math.max(0,Math.floor((rx/TILE-thick)*Math.sqrt(1-(i/innerRows)**2)));
      const left=snap(x)+dx-outer*TILE, top=snap(y)+dy+i*TILE;
      if (!inner) g.rect(left,top,(2*outer+1)*TILE,TILE);
      else {
        const length=(outer-inner+1)*TILE;
        g.rect(left,top,length,TILE).rect(snap(x)+dx+inner*TILE,top,length,TILE);
      }
    }
    g.fill({color,alpha:opacity});
  }
  band(0,TILE,1,ink,alpha*0.80);
  band(0,0,1,sun,alpha);
  for(const a of [3.68,4.12,5.60,0.88]){
    const cx=snap(x+rx*Math.cos(a)), cy=snap(y+ry*Math.sin(a));
    g.rect(cx-TILE,cy,TILE*3,TILE);
  }
  g.fill({color:white,alpha});
}

function spark(g,x,y,size,alpha) {
  const u=TILE, cx=snap(x), cy=snap(y), n=Math.max(1,Math.round(size/u));
  g.rect(cx-u,cy-n*u,2*u,(2*n+1)*u).rect(cx-n*u,cy-u,(2*n+1)*u,2*u).fill({color:gold,alpha});
  g.rect(cx,cy-(n-1)*u,u,(2*n-1)*u).rect(cx-(n-1)*u,cy,(2*n-1)*u,u).fill({color:white,alpha});
}

function bolt(g,x,y,dx,dy,phase,width,alpha) {
  const length=Math.hypot(dx,dy)||1, nx=-dy/length, ny=dx/length;
  const bend=(phase%2?1:-1)*Math.min(12,length*0.22);
  const pts=[[x,y],[x+dx*.30+nx*bend,y+dy*.30+ny*bend],
    [x+dx*.42-nx*bend*.52,y+dy*.42-ny*bend*.52],
    [x+dx*.67+nx*bend*.77,y+dy*.67+ny*bend*.77],[x+dx,y+dy]];
  stroke(g,pts,ink,width+1,alpha*.8);
  stroke(g,pts,gold,width,alpha);
  stroke(g,pts,white,1,alpha);
}

export function voltAura(g,x,y,t,age) {
  const phase=Math.floor(age*15);
  for(let i=0;i<4;i++) {
    const a=i*TAU/4+phase%3*.18, dx=Math.cos(a), dy=Math.sin(a);
    bolt(g,x+dx*13,y+dy*12,dx*(10+22*t),dy*(10+24*t),phase+i,1,0.3+0.7*t);
  }
}

export function voltRush(g,x,y,angle,age) {
  const c=Math.cos(angle),s=Math.sin(angle), phase=Math.floor(age*24);
  const p=(a,b)=>[x+a*c-b*s,y+a*s+b*c];
  for(const side of [-1,1]) {
    const tail=43+((phase+(side+1))%3)*7;
    const points=[p(-tail,side*9),p(-34,side*13),p(-27,side*8),p(-20,side*16),p(-7,side*13),p(3,side*18),p(17,side*10),p(24,side*4)];
    stroke(g,points,ink,3,.85);stroke(g,points,gold,2);stroke(g,points.slice(3),white,1);
    const [tx,ty]=p(-tail-8,side*10);
    g.rect(snap(tx),snap(ty),6,3).fill({color:sun,alpha:.9});
  }
}

export function voltImpact(g,x,y,age) {
  const phase=Math.floor(age*19), reach=104*(.79+.21*Math.sin(age*Math.PI/.4));
  for(let j=0;j<5;j++) {
    const a=j*TAU/5+.28, dx=Math.cos(a)*reach, dy=Math.sin(a)*75;
    bolt(g,x+dx*.15,y+dy*.15,dx*.85,dy*.85,phase+j,2,.94);
    bolt(g,x+dx*.55,y+dy*.55,dx*.31-dy*.3,dy*.31+dx*.2,phase+j+1,1,.88);
    if((j+phase)%3===0)spark(g,x+dx,y+dy,5,.91);
  }
  const core=age<.16 ? 24 : 13;
  polygon(g,[[x-core,y+3],[x-6,y-5],[x-9,y-20],[x+2,y-9],[x+core,y-13],
    [x+9,y-2],[x+core*.72,y+7],[x+4,y+5],[x-5,y+core],[x-7,y+8]],sun,.95);
  spark(g,x,y,core*.65,1);
}

export function voltScorch(g,x,y,alpha) {
  const pts=[[-46,-4],[-32,-12],[-20,-11],[-9,-18],[9,-17],[20,-12],[35,-10],[46,-2],[35,3],[32,10],[18,10],[4,16],[-16,12],[-30,8],[-40,5]];
  for(const [scale,offset,color] of [[1,2,0x806146],[.84,0,0x493a32],[.57,-1,0x302b2a]]){
    polygon(g,pts.map(([u,v])=>[x+u*scale,y+v*scale+offset]),color,alpha);
  }
  for(const [u,v] of [[-19,-6],[-12,-9],[18,5],[27,2]])g.rect(snap(x+u),snap(y+v),6,3);
  g.fill({color:0x927153,alpha});
}

export function voltTwitch(g,x,y,age,alpha) {
  for(const side of [-1,1])bolt(g,x+side*9,y,side*8,-18,Math.floor(age*21)+side,1,alpha);
}

// Short, inked lightning cuts replace smooth radial triangles on this move's two impact frames.
export function voltInkRays(g,focus,viewport,dark,color,zoom) {
  const cell=Math.max(2,Math.round(TILE*zoom));
  const far=Math.hypot(viewport.width,viewport.height)*1.22;
  for(let j=0;j<26;j++){
    const a=j*TAU/26+(dark ? 0.065 : 0), c=Math.cos(a),s=Math.sin(a);
    const near=80+(j*47)%149, mid=near+45+(j*19)%44;
    const width=4+(j*7)%9, kink=j%2?6:-6;
    const p=(r,k)=>[focus.x+c*r-s*k,focus.y+s*r+c*k];
    const endX=c>0?(viewport.width-focus.x)/c:c<0?-focus.x/c:far;
    const endY=s>0?(viewport.height-focus.y)/s:s<0?-focus.y/s:far;
    const end=Math.min(far,endX,endY)+width*2;
    if(end<=near)continue;
    polygon(g,[p(near,0),p(mid,kink),p(mid+8,kink-width*.3),p(end,-width),p(end,width),p(mid+5,kink+width*.45)],color,.98,cell);
  }
}
