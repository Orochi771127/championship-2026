// Reuse all current Battle fields and the existing authored terrain grids.
// The automatic battle keeps finishBattleHitNotification's native arena clamp:
// x=32..384, y=56+abs(x-208)/11 .. 272-abs(x-208)/11 native px.
// The 3v3 fights on 1.25x that range each way about the same middle (Owner 2026-12-23 「只是放大3v3」), so its grid is
// the 52 x 34 cells of the play-area picture with RELAY_FIELD_PAD cells more on every side.
// No collision is inferred from illustration alpha or decorative objects.
import { court } from './dataArenaBossFight.js';
import terrain from '../../../data/championship/data-arena-relay-maps.v1.json' with {type:'json'};
import { DATA_ARENA_TERRAIN as T, DATA_ARENA_DUEL_MAP } from './dataArenaConfig.js';
import { relayFieldLayout, RELAY_FIELD_COVER, RELAY_FIELD_PAD } from './dataArenaRelayArena.js';

export const RELAY_MAP_IDS=Object.freeze(Array.from({length:11},(_,i)=>`field_bm${String(i+1).padStart(2,'0')}_01`));
const terrainById=Object.fromEntries(terrain.fields.map(f=>[f.fieldId,f]));
const legend={'.':T.GROUND,'~':T.SHALLOW,'w':T.WATER,'=':T.WATER,'#':T.SOLID,'L':T.LAVA};
// The landscape grid, and the part of it the camera shows from its normal distance (the size of the old field).
export const RELAY_FIELD_COLS=52+2*RELAY_FIELD_PAD, RELAY_FIELD_ROWS=34+2*RELAY_FIELD_PAD;
const VIEW_COLS=52, VIEW_ROWS=34;
// The fighting range in world px of the play-area picture: its middle, half its width and height, and the slope of
// the far and near edges.
export const RELAY_RANGE=Object.freeze({centreX:832,centreY:656,halfWidth:880,halfHeight:540,slope:1/11});
export function relayRotateCell([c,r],rows=RELAY_FIELD_ROWS) { return [rows-1-r,c]; }
export function relayRotateRect([c,r,w,h,...tail],rows=RELAY_FIELD_ROWS) { return [rows-r-h,c,h,w,...tail]; }
/** Is the middle of this landscape cell inside the fighting range? */
export function relayInRange(c,r) {
  const x=(c+.5-RELAY_FIELD_PAD)*32-RELAY_RANGE.centreX,y=(r+.5-RELAY_FIELD_PAD)*32-RELAY_RANGE.centreY;
  return Math.abs(x)<=RELAY_RANGE.halfWidth&&Math.abs(y)<=RELAY_RANGE.halfHeight-Math.abs(x)*RELAY_RANGE.slope;
}

/** Turn walkable cells that no fully walkable 3x3 block covers into SOLID (in place); returns how many changed. */
export function relayClearSlivers(cells,naturalIce) {
  const rows=cells.length,cols=cells[0].length;
  const ice=new Set(naturalIce.map(([c,r])=>`${c},${r}`));
  const dry=(c,r)=>r>=0&&r<rows&&c>=0&&c<cols&&(cells[r][c]===T.GROUND||cells[r][c]===T.SHALLOW||ice.has(`${c},${r}`));
  const keep=new Set();
  for(let r=0;r+2<rows;r++)for(let c=0;c+2<cols;c++) {
    let all=true;for(let y=r;y<r+3&&all;y++)for(let x=c;x<c+3;x++)if(!dry(x,y)){all=false;break;}
    if(all)for(let y=r;y<r+3;y++)for(let x=c;x<c+3;x++)keep.add(`${x},${y}`);
  }
  let changed=0;
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)if(dry(c,r)&&!keep.has(`${c},${r}`)) {
    cells[r][c]=T.SOLID;changed++;
    const i=naturalIce.findIndex(([x,y])=>x===c&&y===r);if(i>=0)naturalIce.splice(i,1);
  }
  return changed;
}

// Choose the largest long-axis span on a connected, body-clear path after cover is placed. The two sides still start
// where the old range ended: the new ground lies behind them, so a fight opens at the same distance as before.
const FIRST_START_COL=4+RELAY_FIELD_PAD, LAST_START_COL=47+RELAY_FIELD_PAD, START_ROW=19+RELAY_FIELD_PAD;
function relayEndSpawns(cells, dry, covered) {
  const cols = cells[0].length;
  const open = new Set();
  function bodyFits(col, row) {
    for (let y = row - 1; y <= row + 1; y++) {
      for (let x = col - 1; x <= col + 1; x++) {
        if (!dry(x, y) || covered.has(`${x},${y}`)) return false;
      }
    }
    return true;
  }
  for (let row = 1; row < cells.length - 1; row++) {
    for (let col = 1; col < cols - 1; col++) {
      if (bodyFits(col, row)) open.add(row * cols + col);
    }
  }
  const column = cell => cell % cols;
  const row = cell => Math.floor(cell / cols);
  // Prefer the authored starting lane when several endpoints are tied.
  const offLane = cell => Math.abs(row(cell) - START_ROW);
  const mayStart = cell => column(cell) > FIRST_START_COL && column(cell) < LAST_START_COL;
  let best = null;
  let largestSpan = -1;
  for (const first of open) {
    const queue = [first];
    open.delete(first);
    let left = null, right = null;
    for (let i = 0; i < queue.length; i++) {
      const cell = queue[i];
      if (mayStart(cell)) {
        if (left === null || column(cell) < column(left) || (column(cell) === column(left) && offLane(cell) < offLane(left))) left = cell;
        if (right === null || column(cell) > column(right) || (column(cell) === column(right) && offLane(cell) < offLane(right))) right = cell;
      }
      for (const next of [cell - cols, cell + cols, cell - 1, cell + 1]) {
        if (open.delete(next)) queue.push(next);
      }
    }
    if (left === null) continue;
    const span = column(right) - column(left);
    if (span > largestSpan) {
      largestSpan = span;
      best = [[column(right), row(right)], [column(left), row(left)]];
    }
  }
  return best;
}

// Boss fields never enter the random, ranked or online map pool.
export function bossBattleMap(spec) {
  const {x,y,entry,left,right,top,bottom}=court;
  const cell=32, cols=2*x/cell, rows=2*y/cell;
  const centre=[x/cell-.5,y/cell-.5], home=[centre[0],centre[1]+entry/cell];
  return { battleFieldId:spec.field, bossCourt:true, portrait:false, cell, cols, rows,
    playerSpawn:home, mateSpawn:home, rivalSpawn:centre, bossSpawn:centre,
    rects:[[0,0,cols,top/cell,T.SOLID],[0,bottom/cell,cols,rows-bottom/cell,T.SOLID],
      [0,top/cell,left/cell,(bottom-top)/cell,T.SOLID],[right/cell,top/cell,cols-right/cell,(bottom-top)/cell,T.SOLID]],
    naturalIce:[], cover:[], arenaZones:[], stage:null, pylons:[], flammable:[], pods:[], beacons:[], fireCores:[], gates:[] };
}

export function relayBattleMap(fieldId,portrait=false,endSpawns=false,fieldControls=false,{cover:coverOn=RELAY_FIELD_COVER}={}) {
  if(!fieldId)return DATA_ARENA_DUEL_MAP;
  if(!RELAY_MAP_IDS.includes(fieldId))throw new RangeError('RELAY_UNKNOWN_FIELD');
  const doc=terrainById[fieldId],rects=[],naturalIce=[],cells=[];
  for(let r=0;r<RELAY_FIELD_ROWS;r++) {
    const row=[];
    for(let c=0;c<RELAY_FIELD_COLS;c++) {
      const symbol=doc?.grid[r]?.[c]??'.';
      const kind=relayInRange(c,r)?legend[symbol]:T.SOLID;
      row.push(kind);
      if(symbol==='='&&kind===T.WATER)naturalIce.push([c,r,1,1]);
    }
    cells.push(row);
  }
  // Edge slivers (Owner 2026-11-30: fighters got stuck by the pitch-side fences). A walkable cell that no fully
  // walkable 3x3 block covers is a one- or two-cell notch along the boundary or a lava bank, where a body can walk in
  // but not turn round. Such cells become SOLID. On the current fields this only closes four cells beside bm03's lava;
  // the fence corners themselves are handled in the simulation (routeAround, rescueFromWalls).
  relayClearSlivers(cells,naturalIce);
  for(let r=0;r<RELAY_FIELD_ROWS;r++) { const row=cells[r];
    for(let c=0;c<RELAY_FIELD_COLS;) { const first=c,kind=row[c++];while(c<RELAY_FIELD_COLS&&row[c]===kind)c++;if(kind!==T.GROUND)rects.push([first,r,c-first,1,kind]); } }
  // Both spawns are on dry ground in the same traversable connected component.
  const dry=(c,r)=>cells[r]?.[c]===T.GROUND||cells[r]?.[c]===T.SHALLOW||naturalIce.some(a=>a[0]===c&&a[1]===r);
  const candidates=[];for(let r=10+RELAY_FIELD_PAD;r<30+RELAY_FIELD_PAD;r++)for(let c=6+RELAY_FIELD_PAD;c<46+RELAY_FIELD_PAD;c++)if(dry(c,r)&&dry(c-1,r)&&dry(c+1,r)&&dry(c,r-1)&&dry(c,r+1))candidates.push([c,r]);
  const nearest=(point,list)=>[...list].sort((a,b)=>Math.hypot(a[0]-point[0],a[1]-point[1])-Math.hypot(b[0]-point[0],b[1]-point[1]))[0];
  const player=nearest([32+RELAY_FIELD_PAD,START_ROW],candidates),seen=new Set([player.join(',')]),queue=[player];
  for(let i=0;i<queue.length;i++)for(const [dc,dr] of [[1,0],[-1,0],[0,1],[0,-1]]) { const [c,r]=queue[i],p=[c+dc,r+dr],key=p.join(',');if(dry(...p)&&!seen.has(key)){seen.add(key);queue.push(p);} }
  const rival=nearest([19+RELAY_FIELD_PAD,START_ROW],candidates.filter(p=>seen.has(p.join(','))));
  // Stage three (2026-10-28): destructible cover becomes SOLID rects over the
  // walkable grid; natural ice under a block is removed so a broken block
  // leaves plain ground. Zones are cell centres for the timed arena events.
  // Owner 2026-12-08: the fields start open (RELAY_FIELD_COVER false); the lava field raises no shelves either.
  const layout=relayFieldLayout(fieldId,cells,new Set(naturalIce.map(([c,r])=>`${c},${r}`)),player,rival,{cover:coverOn});
  const basaltPilot = fieldControls && !portrait && fieldId === 'field_bm03_01';
  if (basaltPilot) layout.cover = [];
  const covered=new Set(layout.cover.flatMap(([c,r,w,h])=>Array.from({length:w*h},(_,i)=>`${c+i%w},${r+Math.floor(i/w)}`)));
  const [home,away] = (endSpawns && relayEndSpawns(cells,dry,covered)) || [player,rival];
  const ice=naturalIce.filter(([c,r])=>!covered.has(`${c},${r}`));
  const cover=layout.cover.map(block=>({rectIndex:rects.push([...block,T.SOLID])-1,block}));
  const point=p=>portrait?relayRotateCell(p):p;
  const rect=r=>portrait?relayRotateRect(r):r;
  return {battleFieldId:fieldId,basaltPilot,basaltShelves:basaltPilot&&Boolean(coverOn),portrait,cell:32,
    cols:portrait?RELAY_FIELD_ROWS:RELAY_FIELD_COLS,rows:portrait?RELAY_FIELD_COLS:RELAY_FIELD_ROWS,
    viewCols:portrait?VIEW_ROWS:VIEW_COLS,viewRows:portrait?VIEW_COLS:VIEW_ROWS,artPad:RELAY_FIELD_PAD*32,
    rects:rects.map(rect),
    naturalIce:ice.map(rect),
    stage:null,pylons:[],flammable:[],pods:[],beacons:[],fireCores:[],gates:[],
    cover:cover.map(({rectIndex,block})=>({rectIndex,rect:rect(block)})),coverMaterial:layout.theme?.material??null,
    arenaZones:layout.zones.map(point),
    playerSpawn:point(home),mateSpawn:point(home),rivalSpawn:point(away),bossSpawn:point(away)};
}

/**
 * The same field with the two ends traded when the player is to start on the other side (Owner 2026-12-08:
 * 「每一場我方應該要隨機在左邊或右邊」). `side` is 'left' or 'right'; anything else keeps the map as built.
 * The fields put the player on the right; portrait maps keep their own top and bottom.
 */
export function relayMapForSide(map, side) {
  if (!map?.battleFieldId || map.portrait || (side !== 'left' && side !== 'right')) return map;
  const playerRight = map.playerSpawn[0] >= map.rivalSpawn[0];
  if (playerRight === (side === 'right')) return map;
  return { ...map, playerSpawn: map.rivalSpawn, mateSpawn: map.rivalSpawn, rivalSpawn: map.playerSpawn, bossSpawn: map.playerSpawn };
}
