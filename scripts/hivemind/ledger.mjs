import { createHash, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, mkdirSync, writeFileSync, linkSync, unlinkSync, realpathSync, statSync } from 'node:fs';
import { resolve, join, dirname, relative, isAbsolute, basename } from 'node:path';
import { homedir } from 'node:os';

const ok=(v,msg)=>{if(!v) throw Error(msg);};
const digest=v=>createHash('sha256').update(v).digest('hex');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const text=(s,max=220)=>typeof s==='string' && s.trim() && s.length<=max && !/[\x00-\x1f]/.test(s);
const key=s=>s.normalize('NFC').toLowerCase();
const idOk=s=>typeof s==='string' && /^[a-z0-9][a-z0-9-]{1,47}$/.test(s);
const git=(cwd,...args)=>execFileSync('git',['-C',cwd,'--no-optional-locks',...args],{
  encoding:'utf8',maxBuffer:32e6,stdio:['ignore','pipe','pipe']
}).trimEnd();
const unique=a=>new Set(a).size===a.length;
const sha=s=>typeof s==='string' && /^[0-9a-f]{40}$/.test(s);
export const json=p=>JSON.parse(readFileSync(p,'utf8').replace(/^\uFEFF/,''));
export function context(cwd=process.cwd()){
  const root=realpathSync(git(cwd,'rev-parse','--show-toplevel'));
  const common=realpathSync(resolve(root,git(root,'rev-parse','--git-common-dir')));
  const primary=dirname(common);
  const defaultHome=basename(primary)==='championship-2026' && basename(dirname(primary))==='Championship2026'
    ? join(dirname(primary),'HIVEMIND-local') : join(homedir(),'.championship-hivemind',digest(common).slice(0,12));
  const home=resolve(process.env.HIVEMIND_HOME || defaultHome);
  for (const tree of [root,primary]) {
    const rel=relative(tree,home);
    ok(isAbsolute(rel)||rel==='..'||/^\.\.[\\/]/.test(rel),'看板必須在遊戲 checkout 之外');
  }
  return {root,home,repo:digest(common),branch:git(root,'branch','--show-current'),
    head:git(root,'rev-parse','HEAD'),base:git(root,'rev-parse','refs/remotes/origin/main'),primary:root===primary};
}
export function changes(root,base){
  ok(sha(base),'需要完整 base SHA');
  const paths=(...args)=>git(root,...args).split('\0').filter(Boolean);
  return [...new Set([...paths('diff','--no-renames','--name-only','-z',base,'--'),
    ...paths('ls-files','--others','--exclude-standard','-z','--')])].sort();
}
function fingerprint(path) {
  ok(statSync(path).isFile(),'驗收證據必須是檔案');
  return digest(readFileSync(path));
}
function snapshot(task){
  const {root,base,writes}=task;
  const ctx=context(root);
  ok(ctx.repo===task.repo && ctx.branch===task.branch,'工作目錄已切換或倉庫不符');
  ok(ctx.base===base && git(root,'merge-base',ctx.head,base)===base,'基準已變動，請重新比對與驗收');
  const files=changes(root,base);
  const outside=files.filter(p=>!writes.includes(p));
  ok(!outside.length,'超出申報範圍 '+outside.slice(0,6).join(', '));
  return {head:ctx.head,files:files.map(path=>{
    const f=resolve(root,path);
    return {path,sha256:existsSync(f)?fingerprint(f):null};
  })};
}
const safePath=p=>text(p,300) && !/[\\:*?"<>\[\]|]/.test(p) &&
  p.split('/').every(s=>s && !/[. ]$/.test(s) && key(s)!=='.git');
const sensitive=p=>/^src\/championship\/(online\/|app\/(arenaRecordPort|ChampionshipPersistentSavePort)|kernel\/ChampionshipSave)|^(supabase|server)\//i.test(p);
const hints=[
  [/^src\/championship\/text\//i,'六語文字與插值、簡中衍生、畫面溢位'],
  [/dataArena|battleFx|presentation\//i,'375×812 實際流程、ticker 與卸載、影音例外'],
  [/^(?:assets\/|src\/data\/)/i,'來源、SHA、允許用途、實際載入'],
  [null,'帳號切換、舊存檔、離線重連、雙端一致性']
];
export function plan(spec,ctx,tasks,baseline){
  const {id,title,owner,writes,checks,rules,depends=[]}=spec;
  ok(idOk(id)&&text(title,120)&&text(owner,60),'需要小寫 id、title、owner');
  ok(Array.isArray(writes)&&writes.every(safePath)&&unique(writes.map(key)),'writes 必須是相異的 repo 相對檔名，使用 /，不要萬用字元');
  ok(Array.isArray(checks)&&checks.length&&checks.every(idOk)&&unique(checks),'checks 需要相異的檢查 ID');
  ok(Array.isArray(rules)&&rules.length&&rules.every(r=>text(r,800)),'rules 必須保留本批限制');
  ok(Array.isArray(depends)&&depends.every(idOk)&&unique(depends),'depends 格式不符');
  const risks=[], blocks=[];
  if(spec.base!==ctx.base || ctx.head!==ctx.base) blocks.push('起點不等於目前 origin/main');
  if(ctx.primary||!ctx.branch) blocks.push('請使用獨立分支 worktree');
  if(tasks.some(t=>t.id===id)) blocks.push('任務 ID 已使用');
  for(const dep of depends){
    const prev=tasks.find(t=>t.id===dep);
    if(!prev || prev.state!=='closed' || prev.base!==ctx.base || prev.alert) blocks.push('依賴尚未在本版確認 '+dep);
  }
  for(const t of tasks.filter(t=>['working','review','blocked'].includes(t.state))){
    const common=writes.filter(p=>t.writes.some(q=>key(p)===key(q)));
    if(common.length) blocks.push(t.id+' 共用 '+common.join(', '));
    if(writes.length && t.writes.length && ctx.root===t.root) blocks.push(t.id+' 已使用此工作目錄');
    if(writes.some(sensitive) && t.writes.some(sensitive)) blocks.push(t.id+' 正在整合帳號或連線契約');
  }
  for(const {file,prs} of baseline?.overlap?.shared??[])
    if(writes.some(p=>key(p)===key(file))) risks.push(file+' 在樣本中出現 '+prs.length+' 次');
  const strategy=!writes.length?'唯讀檢查，按項目分工':writes.some(sensitive)?'單一整合者，平行檢查存檔及連線流程':
    risks.length?'先指定共用檔整合者，其餘按清單分組':'預設單人完成，需要時獨立複核';
  const review=hints.filter(([pattern])=>writes.some(p=>pattern?pattern.test(p):sensitive(p))).map(([,s])=>s);
  return {id,title,owner,rules,writes,checks,depends,base:ctx.base,root:ctx.root,branch:ctx.branch,repo:ctx.repo,
    state:'working',access:'LOCAL_ONLY',strategy,review,risks,blocks};
}
export function handoff(task,receipt,inspect=snapshot) {
  const {summary,exceptions,results,next,metrics={}}=receipt;
  ok(text(summary,900)&&text(next,400)&&Array.isArray(exceptions)&&exceptions.every(v=>text(v,500)),'缺少摘要、例外或下一步');
  ok(results && same(Object.keys(results).sort(),[...task.checks].sort()),'必須逐項填報檢查，未驗填 unknown');
  const evidence={};
  for(const check of task.checks){
    const {status,file}=results[check]??{};
    ok(['pass','fail','unknown'].includes(status),'檢查狀態無效');
    ok(status!=='pass'||file,'通過項目需要本機證據');
    ok(!file || (text(file,1024)&&isAbsolute(file)&&!/^[/\\]{2}/.test(file)), '證據必須是本機絕對路徑');
    evidence[check]={status,...(file?{file,sha256:fingerprint(file)}:{})};
  }
  const cost={};
  for(const k of ['nonRead','cacheRead','minutes','childLogs','toolBytes']){
    const v=metrics[k]??null;
    ok(v===null||(Number.isSafeInteger(v)&&v>=0),'無效的成本計數');
    cost[k]=v;
  }
  const taken=inspect(task);
  ok(!task.writes.length || taken.files.length,'寫入任務沒有工作差異');
  const passed=Object.values(evidence).every(r=>r.status==='pass');
  return {...task,state:passed?'review':'blocked',receipt:{summary,exceptions,next,evidence,cost,taken}};
}
export function recheck(t,inspect=snapshot){
  if(!t.receipt) return;
  ok(same(inspect(t),t.receipt.taken),'驗收後版本或內容已變');
  for(const e of Object.values(t.receipt.evidence)) if(e.file) ok(fingerprint(e.file)===e.sha256,'驗收證據已改變');
}

function records(ctx) {return join(ctx.home,'events',ctx.repo.slice(0,16));}
export function loadBoard(ctx) {
  const dir=records(ctx);
  const files=existsSync(dir)?readdirSync(dir).filter(f=>/^\d{8}\.json$/.test(f)).sort():[];
  const map=new Map();
  let revision=0;
  for(const file of files){
    const row=json(join(dir,file));
    ok(row.revision===++revision && row.repo===ctx.repo && file===String(revision).padStart(8,'0')+'.json','事件序號或來源異常');
    map.set(row.id,row);
  }
  return {revision,tasks:[...map.values()]};
}
// An exclusive link publishes a complete event. Competing writers cannot reuse its revision.
export function put(ctx,board,task) {
  const revision=board.revision+1, dir=records(ctx);
  const row={...task,revision,at:new Date().toISOString()};
  mkdirSync(dir,{recursive:true});
  const tmp=join(dir,randomUUID()+'.tmp');
  writeFileSync(tmp,JSON.stringify(row,null,2)+'\n',{flag:'wx',mode:0o600});
  try {linkSync(tmp,join(dir,String(revision).padStart(8,'0')+'.json'));}
  catch(e){if(e.code==='EEXIST') throw Error('看板已更新，請重讀後重試'); throw e;}
  finally{unlinkSync(tmp);}
  return row;
}
export function status(row,ctx) {
  if(row.state==='withdrawn') return row;
  try{
    ok(row.base===ctx.base,'基準已變動');
    if(row.receipt) recheck(row); else snapshot(row);
    return row;
  }catch(e){return {...row,alert:e.code?'工作目錄或證據無法讀取':e.message};}
}
export function change(ctx,board,verb,id,revision,input){
  const row=board.tasks.find(t=>t.id===id);
  ok(row && row.revision===revision,'找不到任務或 revision 已變動');
  ok(['working','review','blocked'].includes(row.state),'此任務已結束');
  if(verb==='withdraw'){
    ok(text(input,400),'需要撤回原因');
    return {...row,state:'withdrawn',reason:input};
  }
  ok(row.root===ctx.root,'請在任務原 worktree 操作');
  if(verb==='handoff') return handoff(row,input);
  ok(verb==='close'&&row.state==='review','需全部檢查附證據後才可結束');
  recheck(row);
  return {...row,state:'closed'};
}
export function brief(t){
  const r=t.receipt;
  return {id:t.id,revision:t.revision,state:t.state,alert:t.alert,title:t.title,owner:t.owner,
    access:t.access,base:t.base,head:r?.taken.head,branch:t.branch,root:t.root,
    rules:t.rules,strategy:t.strategy,writes:t.writes,depends:t.depends,review:t.review,risks:t.risks,checks:r?.evidence??t.checks,
    summary:r?.summary,exceptions:r?.exceptions,next:r?.next,metrics:r?.cost,
    acceptance:'UNVERIFIED',publication:'NOT_AUTHORIZED'};
}
