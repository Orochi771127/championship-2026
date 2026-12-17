// Scheduled as the current user from a reviewed local copy. No Git writes or model calls.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join,resolve,dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { atomic, baselineFor, candidates, collect, compare, links } from './capture.mjs';
import { json, loadBoard } from './ledger.mjs';
import { report } from './report.mjs';

const repo='Orochi771127/championship-2026';
const sha=value=>{if(!/^[a-f0-9]{40}$/.test(value))throw Error('invalid-revision');return value;};
const call=(exe,args)=>execFileSync(exe,args,{encoding:'utf8',timeout:30000,windowsHide:true,
  stdio:['ignore','pipe','pipe'],env:{...process.env,GH_PROMPT_DISABLED:'1',GH_NO_UPDATE_NOTIFIER:'1'}}).trim();
export function github(exe){
  function get(path){return JSON.parse(call(exe,['api','--hostname','github.com','--method','GET','repos/'+repo+'/git/'+path]));}
  return {
    head:()=>sha(get('ref/heads/main').object.sha),
    branch:pr=>JSON.parse(call(exe,['api','--hostname','github.com','--method','GET','repos/'+repo+'/pulls/'+Number(pr)])).head.ref,
    commit:id=>{
      const c=get('commits/'+sha(id));
      if(c.sha!==id)throw Error('github-revision');
      return {commit:id,parent:sha(c.parents[0].sha),merged:c.committer.date,subject:c.message.split('\n')[0]};
    }
  };
}
export function nextMerges(history,anchor,head){
  const result=[];
  let cursor=sha(head);
  while(cursor!==anchor){
    if(result.length>=200)throw Error('history-too-deep');
    const c=history.commit(cursor);
    if(c.commit!==cursor)throw Error('wrong-parent');
    result.push(c);
    cursor=sha(c.parent);
  }
  const prs=[];
  for(const item of result.reverse()){
    const m=/^Merge pull request #(\d+) from [^/]+\/(.+)$/.exec(item.subject);
    const squash=/\(#(\d+)\)$/.exec(item.subject);
    if(!m&&!squash)continue;
    const pr=Number((m||squash)[1]);
    if(prs.some(p=>p.pr===pr))continue;
    prs.push({pr,branch:m?.[2]??history.branch?.(pr)??null,commit:item.commit,merged:item.merged});
    if(prs.length===10)break;
  }
  return prs;
}
export function arm(ctx,anchor,gh,git,expectedBaseline){
  const base=join(ctx.home,'baseline.json');
  const actual=createHash('sha256').update(readFileSync(base)).digest('hex');
  if(actual!==expectedBaseline)throw Error('baseline-mismatch');
  const history=github(gh), merged=history.commit(sha(anchor));
  if(!/^Merge pull request #\d+ from [^/]+\/feat\/hivemind-1217$/.test(merged.subject))throw Error('wrong-integration');
  const common=call(git,['-C',ctx.root,'rev-parse','--path-format=absolute','--git-common-dir']);
  const config={version:1,repo:ctx.repo,common,gh,git,baseline:json(base).base,baselineSha256:actual,anchor,after:merged.merged};
  baselineFor(ctx,config);
  writeFileSync(join(ctx.home,'campaign.json'),JSON.stringify(config,null,2)+'\n',{flag:'wx',mode:0o600});
}
function projectRoots(c,markers){
  const primary=dirname(c.common);
  const trees=call(c.git,['--no-optional-locks','--git-dir='+c.common,'worktree','list','--porcelain','-z'])
    .split('\0').filter(s=>s.startsWith('worktree ')).map(s=>s.slice(9));
  return [...new Set([dirname(primary),primary,...trees,...markers.map(m=>m.root)])];
}

export function tickBoard(ctx,config,baseline,data){
  const board=loadBoard(ctx);
  atomic(join(ctx.home,'board.html'),report(ctx,board,baseline,new Date(),data));
  atomic(join(ctx.home,'comparison.json'),data);
}
export async function tick(home){
  const config=json(join(home,'campaign.json'));
  const ctx={home,repo:config.repo,base:config.anchor};
  const prevPath=join(home,'comparison.json');
  const prev=existsSync(prevPath)?json(prevPath):null;
  if(prev && prev.anchor!==config.anchor)throw Error('wrong-campaign');
  if(prev?.complete)return prev;
  const baseline=baselineFor(ctx,config);
  const history=github(config.gh);
  ctx.base=history.head();
  const prs=ctx.base===prev?.head ? prev.tasks.map(({pr,commit,merged,branch})=>({pr,commit,merged,branch}))
    : nextMerges(history,config.anchor,ctx.base);
  const markers=links(home,config.anchor);
  // Once a PR has settled do not continually reread its logs while waiting for the next merge.
  const refresh=prs.length && (prev?.observed!==prs.length || prev.head!==ctx.base ||
    prev.measured!==prs.length || Date.parse(prev.updated)<Date.parse(prs.at(-1).merged)+600000);
  let tasks=prev?.tasks??[];
  if(refresh){
    const files=candidates(projectRoots(config,markers),Date.parse(config.after));
    tasks=await collect(files,config,markers,prs);
    // Keep measured records when old sessions are archived before subsequent PRs.
    tasks=tasks.map(t=>{
      const prior=prev?.tasks.find(p=>p.commit===t.commit);
      return prior?.traffic && (!t.traffic || prior.traffic>t.traffic) ? prior : t;
    });
  }
  const data={...compare(baseline,tasks,config.anchor),head:ctx.base};
  tickBoard(ctx,config,baseline,data);
  return data;
}
if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const home=resolve(process.argv[2]);
  const path=join(home,'heartbeat.json');
  try{
    const data=await tick(home);
    const pulse={ok:true,at:new Date().toISOString(),observed:data.observed,measured:data.measured,complete:data.complete};
    atomic(path,pulse);
    console.log(JSON.stringify(pulse));
  }catch(e){
    const pulse={ok:false,at:new Date().toISOString(),error:e.code??'check-source-or-history'};
    atomic(path,pulse);console.error(JSON.stringify(pulse));process.exitCode=1;
  }
}
