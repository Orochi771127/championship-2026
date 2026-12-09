// Original electric parts. Two-pixel world grid, independent of camera and facing.
const TAU = 2 * Math.PI;
const GOLD = 0xffc84b, LIGHT = 0xfff4b7, WHITE = 0xffffeb, INK = 0x715039;
const snap = value => Math.round(value / 2) * 2;

function face(g, x, y, coords, color, scale, alpha, angle = 0) {
  const c = Math.cos(angle) * scale, s = Math.sin(angle) * scale, xy = [];
  for (let i=0; i<coords.length; i+=2) {
    xy.push(snap(x+c*coords[i]-s*coords[i+1]), snap(y+s*coords[i]+c*coords[i+1]));
  }
  g.poly(xy).fill({color,alpha});
}

// The spine always reaches both anchors. Short horizontal runs are batched per ink.
export function chargeFilament(g, x, y, ex, ey, phase, bend, color, width, alpha) {
  const dx=ex-x, dy=ey-y, length=Math.hypot(dx,dy);
  if (length<1 || alpha<=0.01) return;
  const cell=length>120?4:2, steps=Math.min(100,Math.max(1,Math.ceil(length/cell)));
  const thick=Math.max(cell,Math.round(width/2)*2), tick=Math.floor(phase);
  let start=0, end=0, row=null;
  function flush() {
    const left=Math.min(start,end);
    g.rect(left-thick/2,row-thick/2,Math.abs(end-start)+thick,thick);
  }
  const teeth=[0,-.75,.52,-.22,.98,-.56,.32,0];
  for(let i=0;i<=steps;i++){
    const t=i/steps, u=t*7, k=Math.min(6,Math.floor(u)), f=u-k;
    const wobble=(teeth[k]*(1-f)+teeth[k+1]*f)*bend*(tick%2?-1:1);
    const px=Math.round((x+dx*t-dy/length*wobble)/cell)*cell;
    const py=Math.round((y+dy*t+dx/length*wobble)/cell)*cell;
    if(row!==null && (py!==row || Math.abs(px-end)>thick)) {flush();row=null;}
    if(row===null){start=px;row=py;}
    end=px;
  }
  if(row!==null)flush();
  g.fill({color,alpha});
}

export function contactCrown(g,x,y,radius,angle,age,alpha=1) {
  const radiusNow=radius*(.72+.28*Math.min(1,age*16));
  for(let i=0;i<6;i++){
    const a=angle+i*TAU/6+.10*(i%2), r=radiusNow*(i%2?.63:1);
    const dx=Math.cos(a), dy=Math.sin(a);
    chargeFilament(g,x+dx*5,y+dy*5,x+dx*r,y+dy*r,age*18+i,4,GOLD,4,alpha);
    const tip=r*(.62+.08*(i%3));
    chargeFilament(g,x+dx*5,y+dy*5,x+dx*tip,y+dy*tip,age*18+i,2.5,WHITE,2,alpha);
  }
  face(g,x,y,[-7,-1,-2,-3,0,-8,2,-3,7,-2,4,1,2,2,0,7,-2,3,-6,3],LIGHT,1,alpha,angle);
}

export function fieldRing(g,x,y,rx,ry,age,alpha=1,color=GOLD) {
  const spin=Math.floor(age*12)*.055;
  for(let i=0;i<6;i++){
    const a=i*TAU/6+spin;
    let lastX=x+Math.cos(a)*rx,lastY=y+Math.sin(a)*ry;
    for(let j=1;j<=3;j++){
      const b=a+j*.23, nx=x+Math.cos(b)*rx, ny=y+Math.sin(b)*ry;
      chargeFilament(g,lastX,lastY,nx,ny,0,0,j===2?LIGHT:color,j===2?3:2,alpha);
      lastX=nx;lastY=ny;
    }
  }
}

export function magnetPole(g,x,y,side,age,scale,alpha=1) {
  const a=side*.19;
  face(g,x,y,[-7,-11,0,-11,0,0,3,3,9,3,9,10,1,10,-4,7,-7,3],0x383f65,scale,alpha,a*side);
  face(g,x,y,[-5,-9,0,-9,0,0,3,3,7,3,7,7,1,7,-5,2],side<0?0xf06964:0x73c7f5,scale,alpha);
  face(g,x,y,[-5,-10,0,-10,0,-6,-5,-6],0xeefff9,scale,alpha);
  const top=y-11*scale, beat=Math.floor(age*13)%3;
  chargeFilament(g,x-3*scale,top,x+(side*4+beat)*scale,top-(5+beat*2)*scale,beat,2,LIGHT,2,alpha);
}

export function stormCloud(g,x,y,age,alpha=1) {
  const lift=Math.floor(age*9)%2*2;
  face(g,x,y,[-54,1,-49,-8,-40,-8,-40,-13,-27,-14,-22,-22,-12,-24,-4,-21,4,-25,18,-23,25,-17,37,-18,43,-12,50,-10,55,-2,51,4,37,6,31,9,16,8,10,11,-9,10,-20,7,-36,8,-42,4],0x302d49,1,alpha);
  face(g,x,y-lift,[-47,-4,-39,-9,-29,-8,-22,-17,-11,-18,-5,-14,4,-20,16,-19,23,-13,35,-13,42,-6,30,-7,21,-4,3,-6,-8,-3,-23,-4,-34,-1],0x706480,1,alpha);
  face(g,x,y,[-42,1,-28,1,-21,-2,-8,1,-3,-2,8,1,21,-1,32,1,41,-1,36,3,26,4,13,3,6,6,-8,4,-17,5,-25,3,-38,4],0xdab68a,1,alpha*(.45+.4*Math.abs(Math.sin(age*10))));
}

export function forkStrike(g,x,y,height,age,alpha=1,power=1) {
  const phase=Math.floor(age*17)%3, origin=y-height;
  const knots=[[0,0],[-.07,.25],[.034,.27],[-.054,.53],[.051,.50],[-.016,.78],[.042,.76],[0,1]];
  for(const [color,width] of [[0x936c54,11],[GOLD,8],[WHITE,3]]) {
    for(let i=1;i<knots.length;i++){
      const [a,b]=knots[i-1],[c,d]=knots[i];
      chargeFilament(g,x+a*height,origin+b*height,x+c*height,origin+d*height,phase+i,1,color,width*power,alpha);
    }
  }
  for (const side of [-1,1]) {
    const startY=y-height*(side<0?.68:.43);
    chargeFilament(g,x,startY,x+side*(15+phase*3)*power,startY+27,phase,4,GOLD,3,alpha);
    chargeFilament(g,x+side*(15+phase*3)*power,startY+27,x+side*24*power,startY+39,phase,2,LIGHT,2,alpha);
  }
}

export function netPulse(g,x,y,angle,age,scale,alpha=1) {
  const spread=scale*(.78+.22*Math.sin(age*20)**2);
  for(let j=-1;j<=1;j++){
    const off=j*8;
    face(g,x,y,[-17,off,-6,off-7,4,off+1,15,off-6,17,off-4,4,off+5,-6,off-3,-15,off+2],j===0?LIGHT:0xe9b54d,spread,alpha,angle);
  }
}

export function knuckle(g,x,y,angle,scale,alpha=1) {
  face(g,x,y,[-14,-6,-8,-10,-2,-9,1,-12,7,-10,10,-6,14,-4,14,4,9,9,-3,9,-10,4,-15,5],INK,scale,alpha,angle);
  face(g,x,y,[-12,-4,-7,-8,-1,-7,2,-10,7,-8,9,-3,12,-2,12,3,8,6,-3,6,-8,2,-12,3],GOLD,scale,alpha,angle);
  face(g,x,y,[-6,-6,-2,-7,1,-3,3,-7,6,-7,7,-2,10,-2,9,1,4,1,1,0,-1,1],WHITE,scale,alpha,angle);
}
