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
    'CIIIII.',
    '.KKKIKK',
    '...I.K.',
    '..I.K..',
    '.I.K...',
    'IIIIII.',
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
