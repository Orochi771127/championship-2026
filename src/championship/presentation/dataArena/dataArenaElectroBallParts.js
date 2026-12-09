// The existing blue/gold Electro Ball drawings are shared with electric shots and the component reel.
const TAU = Math.PI * 2;
// A compact indexed sprite. Horizontal runs of the same ink share one fill.
const chargeSprite = [
  ".....11111.....", "...112333211...", "..12344433321..",
  ".1235544433321.", ".1344544333221.", "123444665332221",
  "134446765333221", "133467765332221", "133457665322221",
  "123455654332221", ".1234454333221.", ".1234433332221.",
  "..12333322221..", "...112222211...", ".....11111....."
];
const chargeRuns = Array.from({length: 8}, () => []);
chargeSprite.forEach((row, y) => {
  for (let x = 0; x < row.length;) {
    const ink = row[x], start = x++;
    while (x < row.length && row[x] === ink) x++;
    if (ink !== ".") chargeRuns[Number(ink)].push([start, y, x-start]);
  }
});
const chargeBlue = [0,0x183b76,0x215c9e,0x328ed0,0x6bd5ed,0xb8f6fb,0xffd95c,0xffffca];
const chargeGold = [0,0x704321,0xb26820,0xe59a26,0xffc641,0xffe577,0xfff1a7,0xffffec];

export function electricOrb(g, x, y, floor, radius, gold, age, alpha) {
  const inks = gold ? chargeGold : chargeBlue;
  const cell = 2*radius/15, left = Math.round(x-radius), top = Math.round(y-radius);
  g.under.ellipse(x, floor, radius*0.79, radius*0.23).fill({color:0x3b405b,alpha:alpha*0.30});
  for (let ink = 1; ink < chargeRuns.length; ink++) {
    for (const [col, row, length] of chargeRuns[ink]) {
      const x0 = Math.round(left+col*cell), y0 = Math.round(top+row*cell);
      const w = Math.round(left+(col+length)*cell)-x0, h = Math.round(top+(row+1)*cell)-y0;
      if (w && h) g.top.rect(x0, y0, w, h);
    }
    g.top.fill({color:inks[ink],alpha});
  }
  // Broken charge loops reveal the shell between flashes.
  const phase = Math.floor(age*14);
  for (let i=0; i<3; i++) {
    const a = phase*0.31+i*TAU/3;
    const arc = [];
    for (let j=0; j<9; j++) {
      const angle=a+j*0.105, r=radius*(1.01+0.13*Math.sin(j*0.92+i));
      arc.push([x+r*Math.cos(angle), y+r*Math.sin(angle)]);
    }
    pixelSparkLine(g.top,arc,Math.max(1,Math.round(cell*0.84)),inks[i===0?7:5],alpha);
  }
}

function pixelSparkLine(layer, points, cell, color, alpha) {
  let prevX, prevY;
  for (let j=1; j<points.length; j++) {
    const [x,y]=points[j-1], [ex,ey]=points[j];
    const steps=Math.max(1, Math.ceil(Math.max(Math.abs(ex-x),Math.abs(ey-y))/cell));
    for (let i=0; i<=steps; i++) {
      const px=Math.round((x+(ex-x)*i/steps)/cell)*cell;
      const py=Math.round((y+(ey-y)*i/steps)/cell)*cell;
      if (px!==prevX || py!==prevY) layer.rect(px,py,cell,cell);
      prevX=px; prevY=py;
    }
  }
  layer.fill({color,alpha});
}

export function pixelBallTrail(g, x, y, dx, dy, gold, age) {
  const inks=gold?chargeGold:chargeBlue, phase=Math.floor(age*16);
  for (let i=0;i<3;i++) {
    const side=i-1, length=49-9*Math.abs(side);
    const p=(back,offset)=>[x-back*dx-offset*dy,y-back*dy+offset*dx];
    const bend=side*(6+((phase+i)%3)*2);
    pixelSparkLine(g,[p(length,side*9),p(length-9,bend),p(26,bend+side*4),p(19,side*4)],3,inks[4],0.9);
    pixelSparkLine(g,[p(32,bend),p(25,bend+side*4),p(19,side*4)],2,inks[6],1);
    const [sx,sy]=p(length+6+((phase+i)%3)*4,bend);
    g.rect(Math.round(sx),Math.round(sy),3,2).fill({color:inks[5],alpha:0.8});
  }
}

export function pixelBallImpact(g, x, y, radius, gold, age, alpha) {
  const inks=gold?chargeGold:chargeBlue, phase=Math.floor(age*16);
  for (let j=0;j<9;j++) {
    const a=j*TAU/9+Math.sin(j*1.7)*0.17, dx=Math.cos(a),dy=Math.sin(a)*0.95;
    const p=(r,b)=>[x+dx*r-dy*b,y+dy*r+dx*b];
    const kink=((phase+j)%3-1)*4, length=radius*(0.84+(j%3)*0.08);
    const stem=[p(length*0.29,0),p(length*0.55,kink),p(length*0.60,kink-4),p(length,0)];
    pixelSparkLine(g,stem,3,inks[4],alpha);
    pixelSparkLine(g,stem.slice(2),2,inks[7],alpha);
    const [ex,ey]=p(length+4+(j%3)*2,2);
    g.rect(Math.round(ex),Math.round(ey),3,3).fill({color:inks[5],alpha});
  }
}
