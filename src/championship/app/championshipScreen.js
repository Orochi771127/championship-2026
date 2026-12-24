import { createPageMotion } from "./ui/pageMotion.js";
import { withUiIcon } from "../presentation/uiIconArt.js";
// The tournaments board.
//
// The original reaches these the same way: ui/conference_list_item.nxr is a row
// in the battle menu -- a cup, a name and a plate -- and the entry it opens is
// priced the way battle_menu/titlematch_top_sub_scene.nxr prices one, the fee
// laid against what the player holds and marked when it cannot be paid. The
// round board follows training/schedule_item.nxr, which spends its row on a
// number, a name, the prize digits with the bit mark, and the check that says a
// round is already settled.
//
// Rules and numbers come from the run module; this screen only shows them and
// sends the player's intents back.
import { uiText } from "../text/uiText.js";
import { raisingDisplayName } from "../text/zhHant.js";

export const CHAMPIONSHIP_SCREEN_SOURCE_SCENES = Object.freeze([
  "ui/conference_list_item.nxr",
  "battle_menu/titlematch_top_sub_scene.nxr",
  "training/schedule_item.nxr",
  "ui/battle_title_champion_main.nxr"
]);

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** schedule_item spends money_01..money_06 and a bit mark on a prize. */
function prizeRow(prize) {
  const row = element("p", "cm-championship-prize");
  row.append(element("span", "cm-championship-prize__digits", uiText("{n}", { n: prize })));
  row.append(element("span", "cm-championship-prize__bit", uiText("位元幣")));
  return row;
}

// CUP_NAMES_20261224: the tournament has one name on every page: 冠軍賽, and 世界冠軍賽 for the one that comes later.
export function categoryName(id) {
  return id === "WORLD" ? uiText("世界冠軍賽") : uiText("冠軍賽");
}

function lockReason(category) {
  if (category.soon) return uiText("多人連線版準備中");
  if (!category.unlocked) return category.progress ? uiText("再贏 {count} 場頭銜賽開放", { count: category.progress.left }) : uiText("馴獸師階級到達後開放。");
  if (!category.registered) return uiText("先到賽程表登錄");
  return null;
}

/** What still opens the cup: one meter per class of title match, as the schedule page names the classes. */
function unlockMeters(progress) {
  const box = element("span", "cm-cup-meters");
  for (const part of progress.parts) {
    const row = element("span", "cm-cup-meter");
    const bar = element("i", "cm-cup-meter__bar"); bar.style?.setProperty?.("--cup-fill", String(part.have / part.need));
    row.dataset.full = String(part.have >= part.need);
    row.append(element("span", "cm-cup-meter__name", part.rank ? uiText("階級 {rank} 的比賽", { rank: part.rank }) : uiText("不限階級的比賽")),
      bar, element("b", "cm-cup-meter__count", `${part.have}/${part.need}`));
    box.append(row);
  }
  return box;
}

/** A shut cup answers a tap. */
const shake = (node) => node.animate?.([0, -7, 6, -4, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 340, easing: "ease-out" });

/** Coins fly out of the trophy and fall. Transform and opacity only; gone when they have landed. */
function coinBurst(host, count = 14) {
  if (typeof host?.animate !== "function") return;
  for (let index = 0; index < count; index += 1) {
    const coin = element("i", "cm-cup-coin"); coin.setAttribute("aria-hidden", "true"); host.append(coin);
    const angle = (index / count) * Math.PI * 2, reach = 80 + (index % 4) * 26, x = Math.cos(angle) * reach, y = Math.sin(angle) * reach * 0.6 - 50;
    const flight = coin.animate([{ transform: "translate(0, 0) scale(0.3) rotateY(0deg)", opacity: 1 },
      { transform: `translate(${x}px, ${y}px) scale(1) rotateY(360deg)`, opacity: 1, offset: 0.45, easing: "cubic-bezier(0.5, 0, 0.8, 0.4)" },
      { transform: `translate(${x * 1.25}px, ${y + 170}px) scale(0.8) rotateY(900deg)`, opacity: 0 }],
    { duration: 1150 + (index % 5) * 90, delay: index * 18, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" });
    flight.finished.then(() => coin.remove(), () => coin.remove());
  }
}

export function createChampionshipView({ root, source }) {
  if (!root) throw new TypeError("The tournament board requires a root");
  if (!source || typeof source.getCategories !== "function" || typeof source.getRun !== "function") {
    throw new TypeError("The tournament board requires a categories and run source");
  }
  const intents = source.intents ?? {};
  let renderVersion=0,disposed=false;
  root.replaceChildren();
  root.className = "cm-championship-root";
  root.dataset.uiAuthority = "CHAMPIONSHIP_MODERN_UI_SYSTEM_P1R";
  root.dataset.sourceScenes = CHAMPIONSHIP_SCREEN_SOURCE_SCENES.join(" ");

  const shell = element("section", "cm-championship-shell");
  shell.append(element("p", "cm-championship-kicker", uiText("對戰")),
    element("h1", "cm-championship-title", uiText("冠軍賽")));
  const board = element("div", "cm-championship-board");
  const notice = element("p", "cm-championship-notice");
  notice.hidden = true;
  // The board is reached from the battle menu, and leaving returns there.
  const footer = element("footer", "cm-screen-footer cm-championship-footer");
  const back = element("button", "cm-screen-back cm-championship-back", uiText("返回對戰選單"));
  back.type = "button";
  back.addEventListener("click", () => intents.leave?.());
  // CUP_STAGE_20261224: the page's one key sits beside it, so it is on the screen at every size.
  let mainKey = null, prize = null;
  function setMainKey(node) {
    mainKey = node;
    // Beside another key the way back is one short word.
    back.textContent = node ? uiText("返回") : uiText("返回對戰選單");
    back.setAttribute("aria-label", uiText("返回對戰選單"));
    footer.replaceChildren(...[back, node].filter(Boolean));
  }
  footer.append(back);
  shell.append(board, notice, footer);
  root.append(shell);

  function say(message) {
    notice.textContent = message ?? "";
    notice.hidden = !message;
  }

  function renderCategories() {
    for (const category of source.getCategories()) {
      const row = element("button", "cm-championship-entry");
      row.type = "button";
      row.dataset.category = String(category.category);
      row.dataset.unlocked = String(category.unlocked);
      // conference_list_item is a cup, a name and a plate; nothing else. Which
      // sprite the cup is, the scene does not say -- it carries layout only, so
      // this mark is a stand-in. See
      // docs/research/CONFERENCE_LIST_ITEM_CUP_BINDING_2026-09-11.json.
      row.append(withUiIcon(element("span", "cm-championship-cup"), "trophy", document, 56));
      const copy = element("span", "cm-championship-entry__copy");
      copy.append(element("span", "cm-championship-entry__name", categoryName(category.id)));
      // REWARD_LOOPHOLES_20261221: a tournament won before pays nothing again, so its plate says so instead of a prize.
      row.dataset.won = String(category.won === true);
      row.dataset.soon = String(category.soon === true);
      if (!category.soon) copy.append(element("span", "cm-championship-entry__rounds", uiText("{count} 輪", { count: category.rounds })),
        category.won ? element("span", "cm-championship-entry__rounds", uiText("已奪冠・無獎金")) : prizeRow(category.prize));
      row.append(copy);
      const reason = lockReason(category);
      if (reason) copy.append(element("span", "cm-championship-entry__reason", reason));
      if (reason && category.progress) copy.append(unlockMeters(category.progress));
      if (category.soon) { const link = element("span", "cm-cup-link"); link.setAttribute("aria-hidden", "true"); link.append(element("i"), element("i"), element("i")); row.append(link); }
      // A shut cup still answers a tap: it shakes its lock, and one that only waits for its registration opens the calendar.
      const register = Boolean(reason && category.unlocked && !category.registered && intents.schedule);
      row.dataset.shut = String(Boolean(reason));
      if (reason && !register) row.setAttribute("aria-disabled", "true");
      row.addEventListener("click", () => {
        if (register) { intents.schedule(); return; }
        if (reason) { if (!motion.reduced) shake(row.querySelector?.(".cm-championship-entry__reason") ?? row); return; }
        const opened = intents.open?.(category.category);
        say(opened?.ok ? null : uiText("無法開始這場賽事。"));
        render();
      });
      board.append(row);
    }
  }

  /** The way to the trophy: a medal per round, the line between them lit as far as the run has come. */
  function track(run) {
    const marks = element("ol", "cm-championship-rounds");
    marks.style?.setProperty?.("--cup-rounds", String(run.totalRounds));
    for (let index = 0; index < run.totalRounds; index += 1) {
      const flag = run.flags[index];
      const mark = element("li", "cm-championship-round");
      // Only a run still owed a round has one waiting; an ended run has none.
      const waiting = run.continues && index === run.round;
      mark.dataset.state = flag === 1 ? "WON" : flag === 0 ? "LOST" : waiting ? "NOW" : "PENDING";
      mark.append(element("span", "cm-championship-round__medal", String(index + 1)),
        element("span", "cm-championship-round__flag", flag === 1 ? uiText("勝") : flag === 0 ? uiText("敗") : waiting ? uiText("這一戰") : uiText("—")));
      marks.append(mark);
    }
    const goal = element("li", "cm-championship-goal"); goal.dataset.lit = String(run.swept === true || run.payable === true);
    goal.setAttribute("aria-hidden", "true"); goal.append(withUiIcon(element("span", "cm-championship-goal__cup"), "trophy", document, 40));
    marks.append(goal);
    return marks;
  }

  /** The end of a run: the trophy on its light, and what it brings. */
  function podium({ kind, title, line, amount = null, tickets = 0 }) {
    const stage = element("div", "cm-cup-podium"); stage.dataset.kind = kind;
    const art = element("div", "cm-cup-podium__art");
    if (kind !== "LOST") art.append(element("i", "cm-cup-podium__rays"));
    art.append(withUiIcon(element("span", "cm-cup-podium__cup"), "trophy", document, 112));
    const copy = element("div", "cm-cup-podium__copy");
    copy.append(element("h2", "cm-championship-run__title", title));
    if (amount !== null) copy.append(element("p", "cm-cup-podium__amount", uiText("{bits} 位元幣", { bits: amount })));
    if (tickets > 0) copy.append(element("p", "cm-cup-podium__extra", uiText("＋{count} 張轉蛋券", { count: tickets })));
    if (line) copy.append(element("p", "cm-championship-opponent", line));
    stage.append(art, copy);
    return stage;
  }

  function renderRun(run) {
    const panel = element("div", "cm-championship-run");
    panel.dataset.category = String(run.category);
    panel.dataset.phase = run.continues ? "FIGHT" : "END";
    if (run.continues) {
      const head = element("div", "cm-championship-run__head");
      head.append(element("h2", "cm-championship-run__title", uiText("{event} 第 {round} 戰", { event: categoryName(run.id), round: run.round + 1 })),
        run.prizeOwed === false ? element("span", "cm-championship-entry__rounds", uiText("已奪冠・無獎金")) : prizeRow(run.prize));
      panel.append(head);
    }
    panel.append(track(run));

    if (run.continues) {
      // The round is fought as an ordinary battle; the verdict it settles on is
      // what writes the flag, so this board never judges a round itself.
      const fight = element("button", "cm-championship-action cm-championship-action--primary",
        uiText("開始第 {round} 戰", { round: run.round + 1 }));
      fight.type = "button";
      fight.dataset.round = String(run.round);
      let selectedIds=[],busy=false;
      if(source.getPartySelection){
        fight.disabled=true;
        const party=element('div','cm-vs5-party'),head=element('div','cm-cup-party-head');head.append(element('h2','cm-vs5-title',uiText('選擇參賽拍檔')));party.append(head);
        panel.append(party);
        const version=renderVersion;
        Promise.resolve(source.getPartySelection()).then(({candidates,limit})=>{
          if(disposed||version!==renderVersion)return;
          head.append(element('p','cm-championship-opponent',uiText("最多 {limit} 隻", { limit })));
          const controls=[];
          for(const entry of [...candidates].sort((x,y)=>Number(y.admission.ok)-Number(x.admission.ok))){
            // The name as the rest of the game prints it (a starter's native name is never shown raw).
            const button=element('button','cm-vs5-party-row',entry.speciesId||entry.source?raisingDisplayName(entry):uiText(entry.displayName??entry.instanceId));
            button.type='button';button.dataset.instanceId=entry.instanceId;button.setAttribute('aria-pressed','false');
            button.disabled=!entry.admission.ok;
            // The same card as the auto battle's team page (PARTY_CARDS_20261224): the partner itself above its name.
            const portrait=element('span','cm-vs5-member__portrait'),body=entry.speciesId?source.speciesBody?.({species:entry.speciesId,still:true}):null;
            if(body)portrait.append(body);else portrait.dataset.empty='true';
            button.append(portrait);
            if(!entry.admission.ok){button.dataset.refused='true';button.append(element('span','cm-vs5-match__fee',uiText(entry.admission.message)));}
            const card=element('div','cm-vs5-party-card');card.dataset.picked='false';card.append(button);
            button.addEventListener('click',()=>{
              if(busy)return;
              selectedIds=selectedIds.includes(entry.instanceId)?selectedIds.filter(id=>id!==entry.instanceId):[...selectedIds,entry.instanceId];
              for(const [candidate,control,holder]of controls){const picked=selectedIds.includes(candidate.instanceId);
                if(picked&&holder.dataset.picked==='false')motion.hop(holder);holder.dataset.picked=String(picked);holder.dataset.order=picked?String(selectedIds.indexOf(candidate.instanceId)+1):'';
                control.setAttribute('aria-pressed',String(picked));control.disabled=!candidate.admission.ok||(!picked&&selectedIds.length>=limit);}
              fight.disabled=selectedIds.length===0;
            });
            controls.push([entry,button,card]);party.append(card);
          }
          // Thrown in once a round: a refused start paints the same cards again.
          const round=`${run.category}:${run.round}`;if(dealt!==round){dealt=round;motion.deal(controls.map(([,,card])=>card));}
          if(!candidates.some(c=>c.admission.ok))party.append(element('p','cm-championship-notice',uiText('目前沒有可以參賽的拍檔。')));
        }).catch(()=>{if(!disposed&&version===renderVersion)say(uiText('隊伍資料讀取失敗，請返回後再試。'));});
      }
      fight.addEventListener("click", async () => {
        if(busy)return;busy=true;fight.disabled=true;
        try{
          const entered = await intents.enterRound?.([...selectedIds]);
          if (!entered?.ok) { say(uiText(entered?.message??"目前無法開始這一輪。")); render(); }
        }catch{say(uiText("目前無法開始這一輪。"));render();}
        finally{busy=false;}
      });
      setMainKey(fight);
    } else {
      const swept = run.swept === true || run.payable === true;
      panel.append(podium(swept ? { kind: "WON", title: uiText("冠軍！"), amount: run.payable ? run.prize : null, line: run.payable ? null : uiText("已奪冠過，這次沒有獎金。") }
        : { kind: "LOST", title: uiText("停在第 {round} 戰", { round: run.flags.length }), line: uiText("隨時可以再挑戰。") }));
      const settle = element("button", "cm-championship-action cm-championship-action--primary",
        run.payable ? uiText("領取 {bits} 位元幣", { bits: run.prize }) : uiText("結束賽事"));
      settle.type = "button";
      settle.addEventListener("click", () => {
        const settled = intents.settle?.();
        if (!settled?.ok) { say(uiText("無法結算這場賽事。")); render(); return; }
        say(null);
        prize = settled.payable ? settled : null;
        render();
      });
      setMainKey(settle);
    }
    board.append(panel);
  }

  /** The prize has landed (and is saved): coins, the sum counting up, the tickets. */
  function renderPrize(settled) {
    const panel = element("div", "cm-championship-run"); panel.dataset.phase = "PAID";
    const landed = settled.bitsGained ?? settled.prize + (settled.talentBits ?? 0);
    panel.append(podium({ kind: "PAID", title: uiText("獎金入袋！"), amount: landed, tickets: settled.gachaTickets ?? 0,
      line: landed < settled.prize ? uiText("持有金額已達上限") : null }));
    const done = element("button", "cm-championship-action cm-championship-action--primary", uiText("確定"));
    done.type = "button";
    done.addEventListener("click", () => { prize = null; render(); });
    setMainKey(done);
    board.append(panel);
  }

  function render() {
    renderVersion+=1;
    board.replaceChildren();
    setMainKey(null);
    const run = source.getRun();
    if (run) { prize = null; renderRun(run); } else if (prize) renderPrize(prize); else renderCategories();
    moveIn(run);
  }

  // PAGE_MOTION_20261224: the cups are dealt in, a run's round marks follow in order. A repaint of the same board stays still.
  const motion = createPageMotion();
  let seen = null, dealt = null;
  function moveIn(run) {
    const key = run ? `${run.category}:${run.round}:${run.continues}` : prize ? "PAID" : "LIST";
    if (seen === key) return;
    seen = key;
    if (!run) dealt = null; // the same cup again is a new run
    const all = (selector) => [...(board.querySelectorAll?.(selector) ?? [])], one = (selector) => all(selector)[0];
    if (!run && !prize) {
      const rows = all(".cm-championship-entry");
      motion.deal(rows, { delay: 140, step: 90 });
      rows.forEach((row, index) => {
        if (row.dataset.shut !== "true") motion.shine(row, { delay: 900 + index * 500 });
        for (const bar of row.querySelectorAll?.(".cm-cup-meter__bar") ?? []) motion.fill(bar, { delay: 520 });
      });
      return;
    }
    // The medals land one by one; the one just decided lands last and hardest, then the line runs on to it.
    const medals = all(".cm-championship-round"), decided = medals.filter((mark) => ["WON", "LOST"].includes(mark.dataset.state));
    motion.deal(medals.filter((mark) => mark !== decided.at(-1)), { delay: 140, step: 60 });
    if (decided.length) motion.slam(decided.at(-1), { delay: 420 });
    const next = one('.cm-championship-round[data-state="NOW"] .cm-championship-round__medal');
    if (next) { motion.hop(next, { delay: 900, height: 14 }); motion.beacon(next, { delay: 1300 }); }
    const cup = one(".cm-cup-podium__cup");
    if (cup) { motion.slam(cup, { delay: prize ? 60 : 620 }); motion.hop(cup, { delay: prize ? 520 : 1080, height: 22 }); }
    if (prize) {
      const amount = one(".cm-cup-podium__amount"); if (amount) motion.count(amount, { delay: 260, duration: 1200 });
      const tickets = one(".cm-cup-podium__extra"); if (tickets) motion.slam(tickets, { delay: 1250 });
      if (!motion.reduced) coinBurst(one(".cm-cup-podium__art"));
    } else if (run && !run.continues && run.payable) { motion.beacon(mainKey, { delay: 1500 }); motion.shine(mainKey, { delay: 1200 }); }
  }

  motion.sweep(root); motion.title(shell.querySelector?.(".cm-championship-title"));
  render();
  return Object.freeze({
    render,
    getDiagnostics: () => Object.freeze({
      screen: "CHAMPIONSHIP",
      sourceScenes: CHAMPIONSHIP_SCREEN_SOURCE_SCENES,
      running: source.getRun() !== null
    }),
    dispose() { disposed=true;motion.dispose();renderVersion+=1;root.replaceChildren(); }
  });
}
