import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { nextMerges } from './monitor.mjs';
import { begin, candidates, collect, compare, progress, baselineFor } from './capture.mjs';
import { report } from './report.mjs';

const sha=n=>n.toString(16).padStart(40,'0');
const anchor=sha(0), repo=sha(99);
const when=n=>new Date(1760000000000+n*1000).toISOString();
const tasks=Array.from({length:10},(_,i)=>({pr:i+1,branch:'feat/test-'+(i+1),commit:sha(i+1),merged:when(30+i),
  traffic:100,nonRead:20,cacheRead:80,childTraffic:5,calls:3,resultBytes:50,minutes:8}));
const baseline={base:anchor,tasks};
const config={anchor,repo,after:when(0)};
function setup(t){
  const home=mkdtempSync(join(tmpdir(),'hm-cohort-'));
  t.after(()=>rmSync(home,{recursive:true,force:true}));
  const write=(file,obj)=>writeFileSync(join(home,file),JSON.stringify(obj));
  write('campaign.json',config);
  const ctx={home,repo,root:home,base:anchor,branch:'feat/test-1'};
  const log=(path,rows)=>{
    const file=join(home,path);
    mkdirSync(join(file,'..'),{recursive:true});
    writeFileSync(file,rows.map(row=>JSON.stringify(row)).join('\n')+'\n');
  };
  return {home,ctx,write,log};
}
const assistant=(id,time)=>({timestamp:when(time),type:'assistant',requestId:'rq'+id,
  message:{id,usage:{input_tokens:5,output_tokens:5,cache_read_input_tokens:40},content:[{type:'text',text:'PRIVATE'}]}});
const link=(v,time)=>({timestamp:when(time),type:'user',message:{content:[{type:'tool_result',content:v.link}]}});
const meter=(n,time)=>({timestamp:when(time),type:'event_msg',payload:{type:'token_count',info:{total_token_usage:{
  input_tokens:n,cached_input_tokens:Math.floor(n/2),output_tokens:5,total_tokens:n+5}}}});
const order=Array.from({length:14},(_,i)=>({commit:sha(i+1),parent:sha(i),merged:when(i+1),
  subject:i===0?'direct':i===2?'Subject (#13)':'Merge pull request #'+(i+11)+' from org/topic-'+i}));
test('Freeze first ten PRs after the anchor including squash, excluding direct commits and later work',()=>{
  const history={commit:id=>order.find(c=>c.commit===id)};
  assert.deepEqual(nextMerges(history,anchor,anchor),[]);
  const group=nextMerges(history,anchor,sha(14));
  assert.deepEqual(group.map(p=>p.pr),[12,13,14,15,16,17,18,19,20,21]);
  assert.equal(group[1].branch,null);
  assert.equal(group[2].branch,'topic-3');
});
test('A new campaign must keep the pinned measurement intact',t=>{
  const {ctx,write}=setup(t);
  write('baseline.json',baseline);
  assert.throws(()=>baselineFor(ctx,{...config,baselineSha256:'mismatch'}));
  assert.equal(progress(ctx),null);
  assert.equal(begin({...ctx,repo:'different'}).meter,'inactive');
  assert.throws(()=>begin({...ctx,primary:true}));
  assert.equal(begin(ctx,true).meter,'preview');
});
test('Claude marker, subagent, duplicate block, second PR and private-neighbor isolation',async t=>{
  const {ctx,log,home}=setup(t);
  const a=begin(ctx),b=begin({...ctx,branch:tasks[1].branch});
  const markers=[a,b].map((m,i)=>({token:m.link.slice(8),branch:m.branch,at:when(2+5*i)}));
  const dir='.claude/projects/drive-project/';
  log(dir+'m.jsonl',[assistant('old',-1),assistant('A',1),link(a,2),assistant('A',1),
    {type:'user',timestamp:when(6),message:{content:'another task'}},link(b,7),assistant('B',8)]);
  log(dir+'m/subagents/k.jsonl',[assistant('child',1),assistant('late',8)]);
  log('.claude/projects/unrelated/o.jsonl',[assistant('elsewhere',1)]);
  const files=candidates(['drive/project'],Date.parse(config.after),home);
  assert.equal(files.length,2);
  const result=await collect(files,config,markers,tasks.slice(0,3));
  assert.deepEqual(result.map(r=>r.traffic),[150,50,undefined]);
  assert.deepEqual(result.map(r=>r.state),['linked','linked','missing']);
  assert.equal(result[0].childTraffic,100);
  assert(!JSON.stringify(result).includes('PRIVATE'));
  assert(!JSON.stringify(result).includes(home));
});
test('Codex cumulative cursor excludes gaps across A/B/A, filters unrelated cwd, counts subagents',async t=>{
  const {log,home}=setup(t);
  const dir='.codex/sessions/2026/01/01/';
  const cmd=(token,n)=>({timestamp:when(n),type:'response_item',payload:{type:'function_call_output',output:'HM-LINK-'+token}});
  const meta=(id,cwd,source)=>({timestamp:when(-4),type:'session_meta',payload:{id,cwd,source}});
  const turn=n=>({timestamp:when(n),type:'event_msg',payload:{type:'user_message'}});
  log(dir+'a.jsonl',[meta('p','work'),meter(10,-1),turn(1),cmd('one',2),meter(30,3),
    turn(4),cmd('two',5),meter(80,6),turn(7),cmd('three',8),meter(120,9)]);
  log(dir+'b.jsonl',[meta('child','work',{subagent:{thread_spawn:{parent_thread_id:'p'}}}),meter(15,2)]);
  log(dir+'x.jsonl',[meta('x','other'),cmd('one',2),meter(6000,3)]);
  const markers=['one','two','three'].map((token,i)=>({token,at:when(2+3*i),branch:tasks[i%2].branch}));
  const data=await collect(candidates(['work'],0,home),config,markers,tasks.slice(0,2));
  assert.equal(data[0].traffic,80);
  assert.equal(data[0].childTraffic,20);
  assert.equal(data[1].traffic,50);
});
test('No final percentages for missing usage, incomplete cohort or grace window',()=>{
  for(const [list,now] of [[tasks.slice(0,9),when(900)],[tasks,when(50)],[[{state:'missing'},...tasks.slice(1)],when(900)]]){
    const c=compare(baseline,list,anchor,Date.parse(now));
    assert(!c.complete);
    assert.equal(c.metrics.nonRead.percent,null);
  }
  const c=compare(baseline,tasks.map(t=>({...t,nonRead:16})),anchor,Date.parse(when(900)));
  assert(c.complete);assert.equal(c.metrics.nonRead.percent,-20);
  assert.match(report({base:anchor},{tasks:[]},null,new Date(),c),/-20%/);
});
test('Unmarked work is identified as inferred, missing logs do not create free tasks',async t=>{
  const {home,log}=setup(t);
  log('.claude/projects/work/test.jsonl',[{...assistant('x',1),gitBranch:tasks[0].branch}]);
  const data=await collect(candidates(['work'],0,home),config,[],tasks.slice(0,2));
  assert.deepEqual(data.map(r=>r.state),['inferred','missing']);
  const c=compare(baseline,[],anchor);
  assert.equal(c.metrics.traffic.current,null);
});
