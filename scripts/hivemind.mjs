#!/usr/bin/env node
import { join } from 'node:path';
import { existsSync, mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { audit, history, overlap, meter, eyes } from './hivemind/audit.mjs';
import { context, json, loadBoard, plan, status, brief, put, change, changes } from './hivemind/ledger.mjs';
import { begin, progress } from './hivemind/capture.mjs';
import { report } from './hivemind/report.mjs';

const help = [
  'HIVEMIND · Node 22+ · 從目標 worktree 執行，預設輸出 JSON',
  '  start                       新對話先檢查進行中任務及十組進度（唯讀）',
  '  begin                       連結額外的審查工作階段或新 PR',
  '  compare                     查看十組樣本、缺口與各項差異',
  '  doctor                      版本、分支、本機基準與任務簿',
  '  history [1..100]             列出最近 PR 和共用原始檔',
  '  audit WINDOWS.json           只讀取明列範圍，輸出統計，不寫檔',
  '  meter WINDOWS.json           單次工作成本及本機基準 P75 提醒',
  '  board                        查看登記任務及過期證據',
  '  brief ID                     交接摘要、例外、限制與證據位置',
  '  plan TASK.json               預檢工作範圍與依賴，不登記',
  '  claim TASK.json              登記本機工作範圍',
  '  handoff ID REV RESULT.json   記錄檢查及證據，保留範圍',
  '  close ID REV                 重核現有證據，結束本機工作',
  '  withdraw ID REV REASON       撤回登記並保留原因，不改工作內容',
  '  render                       產生或更新本機 board.html 快照',
  '  --dry-run                    預覽寫入命令，不寫檔',
  '所有動作均不執行提交、推送、發布或呼叫模型。使用本機 origin/main。'
].join('\n');
const args=process.argv.slice(2), dry=args.includes('--dry-run');
const [cmd,...params]=args.filter(a=>!['--dry-run','--json'].includes(a));
function requireArg(condition,message){if(!condition) throw Error(message);}
async function run(){
  if(!cmd || cmd==='--help' || cmd==='help') return {help};
  const arity=new Map(Object.entries({start:0,begin:0,compare:0,doctor:0,meter:1,audit:1,board:0,brief:1,plan:1,claim:1,handoff:3,close:2,withdraw:3,render:0}));
  requireArg(cmd==='history'?params.length<=1:arity.get(cmd)===params.length,'命令或參數不符，請查 --help');
  const [first,rev,source]=params;
  const ctx=context();
  if(cmd==='audit')return audit(first);
  if(cmd==='history'){
    const tasks=history(ctx.base,Number(first??10));
    return {base:ctx.base,tasks,overlap:overlap(tasks)};
  }
  if(cmd==='begin')return begin(ctx,dry);
  if(cmd==='compare')return progress(ctx)??{active:false};
  const board=loadBoard(ctx);
  if(cmd==='start'){
    const c=progress(ctx),pulse=join(ctx.home,'heartbeat.json');
    return {branch:ctx.branch,head:ctx.head,base:ctx.base,
      active:board.tasks.filter(t=>!['closed','withdrawn'].includes(t.state)).map(t=>({
        id:t.id,owner:t.owner,state:t.state,branch:t.branch,revision:t.revision,needsCheck:t.base!==ctx.base,
        writes:t.writes.slice(0,5),more:t.writes.length>5})),
      cohort:c?{after:c.anchor,observed:c.observed,measured:c.measured,target:10,complete:c.complete}:null,
      monitor:existsSync(pulse)?json(pulse):null};
  }
  const file=join(ctx.home,'baseline.json');
  if(cmd==='doctor')return {...ctx,node:process.version,baseline:existsSync(file),revision:board.revision,
    aligned:ctx.base===ctx.head,changedPaths:changes(ctx.root,ctx.head).length,remoteChecked:false};
  const baseline=existsSync(file)?json(file):null;
  if(cmd==='meter')return meter(first,baseline);
  if(cmd==='brief'){
    const item=board.tasks.find(t=>t.id===first);
    requireArg(item,'找不到任務');
    return {...brief(status(item,ctx)),advice:eyes(item.receipt?.cost,baseline)};
  }
  if(['board','render','plan','claim'].includes(cmd)){
    const current={revision:board.revision,tasks:board.tasks.map(t=>status(t,ctx))};
    if(cmd==='board')return {...current,base:ctx.base,tasks:current.tasks.map(brief)};
    if(cmd==='render'){
      const path=join(ctx.home,'board.html'), html=report(ctx,current,baseline,new Date(),progress(ctx));
      if(!dry){
        mkdirSync(ctx.home,{recursive:true});
        const tmp=join(ctx.home,randomUUID()+'.tmp');
        writeFileSync(tmp,html,{flag:'wx',mode:0o600});
        renameSync(tmp,path);
      }
      return {path,dry,revision:board.revision,bytes:Buffer.byteLength(html)};
    }
    const task=plan(json(first),ctx,current.tasks,baseline);
    const outside=changes(ctx.root,ctx.head).filter(p=>!task.writes.includes(p));
    if(outside.length)task.blocks.push('另有未登記的工作 '+outside.slice(0,5).join(', '));
    if(cmd==='plan')return {...task,canClaim:!task.blocks.length};
    requireArg(!task.blocks.length,task.blocks.join(' / '));
    if(dry)return {dry,task};
    // Emit the marker to stdout so Claude and Codex can associate this exact turn.
    const recording=begin(ctx);
    return {...put(ctx,board,task),recording};
  }
  const input=cmd==='handoff'?json(source):source;
  const next=change(ctx,board,cmd,first,Number(rev),input);
  return dry?{dry,task:next}:put(ctx,board,next);
}
try {
  const output=await run();
  console.log(output.help&&!args.includes('--json')?output.help:JSON.stringify(output,null,2));
}catch(e){
  const message=e instanceof SyntaxError?'JSON 內容不正確':e.code?'讀取或寫入失敗 '+e.code:e.message;
  console.error(JSON.stringify({error:message}));
  process.exitCode=1;
}
