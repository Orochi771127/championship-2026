// Local, opt-in collection. Only aggregate counters and line fingerprints leave this module.
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { join, basename, dirname } from 'node:path';
import { homedir } from 'node:os';
import { json } from './ledger.mjs';
import { measure } from './audit.mjs';

const hash=s=>createHash('sha256').update(s).digest('hex');
const norm=s=>String(s??'').replace(/^\\\\\?\\/,'').replaceAll('\\','/').replace(/\/$/,'').toLowerCase();
const iso=value=>new Date(value).toISOString();
const grace=10*60*1000;
const uuid=/^[a-f0-9-]{36}$/i;
export function atomic(path,value) {
  const tmp=join(dirname(path),randomUUID()+'.tmp');
  writeFileSync(tmp,typeof value==='string'?value:JSON.stringify(value,null,2)+'\n',{mode:0o600,flag:'wx'});
  renameSync(tmp,path);
}
export function campaign(ctx){
  const file=join(ctx.home,'campaign.json');
  if(!existsSync(file))return null;
  const config=json(file);
  if(config.repo!==ctx.repo)return null;
  return config;
}
export function progress(ctx){
  const file=join(ctx.home,'comparison.json');
  if(!existsSync(file)) return null;
  const data=json(file);
  return data.anchor===campaign(ctx)?.anchor?data:null;
}
export function begin(ctx,dry=false){
  if(ctx.primary || !ctx.branch || ctx.branch==='main')throw Error('請在本批開發分支的獨立工作樹登記');
  const config=campaign(ctx);
  if(!config || progress(ctx)?.complete)return {meter:'inactive'};
  const token=randomUUID();
  const entry={token,branch:ctx.branch,root:ctx.root,base:ctx.base,at:new Date().toISOString(),
    thread:uuid.test(process.env.CODEX_THREAD_ID)?process.env.CODEX_THREAD_ID:null};
  if(!dry){
    const folder=join(ctx.home,'links',config.anchor);
    mkdirSync(folder,{recursive:true});
    writeFileSync(join(folder,token+'.json'),JSON.stringify(entry),{flag:'wx',mode:0o600});
  }
  return {meter:dry?'preview':'linked',link:'HM-LINK-'+token,branch:ctx.branch};
}
function list(dir,suffix){
  if(!existsSync(dir))return [];
  return readdirSync(dir,{withFileTypes:true}).filter(e=>!e.isSymbolicLink() &&
    (suffix ? e.isFile()&&e.name.endsWith(suffix) : e.isDirectory())).map(e=>join(dir,e.name));
}
export function links(home,anchor){
  return list(join(home,'links',anchor),'.json').map(json);
}
// Identify exactly one project before examining a conversation. Never persist prompts, tool arguments or outputs.
export function candidates(roots,since,user=homedir()){
  const result=[];
  const allowed=new Set(roots.map(norm));
  const claude=join(user,'.claude','projects');
  const ids=new Set(roots.map(p=>norm(p).replace(/[^a-z0-9]/gi,'-')));
  for(const d of list(claude)){
    if(!ids.has(basename(d).toLowerCase()))continue;
    for(const path of list(d,'.jsonl')){
      if(statSync(path).mtimeMs>=since)result.push({path,kind:'claude',id:basename(path,'.jsonl')});
      for(const file of list(join(d,basename(path,'.jsonl'),'subagents'),'.jsonl')){
        if(statSync(file).mtimeMs>=since)result.push({path:file,kind:'claude',id:basename(file,'.jsonl'),parent:basename(path,'.jsonl')});
      }
    }
  }
  const codex=join(user,'.codex','sessions');
  for(const year of list(codex)) for(const month of list(year)) for(const day of list(month)){
    for(const path of list(day,'.jsonl')){
      if(statSync(path).mtimeMs<since)continue;
      result.push({path,kind:'codex',allowed});
    }
  }
  return result;
}

function signal(r,kind){
  if(kind==='codex'){
    const p=r.payload;
    if(r.type==='event_msg'&&p?.type==='user_message')return {turn:true};
    if(r.type==='response_item'&&p?.type==='function_call_output')return {result:p.output};
    if(r.type==='response_item'&&p?.type==='function_call')return {cmd:p.arguments};
  }else{
    const blocks=r.message?.content;
    if(r.type==='assistant'&&Array.isArray(blocks)){
      return {cmd:blocks.filter(b=>b.type==='tool_use').map(b=>b.input?.command??'').join('\n')};
    }
    if(r.type==='user'&&Array.isArray(blocks)&&blocks.some(b=>b.type==='tool_result')){
      return {result:blocks.filter(b=>b.type==='tool_result'&&typeof b.content==='string').map(b=>b.content).join('\n')};
    }
    if(r.type==='user'&&!r.isMeta&&!r.isCompactSummary&&
      !(typeof blocks==='string'&&blocks.trimStart().startsWith('<')))return {turn:true};
  }
  return {};
}
function eventMeter(r,kind){
  return kind==='codex' ? r.type==='event_msg'&&r.payload?.type==='token_count'&&r.payload.info?.total_token_usage
    : r.type==='assistant'&&r.message?.usage&&r.message?.id&&r.message?.model!=='<synthetic>';
}
// A binding takes effect from the current user turn, never before the campaign.
async function inspect(file,config,markers,prs){
  const lines=[], hits=[];
  const start=Date.parse(config.after), end=Date.parse(prs.at(-1).merged)+grace;
  let i=0,turn=0;
  const stream=createReadStream(file.path);
  try{
    for await(const line of createInterface({input:stream,crlfDelay:Infinity})){
      i++;
      let r;
      try{r=JSON.parse(line);}catch{if(i===1)return null;continue;}
      if(i===1&&file.kind==='codex'){
        if(r.type!=='session_meta'||!file.allowed.has(norm(r.payload?.cwd)))return null;
        file.id=r.payload.id;
        file.parent=r.payload.source?.subagent?.thread_spawn?.parent_thread_id;
      }
      const t=Date.parse(r.timestamp);
      if(!Number.isFinite(t)||t<start||t>end)continue;
      const s=signal(r,file.kind);
      if(!turn || s.turn)turn=i;
      const indexed=lines.push({i,t,meter:!!eventMeter(r,file.kind)})-1;
      if(file.parent)continue;
      const result=String(s.result??'');
      const link=result.includes('HM-LINK-')&&markers.find(m=>result.includes('HM-LINK-'+m.token)&&Math.abs(t-Date.parse(m.at))<5*60000);
      const cmd=String(s.cmd??'').replaceAll('\\\\','/').replaceAll('\\','/');
      const eligible=prs.filter(p=>t<=Date.parse(p.merged)+grace);
      const named=Array.from(cmd.matchAll(/\b(?:switch|checkout|worktree add)\s+(?:-[bBcC]\s+)?["']?([\w./-]+)/g));
      const explicit=named.map(m=>eligible.find(p=>p.branch===m[1])).filter(Boolean).at(-1);
      const direct=explicit || eligible.find(p=>p.branch && r.gitBranch===p.branch) ||
        eligible.find(p=>p.branch && cmd.includes(p.branch)&&/\bgit\b.*\b(?:worktree add|switch|checkout|push)\b|\bgh pr create\b/.test(cmd));
      if(link || direct)hits.push({index:indexed,start:turn,branch:link?link.branch:direct.branch,strong:!!link});
    }
  }finally{stream.destroy();}
  if(!lines.length)return null;
  if(!file.parent)for(const marker of markers){
    if(!marker.thread||marker.thread!==file.id)continue;
    const at=Date.parse(marker.at);
    const index=lines.findIndex(l=>l.t>=at);
    if(index<0||hits.some(h=>h.strong&&h.branch===marker.branch))continue;
    hits.push({index,start:lines[index].i,branch:marker.branch,strong:true});
  }
  return {...file,lines,hits};
}

function assign(session,prs,parent){
  const {lines,hits}=session;
  const boundaries=[];
  if(!session.parent){
    const strong=hits.filter(h=>h.strong);
    for(const h of (strong.length?strong:hits).sort((a,b)=>a.index-b.index)){
      const time=lines[h.index].t;
      const pr=prs.find(p=>p.branch===h.branch&&time<=Date.parse(p.merged)+grace);
      const prev=boundaries.at(-1);
      if(prev && prev.pr===pr?.pr)continue;
      boundaries.push({i:prev&&(!h.strong||prev.i>=h.start)?lines[h.index].i:h.start,pr:pr?.pr,method:h.strong?'link':'branch'});
    }
  }
  const ranges=[];
  // A child belongs to the turn in which it was launched even when its parent changes PR.
  const inherited=parent?.ranges.find(s=>s.start<=lines[0].t && lines[0].t<=s.end);
  for(const line of lines){
    const step=parent ? inherited : boundaries.findLast(s=>s.i<=line.i);
    if(!step?.pr)continue;
    const pr=prs.find(p=>p.pr===step.pr);
    if(line.t>Date.parse(pr.merged)+grace)continue;
    let r=ranges.at(-1);
    if(!r || r.pr!==pr.pr){
      r={pr:pr.pr,method:parent?'child':step.method,first:line.i,start:line.t,meter:false};
      ranges.push(r);
    }
    r.end=line.t;r.last=line.i;r.meter ||= line.meter;
  }
  return {...session,ranges:ranges.filter(r=>r.meter)};
}

export async function collect(files,config,markers,prs){
  const sessions=[];
  for(const file of files){
    const row=await inspect(file,config,markers,prs);
    if(row)sessions.push(row);
  }
  const bound=new Map();
  for(let pass=0;pass<=sessions.length;pass++){
    const last=bound.size;
    for(const file of sessions){
      if(bound.has(file.id) || (file.parent&&!bound.has(file.parent)))continue;
      bound.set(file.id,assign(file,prs,bound.get(file.parent)));
    }
    if(last===bound.size)break;
  }
  const tasks=[];
  for(const {pr:number,branch,merged,commit} of prs){
    const pr={pr:number,branch,merged,commit};
    const sources=[], methods=new Set();
    for(const s of bound.values()){
      const ranges=s.ranges.filter(r=>r.pr===pr.pr);
      if(!ranges.length)continue;
      for(const r of ranges)methods.add(r.method);
      sources.push({kind:s.kind,path:s.path,sub:!!s.parent,ranges:ranges.map(r=>[r.pr,r.first,r.last])});
    }
    if(!sources.length){tasks.push({...pr,state:'missing'});continue;}
    try{
      const {tasks:[t],fingerprints}=await measure([pr],sources);
      const state=methods.has('link')?'linked':'inferred';
      tasks.push({...t,state,methods:[...methods],fingerprints});
    }catch{
      tasks.push({...pr,state:'invalid'});
    }
  }
  return tasks;
}
export function compare(baseline,tasks,anchor,now=Date.now()){
  const measured=tasks.filter(t=>Number.isSafeInteger(t.traffic)&&t.traffic>0);
  const complete=tasks.length===10 && measured.length===10 && now>=Date.parse(tasks[9].merged)+grace;
  const sum=(list,k)=>list.reduce((s,r)=>s+r[k],0);
  const metrics={};
  for(const k of ['traffic','nonRead','cacheRead','childTraffic','calls','resultBytes','minutes']){
    const before=sum(baseline.tasks,k);
    const current=measured.length?sum(measured,k):null;
    metrics[k]={before,current,percent:complete&&before?Number(((current/before-1)*100).toFixed(2)):null};
  }
  return {version:1,anchor,baseline:baseline.base,target:10,observed:tasks.length,measured:measured.length,
    inferred:measured.filter(t=>t.state==='inferred').length,complete,updated:iso(now),metrics,tasks};
}
export function baselineFor(ctx,config){
  const bytes=readFileSync(join(ctx.home,'baseline.json'));
  if(hash(bytes)!==config.baselineSha256)throw Error('基準指紋不符，暫停統計');
  const data=JSON.parse(bytes);
  if(data.tasks?.length!==10||data.base!==config.baseline)throw Error('基準取樣不符');
  return data;
}
