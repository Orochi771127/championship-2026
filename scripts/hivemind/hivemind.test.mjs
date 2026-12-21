import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { measure, overlap, eyes } from './audit.mjs';
import { plan, handoff, put, change, loadBoard, recheck, brief } from './ledger.mjs';
import { report } from './report.mjs';

const base='a'.repeat(40);
const ctx={base,head:base,branch:'dev',root:'tree',repo:base};
const job={base,id:'demo-1',title:'介面',owner:'ui',rules:['保留事件','不發布'],checks:['normal'],writes:['src/foo.js']};
const draft=()=>plan(job,ctx,[]);
const receipt={summary:'本機驗收',exceptions:['特殊事件'],results:{normal:{status:'unknown'}},next:'複查'};
const snap=()=>({head:base,files:[{path:'src/foo.js',sha256:'0'.repeat(64)}]});
function local(t){
  const d=mkdtempSync(join(tmpdir(),'hm-test-'));
  t.after(()=>rmSync(d,{recursive:true,force:true}));
  return d;
}
test('Reject out-of-tree paths, globs, ADS and ambiguous local paths',()=>{
  for(const path of ['../a','/outside','src//foo','a\\b','a*','a:evil','src/.git/refs','dir./a'])
    assert.throws(()=>plan({...job,writes:[path]},ctx,[]));
});
test('Case-insensitive claims and same worktree are exclusive, readers do not collide',()=>{
  const tasks=[draft()];
  assert.ok(plan({...job,id:'demo-2',writes:['SRC/Foo.js']},{...ctx,root:'other'},tasks).blocks.length);
  assert.ok(plan({...job,id:'demo-2',writes:['src/b']},ctx,tasks).blocks.length);
  assert.equal(plan({...job,id:'demo-2',writes:[]},ctx,tasks).blocks.length,0);
});
test('Different files in the same online contract still need one writer',()=>{
  const online=plan({...job,writes:['src/championship/online/a.js']},ctx,[]);
  assert.equal(plan({...job,id:'demo-3',writes:['server/b.js']},{...ctx,root:'b'},[online]).blocks.length,1);
});
test('Missing, stale or unreviewed dependencies, wrong head, frozen checkout',()=>{
  const pending={...job,id:'demo-2',depends:[job.id]};
  for(const prev of [[],[draft()],[{...draft(),state:'closed',alert:'old'}]])
    assert.ok(plan(pending,{...ctx,root:'other'},prev).blocks.length);
  for(const extra of [{primary:true},{head:'b'.repeat(40)},{branch:''}])
    assert.ok(plan(job,{...ctx,...extra},[]).blocks.length);
});
test('Compare-and-swap on event revisions prevents lost writes',t=>{
  const env={...ctx,home:local(t)}, board=loadBoard(env);
  put(env,board,draft());
  assert.throws(()=>put(env,board,draft()),/重讀/);
  const current=loadBoard(env);
  assert.throws(()=>change(env,current,'withdraw',job.id,0,'退出'));
  put(env,current,change(env,current,'withdraw',job.id,1,'退出'));
  assert.equal(loadBoard(env).tasks[0].state,'withdrawn');
});
test('Cannot drop an unknown check or promote it to pass without evidence',()=>{
  assert.throws(()=>handoff(draft(),{...receipt,results:{}},snap));
  assert.throws(()=>handoff(draft(),{...receipt,results:{normal:{status:'pass'}}},snap));
  const partial=handoff(draft(),receipt,snap);
  assert.equal(partial.state,'blocked');
  assert.throws(()=>change(ctx,{tasks:[partial]},'close',job.id,undefined));
});
test('Review snapshot flags a changed report or changed source, preserves exceptions',t=>{
  const file=join(local(t),'proof.txt');
  writeFileSync(file,'ok');
  const done=handoff(draft(),{...receipt,results:{normal:{file,status:'pass'}}},snap);
  recheck(done,snap);
  assert.equal(done.state,'review');
  assert.equal(brief(done).publication,'NOT_AUTHORIZED');
  assert.deepEqual(brief(done).exceptions,receipt.exceptions);
  assert.throws(()=>recheck(done,()=>({...snap(),files:[]})));
  writeFileSync(file,'changed');
  assert.throws(()=>recheck(done,snap));
});
test('Deduplicate multiple Claude blocks and count child only once, no transcript export',async t=>{
  const path=join(local(t),'c.jsonl');
  const row={timestamp:'2026-01-01T00:00:00Z',type:'assistant',requestId:'request',message:{id:'m',
    content:[{type:'tool_use',name:'Read',input:{secret:'do-not-export'},id:'one'}],
    usage:{input_tokens:10,cache_read_input_tokens:30,cache_creation_input_tokens:20,output_tokens:5}}};
  writeFileSync(path,[row,row].map(r=>JSON.stringify(r)).join('\n'));
  const src={kind:'claude',path,ranges:[[1,1,2]],sub:true};
  const result=await measure([{pr:1}],[src]);
  assert.equal(result.tasks[0].traffic,65);
  assert.equal(result.tasks[0].childTraffic,65);
  assert.equal(result.tasks[0].calls,1);
  assert.equal(result.tasks[0].duplicateRows,1);
  assert.ok(!JSON.stringify(result).includes('do-not-export'));
  await assert.rejects(measure([{pr:1}],[src,src]));
  await assert.rejects(measure([{pr:1}],[{...src,ranges:[[1,1,2],[1,2,2]]}]));
  await assert.rejects(measure([{pr:1}],[{...src,ranges:[[1,1,3]]}]));
  await assert.rejects(measure([{pr:1},{pr:2}],[{...src,ranges:[[1,1,1],[2,2,2]]}]));
});
test('Codex subtracts earlier cumulative baseline and excludes duplicate samples and reasoning subset',async t=>{
  const path=join(local(t),'x.jsonl');
  const meter=n=>JSON.stringify({type:'event_msg',timestamp:'2026-01-01T00:00:10Z',payload:{type:'token_count',info:{
    total_token_usage:{input_tokens:n,cached_input_tokens:2,output_tokens:3,reasoning_output_tokens:2,total_tokens:n+3}}}});
  writeFileSync(path,[meter(20),meter(20),meter(35),meter(35)].join('\n'));
  const run=async start=>(await measure([{pr:1}],[{path,kind:'codex',ranges:[[1,start,4]]}])).tasks[0];
  assert.equal((await run(1)).traffic,38);
  assert.equal((await run(2)).traffic,15);
});
test('Only src overlaps count and one pair cannot be counted twice',()=>{
  const files=['src/a','src/b','docs/doc'];
  const o=overlap([{pr:2,files},{pr:3,files},{pr:4,files:['docs/doc']}]);
  assert.equal(o.pairs,1);assert.equal(o.shared.length,2);
});
test('P75 is an advisory signal and null metrics are never zeroed',()=>{
  const b={tasks:[1,2,3,100].map(nonRead=>({nonRead}))};
  assert.equal(eyes({nonRead:4},b).length,1);
  assert.equal(eyes({nonRead:null},b).length,0);
  assert.equal(handoff(draft(),receipt,snap).receipt.cost.nonRead,null);
});
test('Local report escapes task text and has no external assets',()=>{
  const html=report(ctx,{tasks:[{...draft(),title:'<img src=invalid>'}]},null);
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('https://'));
});
