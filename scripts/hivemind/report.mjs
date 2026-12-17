const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>n==null?'未量測':n.toLocaleString('en-US');
const pct=(v,n)=>n?(100*v/n).toFixed(1)+'%':'—';
const tag=s=>'<span class="tag">'+esc(s)+'</span>';
const mini=(title,n,sub)=>'<section><small>'+esc(title)+'</small><b>'+esc(n)+'</b><small>'+esc(sub)+'</small></section>';
const state={working:'處理中',blocked:'待補驗收',review:'待整合審查',closed:'本機已結案',withdrawn:'已撤回'};
const css='*{box-sizing:border-box}body{background:#f1f4f4;color:#132f37;font:15px/1.6 system-ui,"Microsoft JhengHei",sans-serif;margin:0;font-variant-numeric:tabular-nums}main{max-width:1140px;padding:34px 24px 50px;margin:auto}header,.flex{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:9px}header{background:#112f38;color:white;border-radius:18px;padding:28px}h1,h2,p{margin:0}h1{font-size:29px;letter-spacing:.025em}header small{color:#97e8ce;font: bold 13px monospace;letter-spacing:.13em}h2{font-size:20px;margin:24px 0 10px}.tag{display:inline-block;background:#e3f4ee;color:#14614d;font-weight:650;font-size:13px;padding:3px 9px;border-radius:7px;margin:3px 2px}small,.hint{color:#526b70;font-size:13px}.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:14px 0}section,details,article{background:white;border:1px solid #dbe5e5;border-radius:12px;padding:14px 16px;margin-bottom:7px;overflow-wrap:anywhere}section b{display:block;font-size:clamp(18px,2vw,25px);letter-spacing:-.025em}section{margin:0}strong{color:#075e52}summary{cursor:pointer;list-style:none;min-height:34px}summary::after{content:"＋";text-align:right;font-weight:bold}details[open]>summary::after{content:"－"}summary,.cols{display:grid;grid-template-columns:2.3fr 1.2fr 1fr .85fr .95fr .18fr;align-items:center;gap:12px}summary::-webkit-details-marker{display:none}.cols{padding:6px 17px;color:#526b70;font-size:13px}summary span:not(:first-child),.cols span:not(:first-child){text-align:right}summary strong{margin-right:8px;font: bold 14px monospace}.bar{display:flex;height:6px;border-radius:2px;margin-top:4px;background:#e8eeee;overflow:hidden}.bar i{background:#108272}.bar em{background:#e8a43c}details[open]{border-color:#229f8c}.sub{margin-top:14px;padding-top:10px;border-top:1px solid #e5ebeb;font-size:14px}code{font:13px monospace;overflow-wrap:anywhere}button,select,input{background:white;color:#193c43;padding:8px 11px;font:inherit;border:1px solid #a6bfbe;border-radius:7px;max-width:100%}button{cursor:pointer}button:hover{background:#e5f2ec}.alert{color:#9a3616}li{margin:4px 0}ul{padding-left:22px}.line{display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap;border-bottom:1px solid #e3ebea;padding:7px 0}.line:last-child{border:none}.info{border-left:4px solid #e8a43c}footer{padding:15px 0;color:#526b70}summary:focus-visible{outline:3px solid #108272} @media(max-width:800px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}.cols{display:none}main{padding:12px}header{padding:20px}h1{font-size:23px}section,article,details{padding:12px}summary{grid-template-columns:1fr 1fr;gap:4px}summary span:first-child{grid-column:1/-1;font-weight:bold}summary span:not(:first-child){text-align:left;display:flex;flex-direction:column;font-size:14px}summary span[data-label]::before{content:attr(data-label);font-size:12px;color:#526b70;margin-top:6px}summary::after{grid-column:2}select,input{flex:1;min-width:130px}.flex{margin-bottom:10px}} @media print{header{color:#132f37}button,select,input{display:none}details,article{break-inside:avoid}}';
function cards(data){
  const {tasks,totals:a,overlap:o}=data;
  const largest=Math.max(...tasks.map(t=>t.traffic),1);
  const highest=[...tasks].sort((x,y)=>y.nonRead-x.nonRead).slice(0,2);
  const count=highest.reduce((sum,t)=>sum+t.nonRead,0);
  const bar=t=>'<div class="bar"><i style="width:'+pct(t.cacheRead,largest)+'"></i><em style="width:'+pct(t.nonRead,largest)+'"></em></div>';
  let s='<div class="flex"><h2>成本基準 · 最近 '+tasks.length+' 組已合併工作</h2>'+tag('取樣版本 '+data.base.slice(0,9))+'</div>';
  s+='<div class="grid">'+mini('Token 總流量',fmt(a.traffic),'含重複送入的快取上下文')+
    mini('快取讀取',pct(a.cacheRead,a.traffic),fmt(a.cacheRead)+' Token')+
    mini('扣除快取讀取',fmt(a.nonRead),'一般輸入、寫入與輸出合計')+
    mini('共用原始檔',o.shared.length+' / '+o.files,o.pairs+' 對 PR 改過同一檔案')+'</div>';
  s+='<article class="info"><b>'+highest.map(t=>'#'+t.pr).join('、')+' 占扣除快取讀取後流量的 '+pct(count,a.nonRead)+'</b>。'+
    '子任務占所有流量 '+pct(a.childTraffic,a.traffic)+'，含實作及審查。這些計數不能換算成費用或通訊浪費。<br>'+
    '建議先劃分審查清單，合併共用檔案的寫入責任。回報例外、時間點與證據位置，需複查時再取原始檔。</article>';
  s+='<div class="flex"><p class="hint">點選展開明細 · 綠色為快取讀取，橙色為其餘流量</p><div class="flex"><input aria-label="搜尋 PR 或名稱" placeholder="搜尋 PR 或名稱" id="q"><select aria-label="排序" id="sort"><option value="seq">合併時間</option><option value="traffic">總流量 ↓</option><option value="net">扣除快取讀取 ↓</option><option value="child">子任務 ↓</option></select></div></div>';
  s+='<div class="cols"><span>任務</span><span>Token 總流量</span><span>扣除快取讀取</span><span>子任務占比</span><span>工具呼叫</span></div><div id="samples">';
  for(const [i,t] of tasks.entries()){
    const shared=o.shared.filter(x=>x.prs.includes(t.pr));
    s+='<details data-seq="'+(tasks.length-i)+'" data-traffic="'+t.traffic+'" data-net="'+t.nonRead+'" data-child="'+t.childTraffic+'">'+
      '<summary><span><strong>#'+t.pr+'</strong>'+esc(t.title)+'</span><span data-label="總流量">'+fmt(t.traffic)+bar(t)+'</span><span data-label="扣除快取讀取">'+fmt(t.nonRead)+'</span><span data-label="子任務占比">'+pct(t.childTraffic,t.traffic)+'</span><span data-label="工具呼叫">'+fmt(t.calls)+'</span></summary>'+
      '<div class="sub">'+tag(t.commit.slice(0,9))+tag(t.merged.slice(5,16).replace('T',' '))+tag('估計活動 '+t.minutes+' 分')+tag(shared.length+' 個共享原始檔')+
      '<p>一般輸入 '+fmt(t.claude.fresh+t.codex.fresh)+'　快取寫入 '+fmt(t.claude.write+t.codex.write)+'　快取讀取 '+fmt(t.cacheRead)+'　輸出 '+fmt(t.claude.out+t.codex.out)+'</p>'+
      '<p>子任務紀錄 '+t.sublogs+' 份，流量 '+fmt(t.childTraffic)+'。相同工具參數重現 '+t.repeats+' 次，PR / CI 查詢 '+t.polls+' 次，壓縮標記 '+t.compactions+' 次。</p>'+
      '<p>工具結果 '+fmt(t.resultBytes)+' B，當中圖片編碼 '+fmt(t.imageChars)+' 字元。辨識到檢查或建置 '+t.checkCalls+' 次。</p>'+
      '<p class="hint">重疊較多的檔案　'+(shared.slice(0,4).map(f=>esc(f.file.split('/').pop())).join(' · ')||'無')+'</p></div></details>';
  }
  s+='</div><p id="empty" hidden>找不到相符的任務。</p><h2>共用檔案 · 先確認整合者</h2><article>';
  for(const f of o.shared.slice(0,8)) s+='<div class="line"><code>'+esc(f.file)+'</code><span>'+f.prs.map(p=>tag('#'+p)).join(' ')+'</span></div>';
  s+='</article><h2>量測範圍及限制</h2><article><p>Claude 共 '+fmt(a.requests)+' 個請求，依請求與訊息識別碼排除 '+fmt(a.duplicateRows)+' 筆重複區塊。Codex 取每份指定紀錄最後一次累積用量。樣本共 '+data.fingerprints.length+' 份本機紀錄，包含子任務。</p>'+
    '<p>依主線合併先後選樣。長對話按工作切換分段，跨任務共用的審查與等待歸在當時處理的工作。分鐘數僅加總同組相鄰計量點間隔不超過 5 分鐘的區段。工具資料量採 UTF-8 計，圖片保留編碼大小。'+
    '這些指標無法證明重工或可節省金額。合併不代表實機驗收或正式發布。</p></article>';
  return s;
}

function campaignCard(c){
  const label=c.complete?'已完成':c.observed>c.measured?'有缺漏，等候補登':'收集中';
  let s='<div class="flex"><h2>導入後 · 第 '+fmt(c.observed)+' / 10 組</h2>'+tag(label)+'</div>';
  s+='<article><p>自整合版本 <code>'+esc(c.anchor.slice(0,9))+'</code> 之後，已量測 '+fmt(c.measured)+' 組，其中 '+fmt(c.inferred)+' 組按分支推定。缺資料保留空缺，不以零代替。</p>';
  if(!c.complete)s+='<p class="hint">固定使用最先合併的十組，收齊用量且最後一組合併滿十分鐘才顯示增減。合併不代表品質驗收。</p>';
  for(const task of c.tasks){
    const how={linked:'對話連結',inferred:'分支推定',missing:'未找到紀錄',invalid:'計量待核對'}[task.state];
    s+='<div class="line"><b>#'+fmt(task.pr)+'　'+esc(task.branch)+'</b><span>'+tag(how)+' 扣除快取讀取 '+fmt(task.nonRead)+'</span></div>';
  }
  for(const [k,title] of Object.entries({nonRead:'扣除快取讀取',traffic:'總流量',childTraffic:'子任務流量',calls:'工具呼叫',minutes:'估計活動分鐘'})){
    const m=c.metrics[k], change=m.percent===null?'待齊':(m.percent>0?'+':'')+m.percent+'%';
    s+='<div class="line"><strong>'+title+'</strong><span>基準 '+fmt(m.before)+'　已量測 '+fmt(m.current)+'　'+tag(esc(change))+'</span></div>';
  }
  return s+'<small>最後核對 '+esc(c.updated)+' · 任務難度與驗收範圍可能不同，不能直接推算金額。</small></article>';
}

export function report(ctx,board,data,when=new Date(),campaign=null){
  const time=when.toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false});
  const page=['<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">',
    '<title>HIVEMIND · 網線拍檔開發看板</title><style>',css,'</style><main><header><div><small>CHAMPIONSHIP 2026　/　HIVEMIND</small><h1>開發任務與成本健檢</h1></div><div>本機快照　',esc(time),'<br>origin/main　<code>',esc(ctx.base.slice(0,9)),'</code></div></header>'];
  const tasks=board.tasks.filter(t=>!['closed','withdrawn'].includes(t.state));
  page.push('<div class="flex"><h2>本機任務 · ',tasks.length,' 件進行中</h2>',tag('僅協調，不授權發布'),'</div>');
  if(!board.tasks.length) page.push('<article>目前沒有已登記的任務。其他對話或未登記的工作不會出現在這裡。</article>');
  for(const t of [...board.tasks].reverse()){
    page.push('<article><div class="flex"><b>',esc(t.title),'</b>',tag(state[t.state]),'</div><p>',esc(t.id),' · ',esc(t.owner),' · ',esc(t.branch),' · ',esc(t.base.slice(0,9)),'</p>');
    if(t.alert) page.push('<p class="alert">需要複核　',esc(t.alert),'</p>');
    if(t.receipt){
      page.push('<p>',esc(t.receipt.summary),'</p><div>',...Object.entries(t.receipt.evidence).map(([k,v])=>tag(k+' · '+v.status)),'</div>');
      if(t.receipt.exceptions.length) page.push('<p class="alert">例外　',esc(t.receipt.exceptions.join('、')),'</p>');
      if(!['closed','withdrawn'].includes(t.state)) page.push('<p>下一步　',esc(t.receipt.next),'</p>');
      page.push('<small>扣除快取讀取　',fmt(t.receipt.cost.nonRead),'　工具結果　',fmt(t.receipt.cost.toolBytes),'</small>');
    }
    if(t.reason)page.push('<p>',esc(t.reason),'</p>');
    page.push('</article>');
  }
  if(campaign) page.push(campaignCard(campaign));
  if(data) page.push(cards(data));
  page.push('<footer>本機離線報告 · 刷新資料請重跑 render · 不包含原始對話</footer></main>',
    '<script>const box=document.querySelector("#samples");if(box){const q=document.querySelector("#q"),sort=document.querySelector("#sort"),list=[...box.children];function update(){let n=0;for(const row of [...list].sort((a,b)=>Number(b.dataset[sort.value])-Number(a.dataset[sort.value]))){row.hidden=!row.querySelector("summary span").textContent.toLowerCase().includes(q.value.trim().toLowerCase());if(!row.hidden)n++;box.append(row)}document.querySelector("#empty").hidden=n!==0}q.oninput=update;sort.onchange=update}</script></html>');
  return page.join('');
}
