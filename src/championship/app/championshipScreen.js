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

/**
 * ui/battle_title_champion_main.nxr banners a round as
 * "チャンピオンシップ予選第3戦" -- the tournament, then the qualifying round
 * number. The wording here is that, not a round counter of our own.
 */
function roundName(run) {
  return uiText("{event} 預賽第 {round} 戰 / 共 {total} 戰", { event: categoryName(run.id), round: run.round + 1, total: run.totalRounds });
}

function categoryName(id) {
  return id === "WORLD" ? uiText("世界大會") : uiText("冠軍大會");
}

function lockReason(category) {
  if (!category.unlocked) {
    return category.id === "WORLD"
      ? uiText("贏得冠軍大會後開放。")
      : uiText("馴獸師階級到達後開放。");
  }
  if (!category.registered) return uiText("尚未報名。請在賽程登記後再來。");
  return null;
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
    element("h1", "cm-championship-title", uiText("多輪賽事")));
  const board = element("div", "cm-championship-board");
  const notice = element("p", "cm-championship-notice");
  notice.hidden = true;
  // The board is reached from the battle menu, and leaving returns there.
  const footer = element("footer", "cm-screen-footer cm-championship-footer");
  const back = element("button", "cm-screen-back cm-championship-back", uiText("返回對戰選單"));
  back.type = "button";
  back.addEventListener("click", () => intents.leave?.());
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
      copy.append(element("span", "cm-championship-entry__rounds",
        uiText("{count} 輪", { count: category.rounds })));
      // REWARD_LOOPHOLES_20261221: a tournament won before pays nothing again, so its plate says so instead of a prize.
      row.dataset.won = String(category.won === true);
      copy.append(category.won ? element("span", "cm-championship-entry__rounds", uiText("已奪冠・無獎金")) : prizeRow(category.prize));
      row.append(copy);
      const reason = lockReason(category);
      if (reason) {
        row.disabled = true;
        copy.append(element("span", "cm-championship-entry__reason", reason));
      }
      row.addEventListener("click", () => {
        const opened = intents.open?.(category.category);
        say(opened?.ok ? null : uiText("無法開始這場賽事。"));
        render();
      });
      board.append(row);
    }
  }

  function renderRun(run) {
    const panel = element("div", "cm-championship-run");
    panel.dataset.category = String(run.category);
    panel.append(element("span", "cm-championship-kicker", categoryName(run.id)));
    panel.append(element("h2", "cm-championship-run__title",
      run.continues ? roundName(run) : uiText("賽事結束")));
    if (run.prizeOwed === false) panel.append(element("p", "cm-championship-opponent", uiText("已奪冠・無獎金")));

    // One mark per round, as schedule_item spends one check per fixture.
    const marks = element("ol", "cm-championship-rounds");
    for (let index = 0; index < run.totalRounds; index += 1) {
      const flag = run.flags[index];
      const mark = element("li", "cm-championship-round",
        flag === 1 ? uiText("勝") : flag === 0 ? uiText("敗") : uiText("—"));
      // Only a run still owed a round has one waiting; an ended run has none.
      const waiting = run.continues && index === run.round;
      mark.dataset.state = flag === 1 ? "WON" : flag === 0 ? "LOST" : waiting ? "NOW" : "PENDING";
      marks.append(mark);
    }
    panel.append(marks);

    if (run.continues) {
      panel.append(element("p", "cm-championship-opponent",uiText("選擇本輪參賽拍檔；確認後抽出對手。")));
      // The round is fought as an ordinary battle; the verdict it settles on is
      // what writes the flag, so this board never judges a round itself.
      const actions = element("div", "cm-championship-actions");
      const fight = element("button", "cm-championship-action cm-championship-action--primary",
        uiText("開始第 {round} 戰", { round: run.round + 1 }));
      fight.type = "button";
      fight.dataset.round = String(run.round);
      let selectedIds=[],busy=false;
      if(source.getPartySelection){
        fight.disabled=true;
        const party=element('div','cm-vs5-party');party.append(element('h2','cm-vs5-title',uiText('選擇參賽拍檔')));
        panel.append(party);
        const version=renderVersion;
        Promise.resolve(source.getPartySelection()).then(({candidates,limit})=>{
          if(disposed||version!==renderVersion)return;
          party.append(element('p','cm-championship-opponent',uiText("最多 {limit} 隻", { limit })));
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
      actions.append(fight);
      panel.append(actions);
    } else {
      const settle = element("button", "cm-championship-action cm-championship-action--primary",
        run.payable ? uiText("領取 {bits} 位元幣", { bits: run.prize }) : uiText("結束賽事"));
      settle.type = "button";
      settle.addEventListener("click", () => {
        const settled = intents.settle?.();
        say(settled?.ok
          ? settled.payable ? uiText("獲得 {bits} 位元幣。", { bits: settled.bitsGained ?? settled.prize + (settled.talentBits ?? 0) })
            : settled.swept ? uiText("已奪冠過，這次沒有獎金。") : uiText("本次沒有獎金。")
          : uiText("無法結算這場賽事。"));
        render();
      });
      panel.append(settle);
    }
    board.append(panel);
  }

  function render() {
    renderVersion+=1;
    board.replaceChildren();
    const run = source.getRun();
    if (run) renderRun(run); else renderCategories();
    moveIn(run);
  }

  // PAGE_MOTION_20261224: the cups are dealt in, a run's round marks follow in order. A repaint of the same board stays still.
  const motion = createPageMotion();
  let seen = null, dealt = null;
  function moveIn(run) {
    const key = run ? `${run.category}:${run.round}:${run.continues}` : "LIST";
    if (seen === key) return;
    seen = key;
    if (!run) dealt = null; // the same cup again is a new run
    motion.deal(board.querySelectorAll?.(".cm-championship-entry") ?? [], { delay: 140, step: 60 });
    motion.deal(board.querySelectorAll?.(".cm-championship-round") ?? [], { delay: 140, step: 70 });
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
