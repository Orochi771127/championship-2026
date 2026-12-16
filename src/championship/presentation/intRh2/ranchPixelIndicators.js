// Pixel artwork shared by the ranch actor reactions and overhead indicators.
const EMOTE_PALETTE={K:0x2a1e3f,R:0xff4d6d,P:0xff9fb0,W:0xffffff,Y:0xffd23f,O:0xff8c42,B:0x9b5a2e,N:0x7a5cff,C:0x37b8ff,G:0x46c463,T:0x2fd6b4,D:0xb4bbc8,S:0x798296,I:0x365caa};
export const EMOTE_ICONS={
  heart:['.KK...KK.','KRRK.KRRK','KRWRKRRRK','KRRRRRRRK','.KRRRRRK.','..KRRRK..','...KRK...','....K....'],
  note:['....KKK..','....KNNK.','....KNKK.','....KN...','....KN...','.KKKKN...','KNNNKN...','KNNNNK...','.KKKK....'],
  sparkle:['....K....','...KYK...','...KYK...','.KKYWYKK.','KYYWWWYYK','.KKYWYKK.','...KYK...','...KYK...','....K....'],
  meat:['.....KK..','....KWWK.','..KKKWWK.','.KOOBKKK.','KOOOOBK..','KOPOOBK..','KOOOOBK..','.KOOBK...','..KKK....'],
  bolt:['....KKK.','...KYYK.','..KYYK..','.KYYKKK.','KYYYYYYK','.KKKYYK.','...KYK..','..KYK...','..KK....'],
  gift:['..K...K..','.KRK.KRK.','..KRKRK..','KKKKKKKKK','KRRRYRRRK','KKKKYKKKK','.KRRYRRK.','.KRRYRRK.','.KKKKKKK.'],
  smile:['..KKKKK..','.KYYYYYK.','KYYKYKYYK','KYYYYYYYK','KYKYYYKYK','KYYKKKYYK','.KYYYYYK.','..KKKKK..'],
  question:['..KKKKK..','.KCCCCCK.','KCCKKKCCK','.KK..KCCK','....KCCK.','...KCCK..','...KKKK..','...KCCK..','...KKKK..']
};
// Owner 2026-11-16: a tapped partner shows one of many faces for its mood. Faces are 11x11
// pixel art drawn here (no emoji font); the event's own sequence number picks the face, so
// repeated taps vary without any random draw.
const FACE=(...rows)=>['...KKKKK...','.KKYYYYYKK.','.KYYYYYYYK.',...rows,'.KKYYYYYKK.','...KKKKK...'];
Object.assign(EMOTE_ICONS,{
  faceSmile:FACE('KYYKYYYKYYK','KYKYKYKYKYK','KPYYYYYYYPK','KYYKYYYKYYK','KYYYKKKYYYK','.KYYYYYYYK.'),
  faceGrin:FACE('KYYYYYYYYYK','KYYKYYYKYYK','KYYKYYYKYYK','KYKKKKKKKYK','KYKWWWWWKYK','.KYKKKKKYK.'),
  faceLaugh:FACE('KYYKYYYKYYK','KYKYKYKYKYK','KCYYYYYYYCK','KCKKKKKKKCK','KYKRRRRRKYK','.KYKKKKKYK.'),
  faceWink:FACE('KYYYYYYKYYK','KYKKKYYKYYK','KPYYYYYYYPK','KYYKYYYKYYK','KYYYKKKYYYK','.KYYYYYYYK.'),
  faceTongueWink:FACE('KYYYYYYKYYK','KYKKKYYKYYK','KYYYYYYYYYK','KYYKKKKKYYK','KYYYKRRKYYK','.KYYYKKYYK.'),
  faceTongueSquint:FACE('KYKYYYYYKYK','KYYKYYYKYYK','KYKYYYYYKYK','KYYKKKKKYYK','KYYYKRRKYYK','.KYYYKKYYK.'),
  faceKiss:FACE('KYYYYYYYYYK','KYYKYYYKYYK','KPYYYYYYYPK','KYYYYKYYYYK','KYYYKYKYYYK','.KYYYKYYYK.'),
  faceHeartEyes:FACE('KYRYRYRYRYK','KYRRRYRRRYK','KYYRYYYRYYK','KYKYYYYYKYK','KYYKKKKKYYK','.KYYYYYYYK.'),
  faceStarEyes:FACE('KYYOYYYOYYK','KYOOOYOOOYK','KYYOYYYOYYK','KYKKKKKKKYK','KYKRRRRRKYK','.KYKKKKKYK.'),
  faceBlush:FACE('KYYKYYYKYYK','KYKYKYKYKYK','KPPYYYYYPPK','KYYYKYKYYYK','KYYYYKYYYYK','.KYYYYYYYK.'),
  faceYum:FACE('KYYKYYYKYYK','KYKYKYKYKYK','KYYYYYYYYYK','KYKYYYYYKYK','KYYKKKKKKYK','.KYYYYYRRK.'),
  faceDrool:FACE('KYYYYYYYYYK','KYKKYYYKKYK','KYYYYYYYYYK','KYYYKKKYYYK','KYYYKRKYYYK','.KYYYKCYYK.'),
  faceYawn:FACE('KYYYYYYYYYK','KYKKYYYKKYK','KYYYYYYYYYK','KYYYKKKYYYK','KYYKRRRKYYK','.KYYKKKYYK.'),
  faceSleepy:FACE('KYYYYYYYYYK','KYKKYYYKKYK','KYYYYYYWCYK','KYYYYYYCCYK','KYYYKKKYYYK','.KYYYYYYYK.'),
  faceSweat:FACE('KYKKYYYCCYK','KYYYYYYCCYK','KYYKYYYKYYK','KYYYYYYYYYK','KYYYKKKYYYK','.KYKYYYKYK.'),
  faceTeary:FACE('KYYYYYYYYYK','KYKKYYYKKYK','KYKWYYYKWYK','KYCYYYYYCYK','KYCYKKKYCYK','.KYYYYYYYK.'),
  faceTearSmile:FACE('KYYKYYYKYYK','KYKYKYKYKYK','KYYYYYYYCYK','KYKYYYYYKCK','KYYKKKKKYYK','.KYYYYYYYK.'),
  faceDevil:['KK.KKKKK.KK','KNKNNNNNKNK','.KNNNNNNNK.','KNKKNNNKKNK','KNNKNNNKNNK','KNNNNNNNNNK','KNKNNNNNKNK','KNNKKKKKNNK','.KNNNNNNNK.','.KKNNNNNKK.','...KKKKK...']
});

// Original hand-pixelled additions on the same grid as the partner faces.
Object.assign(EMOTE_ICONS, {
  anger: [
    '................',
    '......K..K......',
    '.....KRKKPK.....',
    '.....KRKKRK.....',
    '....KRRKKRRK....',
    '..KKRRK..KRRKK..',
    '.KPRRK....KRRRK.',
    '..KKK......KKK..',
    '..KKK......KKK..',
    '.KRRRK....KRRPK.',
    '..KKRRK..KRRKK..',
    '....KRRKKRRK....',
    '.....KRKKRK.....',
    '.....KPKKRK.....',
    '......K..K......',
    '................'
  ],
  zzz: [
    '............CIIIIII.',
    '.............KKKKIKK',
    '................I.K.',
    '...............I.K..',
    '..............I.K...',
    '.....CIIII...I.K....',
    '......KKIKK.IIIIIII.',
    '.......I.K...KKKKKKK',
    '......I.K...........',
    'CIII.IIIII..........',
    '.KIKK.KKKKK.........',
    '.I.K................',
    'IIII................',
    '.KKKK...............'
  ],
  sleepZ: [
    'CWWWWW.',
    '.KKKWKK',
    '...W.K.',
    '..W.K..',
    '.W.K...',
    'WWWWWC.',
    '.KKKKKK'
  ],
  passage: ['.KKKKK.', 'KWWWWWK','KWWRWWK','KWWRWWK','KWWRWWK','KWWWWWK','KWWRWWK','KWWWWWK','.KKWKK.','...K...'],
  treated: ['...KKK...','...KTK...','...KTK...','KKKKTKKKK','KTTTWTGGK','KKKKTKKKK','...KGK...','...KGK...','...KKK...'],
  failed: ['..KKK....','.KWWWKK..','KWWDDWWK.','KDDDKDDWK','.KDDDDDSK','..KKSSSK.','....KKK..'],
  crest: ['...KKKKK...','..KYYYYYK..','.KYKKKKKYK.','KYKKNNNKKYK','KYKNNNNNKYK','KYKNNKNNKYK','KYKNNNNNKYK','KYKKNNNKKYK','.KYKKKKKYK.','..KYYYYYK..','...KKKKK...'],
  crestReady: ['...KKKKK...','..KWWWWWK..','.KWYYYYYWK.','KWYYYWYYYWK','KWYYWWWYYWK','KWYWWWWWYWK','KWYYWWWYYWK','KWYYYWYYYWK','.KWYYYYYWK.','..KWWWWWK..','...KKKKK...']
});

// One rectangle per solid colour run; all edges stay on the glyph's pixel grid.
export function drawRanchPixels(g, rows, px, x = 0, y = 0) {
  rows.forEach((row, line) => {
    for (let start = 0; start < row.length;) {
      const key = row[start];
      let end = start + 1;
      while (row[end] === key) end++;
      const color = EMOTE_PALETTE[key];
      if (color !== undefined) g.rect(x + start * px, y + line * px, (end - start) * px, px).fill(color);
      start = end;
    }
  });
}

// Clockwise progress around the crest, in the same order as the old arc.
const crestSteps = [[5,0],[7,0],[9,2],[10,4],[10,6],[9,8],[7,10],[5,10],
  [3,10],[1,8],[0,6],[0,4],[1,2],[3,0]];
export function drawRanchCrest(g, ready, percent) {
  const px = ready ? 3 : 2, offset = -Math.floor(11 * px / 2);
  drawRanchPixels(g, EMOTE_ICONS[ready ? 'crestReady' : 'crest'], px, offset, offset);
  if (!ready) {
    const count = Math.round(Math.max(0, Math.min(100, percent)) * crestSteps.length / 100);
    for (const [x, y] of crestSteps.slice(0, count)) g.rect(offset + x * px, offset + y * px, px, px).fill(0xffffff);
  }
}

const digits = {
  '+':['...','.R.','RRR','.R.','...'], '×':['...','R.R','.R.','R.R','...'],
  0:['RRR','R.R','R.R','R.R','RRR'], 1:['.R.','RR.','.R.','.R.','RRR'], 2:['RRR','..R','RRR','R..','RRR'],
  3:['RRR','..R','.RR','..R','RRR'], 4:['R.R','R.R','RRR','..R','..R'], 5:['RRR','R..','RRR','..R','RRR'],
  6:['RRR','R..','RRR','R.R','RRR'], 7:['RRR','..R','.R.','.R.','.R.'], 8:['RRR','R.R','RRR','R.R','RRR'], 9:['RRR','R.R','RRR','..R','RRR']
};
export function drawRanchCount(g, label) {
  const width = label.length * 8 + 2;
  g.rect(0, -14, width, 14).fill(0x2a1e3f).rect(1, -13, width - 2, 12).fill(0xffffff);
  [...label].forEach((ch, i) => drawRanchPixels(g, digits[ch] ?? [], 2, 2 + i * 8, -12));
}

// Screen pixels only. Try the authored position first, then the near edges of
// obstacles. This search is for labels and notices, never actor bubbles.
export function placeRanchIndicator(box, occupied, area, previous, extraRow = 0) {
  const {width:w,height:h}=box;
  const x0=Math.max(area.left,Math.min(area.right-w,box.x));
  const y0=Math.max(area.top,Math.min(area.bottom-h,box.y));
  const maxShift=96,collision=100000;
  let best,score=Infinity;
  function consider(x,y) {
    x=Math.max(area.left,Math.min(area.right-w,x));
    y=Math.max(area.top,Math.min(area.bottom-h,y));
    const dx=x-x0,dy=y-y0;
    if(Math.abs(dx)>maxShift||Math.abs(dy)>maxShift+extraRow)return;
    let cost=dx*dx+dy*dy*(dy<0?1.4:1);
    // Prefer the same side when two neighbouring partners breathe or turn.
    if(previous&&cost>0)cost+=.18*((dx-previous.dx)**2+(dy-previous.dy)**2);
    // Callers may request an extra row around a crowded group. A clear
    // position within the usual range always wins over that row.
    if(Math.abs(dy)>maxShift)cost+=collision/2;
    if(cost>=score)return;
    for(const b of occupied) {
      const overlapX=Math.min(x+w,b.x+b.width)-Math.max(x,b.x);
      const overlapY=Math.min(y+h,b.y+b.height)-Math.max(y,b.y);
      if(overlapX>0&&overlapY>0)cost+=collision+overlapX*overlapY*25;
    }
    if(cost<score){score=cost;best={x,y,width:w,height:h,dx,dy};}
  }
  consider(x0,y0);
  if(score>=collision) {
    // A gap may be bounded by two different neighbours. Combine nearby
    // horizontal and vertical edges, including the edges of the clear band.
    const xs=[x0],ys=[y0];
    for(const b of occupied) {
      if(b.x>x0+w+maxShift||b.x+b.width<x0-maxShift||b.y>y0+h+maxShift+extraRow||b.y+b.height<y0-maxShift-extraRow)continue;
      xs.push(b.x-w-2,b.x+b.width+2);
      ys.push(b.y-h-2,b.y+b.height+2);
    }
    for(const x of xs)for(const y of ys)consider(x,y);
  }
  return best;
}

// Use the visible head, never the nearest unoccupied spot. This deliberately
// has no viewport, neighbour or previous-frame offset as an input.
export function anchorPartnerSignal(body,box,bottom,tip=null){
  const x=body.x+body.width/2-(tip?tip.x-box.x:box.width/2);
  const y=bottom-(tip?tip.y-box.y:box.height);
  return {x,y,width:box.width,height:box.height};
}

// DOM labels anchor at bottom centre. Include the outline and reserve the
// higher of the native rise and the displayed appearance's head.
export function placeTrainingLabel(label, body, size, space, previous) {
  const width=size.width+8,height=size.height+6;
  const x=body.x+(body.width-width)/2;
  const y=Math.min(label.y,body.y-2)-height;
  return placeRanchIndicator({x,y,width,height},space.occupied,space.area,previous,height+2);
}

// Notices rise 36 px from the first to the last keyframe. Reserve that
// whole sweep once per event. The two halves of a meal move as one row.
export function placeCareNotice(event,parts,area,occupied,ceiling=Infinity,reserved=[]){
  const gap=5,pad=4;
  const width=parts.reduce((w,p)=>w+p.width,0)+gap*(parts.length-1);
  const height=Math.max(...parts.map(p=>p.height));
  const bottom=Math.min(event.y-156,ceiling-12);
  const box={x:event.x-width/2,y:bottom-height-30,width,height:height+40};
  const band={...area,left:area.left+pad,right:area.right-pad};
  // The usual close-to-owner search is bounded. If those positions are
  // crowded, prefer readable numbers over a fixed distance to the partner.
  const intersection=(a,b)=>{
    const w=Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x);
    const h=Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y);
    return w>0&&h>0?w*h:0;
  };
  let placed=placeRanchIndicator(box,occupied,band,null,52);
  if(reserved.some(b=>intersection(placed,b))||occupied.some(b=>intersection(placed,b))){
    const xs=new Set([box.x,band.left,band.right-width]);
    const ys=new Set([box.y,band.top,band.bottom-box.height]);
    for(const b of [...reserved,...occupied]){
      xs.add(b.x-width-3);xs.add(b.x+b.width+3);
      ys.add(b.y-box.height-3);ys.add(b.y+b.height+3);
    }
    let bestHud=Infinity,bestScene=Infinity,bestDistance=Infinity;
    for(const x of xs)for(const y of ys){
      if(x<band.left||y<band.top||x+width>band.right||y+box.height>band.bottom)continue;
      const candidate={x,y,width,height:box.height};
      const hud=reserved.reduce((n,b)=>n+intersection(candidate,b),0);
      if(hud>bestHud)continue;
      const scene=occupied.reduce((n,b)=>n+intersection(candidate,b),0);
      const distance=(x-box.x)**2+(y-box.y)**2;
      if(hud<bestHud||scene<bestScene||(scene===bestScene&&distance<bestDistance)){
        placed=candidate;bestHud=hud;bestScene=scene;bestDistance=distance;
      }
    }
  }
  let x=placed.x;
  const centres=parts.map(part=>{
    const centre=x+part.width/2;
    x+=part.width+gap;
    return centre;
  });
  return {placed,centres,y:placed.y+height+30};
}
