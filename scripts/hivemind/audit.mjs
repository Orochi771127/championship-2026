// Read only the explicitly mapped segments. Never copy transcript text into reports.
import { createHash } from 'node:crypto';
import { createReadStream, readFileSync, realpathSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { execFileSync } from 'node:child_process';

const zero = () => ({fresh:0, write:0, read:0, out:0});
const add = (a,b) => { for (const k of Object.keys(zero())) a[k] += b[k]; };
const amount = t => t.fresh + t.write + t.read + t.out;
const digest = s => createHash('sha256').update(s).digest('hex');
const check = (v,reason) => { if (!v) throw Error(reason); };
const size = v => Buffer.byteLength(typeof v === 'string' ? v : JSON.stringify(v ?? ''));
const git = (...args) => execFileSync('git',['-c','core.quotePath=false',...args],{encoding:'utf8',maxBuffer:16e6}).trim();

export function history(base,limit=10) {
  check(/^[0-9a-f]{40}$/.test(base) && Number.isInteger(limit) && limit>0 && limit<=100,'Invalid history selection');
  const log = git('log','--first-parent','--merges','--grep=^Merge pull request #','--format=%H %cI %s','-n',String(limit),base);
  return log.split('\n').filter(Boolean).map(line => {
    const [,commit,merged,id] = line.match(/^(\w+) (\S+) Merge pull request #(\d+) /) ?? [];
    check(id, 'Unexpected PR format');
    const files = git('diff','--no-renames','--name-only','-z',commit+'^1',commit,'--').split('\0').filter(Boolean);
    return {pr:Number(id),commit,merged,files};
  });
}

function row(meta) {
  return {...meta, claude:zero(), codex:zero(), child:zero(), requests:0, duplicateRows:0, sublogs:0,
    calls:0, repeats:0, checkCalls:0, checkRepeats:0, polls:0, agentCalls:0, agentBytes:0,
    results:0, imageChars:0, textBytes:0, resultBytes:0, repeatBytes:0, compactions:0, stamps:[], commands:new Set(), outputs:new Set()};
}
function usage(t,record) {
  const u=record.message.usage;
  const next = {fresh:u.input_tokens, write:u.cache_creation_input_tokens??0,read:u.cache_read_input_tokens??0,out:u.output_tokens};
  for(const k of Object.keys(t)) {
    check(Number.isSafeInteger(next[k]) && next[k]>=0,'Bad usage counter');
    t[k] = Math.max(t[k],next[k]);
  }
}
function call(a, tool, calls) {
  if (calls.has(tool.id)) return;
  const name=tool.name ?? '', input=tool.input ?? {}, command=input.command??'';
  const agent=/^(Agent|Task|SendMessage|TaskOutput|spawn_agent|send_message)$/.test(name);
  calls.set(tool.id,agent);
  if(agent){ a.agentCalls++; a.agentBytes+=size(input); }
  const key = digest(JSON.stringify([name,input]));
  const repeat=a.commands.has(key);
  a.calls++; a.repeats+=Number(repeat); a.commands.add(key);
  if (/\bgh\s+(?:pr\s+(?:checks|view)|run\s+(?:list|view|watch))\b/.test(command)) a.polls++;
  if (/\b(?:npm (?:run )?(?:test|build)|node --test|node (?:\.\/)?tests\/|node (?:\.\/)?scripts\/(?:build|check|validate|assert))/.test(command)) {
    a.checkCalls++; a.checkRepeats+=Number(repeat);
  }
}
function result(a, id, content, calls) {
  const s=typeof content==='string' ? content : JSON.stringify(content??'');
  const n=size(s), key=digest(s);
  if(typeof content==='string') a.textBytes+=size(content);
  if(Array.isArray(content)) for (const b of content) {
    if(b?.type==='image') a.imageChars+=(b.source?.data??'').length;
    if(b?.type==='text') a.textBytes+=size(b.text??'');
  }
  if(calls.get(id)) a.agentBytes+=n;
  if(a.outputs.has(key)) a.repeatBytes+=n;
  a.outputs.add(key); a.resultBytes+=n; a.results++;
}

export async function measure(meta,sources) {
  const rows=new Map(meta.map(m=>[m.pr,row(m)])), seenFiles=new Set(), messages=new Map(), calls=new Map();
  const fingerprints=[];
  for (const {path,kind,ranges,sub} of sources) {
    const file=realpathSync(path);
    check(!seenFiles.has(file) && /\.jsonl$/i.test(file) && ['claude','codex'].includes(kind),'Invalid or duplicate source');
    seenFiles.add(file);
    let end=0, i=0, last=0, codex=null, before=zero();
    const counted=new Set();
    const hash=createHash('sha256');
    for (const [pr,start,stop] of ranges) {
      check(rows.has(pr) && Number.isInteger(start) && Number.isInteger(stop) && start>end && stop>=start,'Invalid or overlapping attribution');
      if(sub && !counted.has(pr)) rows.get(pr).sublogs++;
      counted.add(pr);
      end=stop;
    }
    // Sum only in-range increments. Out-of-range snapshots advance the cursor.
    const stream=createReadStream(file);
    try {
      for await (const line of createInterface({input:stream,crlfDelay:Infinity})) {
        if(++i>end) break;
        const slice=ranges.find(([,l,r])=>l<=i && i<=r);
        if(!slice && kind==='codex'){
          const prior=JSON.parse(line);
          const u=prior.type==='event_msg' && prior.payload?.type==='token_count' && prior.payload?.info?.total_token_usage;
          if(u){
            before={fresh:u.input_tokens-(u.cached_input_tokens??0)-(u.cache_write_input_tokens??0),
              write:u.cache_write_input_tokens??0,read:u.cached_input_tokens??0,out:u.output_tokens};
            last=u.total_tokens;
          }
        }
        if(!slice) continue;
        hash.update(line).update('\n');
        let rec;
        try {rec=JSON.parse(line);} catch {throw Error('Malformed source '+(fingerprints.length+1)+' line '+i);}
        const a=rows.get(slice[0]), t=Date.parse(rec.timestamp);
        if(kind==='codex'){
          const e=rec.payload ?? {};
          if(rec.type==='event_msg' && e.type==='token_count' && e.info?.total_token_usage){
            const u=e.info.total_token_usage;
            check(u.total_tokens>=last && u.input_tokens+u.output_tokens===u.total_tokens,'Non-monotone Codex counter');
            if(u.total_tokens!==last) a.stamps.push(t);
            last=u.total_tokens;
            codex={fresh:u.input_tokens-(u.cached_input_tokens??0)-(u.cache_write_input_tokens??0),
              write:u.cache_write_input_tokens??0,read:u.cached_input_tokens??0,out:u.output_tokens};
            check(Object.values(codex).every(v=>Number.isSafeInteger(v)&&v>=0),'Bad Codex split');
            const delta=zero();
            for(const k of Object.keys(delta)){
              delta[k]=codex[k]-before[k];
              check(delta[k]>=0,'Codex counter reset');
            }
            add(a.codex,delta); if(sub) add(a.child,delta);
            before=codex;
          }
          if(rec.type==='response_item' && ['function_call','custom_tool_call'].includes(e.type))
            call(a,{id:e.call_id,name:e.name,input:{raw:e.arguments??e.input}},calls);
          if(rec.type==='response_item' && ['function_call_output','custom_tool_call_output'].includes(e.type))
            result(a,e.call_id,e.output,calls);
          continue;
        }
        if(rec.type==='system' && rec.subtype==='compact_boundary') a.compactions++;
        const m=rec.message;
        if(rec.type==='assistant' && m?.usage && m.id && m.model!=='<synthetic>'){
          const key=(rec.requestId??'')+'|'+m.id;
          let item=messages.get(key);
          if(!item){
            item={a,sub,tokens:zero()}; messages.set(key,item); a.requests++; a.stamps.push(t);
          }else { check(item.a===a && item.sub===sub,'Split message across tasks, adjust boundaries'); a.duplicateRows++; }
          usage(item.tokens,rec);
          if(Array.isArray(m.content)) for(const b of m.content) if(b.type==='tool_use') call(item.a,b,calls);
        }
        if(rec.type==='user' && Array.isArray(m?.content)) for(const b of m.content)
          if(b.type==='tool_result') result(a,b.tool_use_id,b.content,calls);
      }
    }finally{stream.destroy();}
    check(i>=end,'Source truncated');
    if(kind==='codex')check(codex,'Missing Codex usage');
    fingerprints.push({kind,sub:!!sub,ranges,sha256:hash.digest('hex')});
  }
  for(const {a,sub,tokens} of messages.values()){
    add(a.claude,tokens); if(sub) add(a.child,tokens);
  }
  for(const a of rows.values()){
    const times=a.stamps.sort((x,y)=>x-y);
    check(times.length && times.every(Number.isFinite),'Missing usage for #'+a.pr);
    a.first=new Date(times[0]).toISOString(); a.last=new Date(times.at(-1)).toISOString();
    a.minutes=Math.round(times.reduce((sum,t,i)=>sum+(i && t-times[i-1]<=300000?t-times[i-1]:0),0)/60000);
    a.traffic=amount(a.claude)+amount(a.codex); a.cacheRead=a.claude.read+a.codex.read;
    a.nonRead=a.traffic-a.cacheRead; a.childTraffic=amount(a.child);
    delete a.stamps; delete a.commands; delete a.outputs;
  }
  return {tasks:[...rows.values()],fingerprints};
}

export function overlap(tasks) {
  const owners=new Map(), pairs=new Set();
  for(const a of tasks){
    for(const name of a.files.filter(s=>s.startsWith('src/'))){
      const ids=owners.get(name)??[];
      for(const id of ids) pairs.add([id,a.pr].sort().join('/'));
      ids.push(a.pr); owners.set(name,ids);
    }
  }
  return {files:owners.size,pairs:pairs.size,shared:[...owners].filter(([,ids])=>ids.length>1)
    .sort((a,b)=>b[1].length-a[1].length).map(([file,prs])=>({file,prs}))};
}
export function eyes(metrics,baseline) {
  if(!baseline?.tasks?.length) return [];
  const notes=[];
  for(const [k,field,label,advice] of [
    ['nonRead','nonRead','扣除快取讀取的流量','按領域切分，保留例外與證據索引'],
    ['childLogs','sublogs','子任務數','檢查各審查清單是否互斥'],
    ['toolBytes','resultBytes','工具結果量','保留原件，回報失敗項與檔案位置'],
    ['minutes','minutes','估計活動分鐘','檢查等待與重試']
  ]){
    const values=baseline.tasks.map(t=>t[field]).sort((a,b)=>a-b);
    const q=values[Math.ceil(values.length*.75)-1];
    if(metrics?.[k]!=null && metrics[k]>q)notes.push(label+'超過樣本 P75（'+q+'），'+advice);
  }
  return notes;
}

export async function meter(file,baseline){
  const {sources}=JSON.parse(readFileSync(file,'utf8'));
  const {tasks:[t],fingerprints}=await measure([{pr:1}],sources);
  const metrics={nonRead:t.nonRead,cacheRead:t.cacheRead,minutes:t.minutes,childLogs:t.sublogs,toolBytes:t.resultBytes};
  return {metrics,advice:eyes(metrics,baseline),claude:t.claude,codex:t.codex,child:t.child,fingerprints};
}

export async function audit(plan) {
  const {base,titles,sources}=JSON.parse(readFileSync(plan,'utf8'));
  const meta=history(base,Object.keys(titles).length);
  check(meta.length===Object.keys(titles).length && meta.every(m=>typeof titles[m.pr]==='string'),'PR selection mismatch');
  const data=await measure(meta.map(m=>({...m,title:titles[m.pr]})),sources);
  const totals={};
  for(const k of ['traffic','cacheRead','nonRead','childTraffic','requests','duplicateRows','calls','repeats','checkCalls','checkRepeats','polls','agentCalls','agentBytes','results','imageChars','textBytes','resultBytes','repeatBytes','compactions','minutes'])
    totals[k]=data.tasks.reduce((sum,t)=>sum+t[k],0);
  const provider={claude:zero(),codex:zero(),child:zero()};
  for(const name of Object.keys(provider)) for (const a of data.tasks) add(provider[name],a[name]);
  return {version:1,base,provider,totals,overlap:overlap(data.tasks),...data};
}
