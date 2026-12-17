import test from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {originalHuntPlacedCells,originalHuntPlacedSequences,ORIGINAL_HUNT_PLACED_MANIFEST,HUNT_FEEDBACK_ART_MANIFEST} from '../tools/authoring/legacy-render/huntFeedbackArt.mjs';

// HUNT_PLACED_ANIMATION_V2_20261214: a placed-tool bank may be animated again with its own frames. The game still
// asks for sequences by the old ids and counts a finishing effect back from the old lengths, so those stay fixed.
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const placed=read(ORIGINAL_HUNT_PLACED_MANIFEST),reference=read(HUNT_FEEDBACK_ART_MANIFEST);
const published=read('assets/production/public-runtime/hunt-feedback.render.v1.json');
const native=bank=>reference.banks.find(row=>row.kind===bank.kind&&row.itemIndex===bank.itemIndex);
const length=sequence=>sequence.frames.reduce((sum,frame)=>sum+frame.ticks,0);
const animated=placed.banks.filter(bank=>bank.sequences);
const copy=value=>JSON.parse(JSON.stringify(value));

test('every placed-tool bank the game is given keeps the ids, modes and lengths the hunt asks for',()=>{
  assert.equal(published.banks.length,reference.banks.length);
  for(const bank of published.banks){
    const old=native(bank),cells=new Set(bank.cells.map(cell=>cell.cell));
    assert.deepEqual(bank.sequences.map(s=>[s.id,s.playbackMode,s.loopStartFrame,length(s)]),old.sequences.map(s=>[s.id,s.playbackMode,s.loopStartFrame,length(s)]),`${bank.kind} ${bank.itemIndex}`);
    for(const sequence of bank.sequences)for(const frame of sequence.frames)assert.ok(cells.has(frame.cell),`${bank.kind} ${bank.itemIndex} sequence ${sequence.id} cell ${frame.cell}`);
    for(const cell of bank.cells)assert.ok(!cell.src.includes('internal-faithful-baseline'),cell.src);
  }
});

test('a bank animated again is published with its own frames, and moves more than the two-picture loops it replaces',()=>{
  assert.ok(animated.length>0);
  for(const bank of animated){
    const out=published.banks.find(row=>row.kind===bank.kind&&row.itemIndex===bank.itemIndex);
    assert.deepEqual(out.sequences,originalHuntPlacedSequences(placed,native(bank)),bank.name);
    assert.deepEqual(out.cells.map(cell=>cell.src),bank.cells.map(cell=>cell.src),bank.name);
    for(const cell of bank.cells)assert.ok(fs.existsSync(cell.src),cell.src);
    // The loop a player watches longest (walking decoy, glowing lamp, waiting bomb or mine) is drawn as real motion.
    const loop=bank.sequences.find(s=>s.id===0&&s.playbackMode===2&&length(s)>=24);
    if(loop)assert.ok(new Set(loop.frames.map(frame=>frame.cell)).size>=6,`${bank.name} idle loop frames`);
  }
});

test('a bank without its own timelines keeps the old bank\'s, and must cover exactly its cells',()=>{
  const plain=placed.banks.find(bank=>!bank.sequences);
  if(!plain)return;
  assert.equal(originalHuntPlacedSequences(placed,native(plain)),null);
  const short=copy(placed),row=short.banks.find(bank=>bank.name===plain.name);row.cells.pop();
  const kept=plain.kind==='MEAT'&&plain.itemIndex===0?[0,1,2,3]:[];
  assert.throws(()=>originalHuntPlacedCells(short,native(plain),kept),/HUNT_ORIGINAL_PLACED_CELLS_INCOMPLETE/);
});

test('own timelines are refused when an id, a mode, a length or a cell does not fit',()=>{
  const bank=animated[0],old=native(bank);
  const broken=change=>{const next=copy(placed);change(next.banks.find(row=>row.name===bank.name));return next;};
  assert.throws(()=>originalHuntPlacedSequences(broken(row=>{row.sequences[0].frames[0].ticks+=1;}),old),/HUNT_ORIGINAL_PLACED_TIMELINE_INVALID/);
  assert.throws(()=>originalHuntPlacedSequences(broken(row=>{row.sequences[0].id=99;}),old),/HUNT_ORIGINAL_PLACED_TIMELINE_INVALID/);
  assert.throws(()=>originalHuntPlacedSequences(broken(row=>{row.sequences[0].playbackMode=row.sequences[0].playbackMode===2?1:2;}),old),/HUNT_ORIGINAL_PLACED_TIMELINE_INVALID/);
  assert.throws(()=>originalHuntPlacedSequences(broken(row=>{row.sequences.pop();}),old),/HUNT_ORIGINAL_PLACED_TIMELINE_INVALID/);
  assert.throws(()=>originalHuntPlacedSequences(broken(row=>{row.sequences[0].frames[0].cell=9999;}),old),/HUNT_ORIGINAL_PLACED_TIMELINE_INVALID/);
  assert.throws(()=>originalHuntPlacedSequences(broken(row=>{const last=row.cells.at(-1);row.cells.push({...last,cell:last.cell+1});}),old),/HUNT_ORIGINAL_PLACED_CELL_UNUSED/);
  assert.throws(()=>originalHuntPlacedCells(broken(row=>{row.cells.reverse();}),old),/HUNT_ORIGINAL_PLACED_CELLS_INVALID/);
  assert.throws(()=>originalHuntPlacedCells(placed,old,[bank.cells[0].cell]),/HUNT_ORIGINAL_PLACED_CELLS_INVALID/);
});

test('Blender hunt pictures agree with the runtime and their twelve equipment cards',()=>{
  const buttons={'meat-large':35,'meat-poison':36,'meat-paralysis':37,'decoy-evolved':39,
    'lamp-yellow':40,'lamp-blue':41,'bomb-normal':42,'bomb-sleep':43,'bomb-paralysis':44,
    'bomb-flash':45,'mine-giant':47,prison:49};
  const files=new Map(read('assets/production/items/icon-style-r1/manifest.json').files.map(row=>[row.path,row.sha256]));
  const actual=path=>createHash('sha256').update(fs.readFileSync(path)).digest('hex');
  let frames=0;
  for(const [name,index] of Object.entries(buttons)){
    const path='assets/production/items/hunt-tools-r1/tool-'+index+'_160.webp';
    assert.equal(actual(path),files.get(path),path);
    const bank=placed.banks.find(b=>b.name===name);
    const game=published.banks.find(b=>b.kind===bank.kind&&b.itemIndex===bank.itemIndex);
    const count=bank.kind==='MEAT'?4:['BOMB','MINE'].includes(bank.kind)?13:bank.cells.length;
    const hashes=new Set();
    for(const cell of bank.cells.slice(0,count)){
      const hash=actual(cell.src);
      assert.equal(hash,cell.sha256,cell.src);
      assert.equal(hash,files.get(cell.src),cell.src);
      assert.equal(hash,game.cells.find(c=>c.cell===cell.cell).sha256,cell.src);
      hashes.add(hash);
      frames++;
    }
    assert.ok(hashes.size>=Math.min(count,4),name+' has distinct poses');
  }
  assert.equal(frames,164);
});
