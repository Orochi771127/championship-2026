// Phase 01 Web Playtest Ops Console — UI Controller (2026-12-15).
//
// Owner-only read dashboard displaying all 10 required operational KPI panels.
// Strictly renders "尚無數據" whenever there is no real telemetry — NEVER
// fabricates or displays mock operational metrics.
// Supports two real data sources:
//   1) Live Supabase Admin Auth + RPC `get_playtest_ops_dashboard` (JWT in memory only)
//   2) Local real JSON import (`?analyticsDebug=1` export or Supabase dump)

import {
  NO_DATA_LABEL,
  aggregatePlaytestOpsMetrics,
  formatCount,
  formatDurationSeconds,
  formatRate,
  summarizeRetention
} from "./opsMetrics.js";
import {
  END_REASONS, MATCH_MODES, OUTCOMES, PLAYER_KINDS, buildAiReport, buildHighlights, playerKind, playerRowsFromEvents, summarizePlayers
} from "./opsReport.js";

const MODE_LABELS = Object.freeze({
  ranch: "牧場養成",
  hunt: "狩獵探險",
  battle: "錦標賽／對戰",
  data_arena: "資料競技場",
  journey: "冒險旅程",
  world_map: "世界地圖生存",
  story: "劇情劇場",
  shop: "商店",
  gacha: "轉蛋",
  dex: "圖鑑",
  medals: "勳章",
  tamer: "馴獸師資訊",
  settings: "設定"
});

const CATEGORY_LABELS = Object.freeze({
  fun: "玩法樂趣",
  ui: "介面與操作",
  bug: "錯誤回報",
  difficulty: "節奏與難度",
  other: "其他建議"
});

const OFFER_LABELS = Object.freeze({
  ranch_expansion_10: "牧場南側擴建 +10 格",
  starter_cosmetic: "外觀預覽",
  cloud_convenience: "雲端便利功能",
  diamond_pack_preview: "鑽石禮包預覽"
});

const $ = id => document.getElementById(id);

let mode = "empty"; // "empty" | "supabase" | "json"
let authSession = null; // { url, anonKey, accessToken, email } — memory only
let localDataset = null; // { events: [], feedbacks: [] }
let lastDashboard = null;
// What the other panels read last, for the highlights and the text for an AI. null = not read (yet).
let found = { stages: null, matches: null, activity: null };

function setStatus(message, tone = "info") {
  const el = $("ops-status");
  if (!el) return;
  el.textContent = message;
  el.dataset.tone = tone;
}

function clearAndAppend(container, nodes) {
  if (!container) return;
  container.replaceChildren(...nodes);
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function emptyBlock(message = NO_DATA_LABEL) {
  return el("p", "ops-empty", message);
}

function getFilters() {
  return {
    trafficClass: $("filter-traffic")?.value || "public_player",
    appVersion: $("filter-version")?.value || "",
    days: Number($("filter-days")?.value || 30)
  };
}

function syncVersionOptions(versions = [], selected = "") {
  const select = $("filter-version");
  if (!select) return;
  const current = selected || select.value;
  select.replaceChildren();
  const allOpt = document.createElement("option");
  allOpt.value = "";
  allOpt.textContent = "全部版本";
  select.append(allOpt);
  for (const ver of Array.isArray(versions) ? versions : []) {
    const opt = document.createElement("option");
    opt.value = ver;
    opt.textContent = ver;
    select.append(opt);
  }
  select.value = versions.includes(current) ? current : "";
}

function renderDashboard(data) {
  lastDashboard = data;
  found = { stages: null, matches: null, activity: null };
  renderStages(data?.stage_results);
  renderPlayers(null);
  renderOwn(null);
  renderMatches(null);
  renderHighlights();
  const hasEvents = Boolean(data && Number(data.overview?.total_events) > 0);
  const hasFeedback = Boolean(data && Number(data.feedback?.total_count) > 0);

  // Sync version dropdown without clobbering user's choice.
  if (data?.available_versions) syncVersionOptions(data.available_versions, data.app_version ?? "");

  // Source badge
  const badge = $("ops-source-badge");
  if (badge) {
    badge.textContent = mode === "supabase"
      ? `即時資料：Supabase (${authSession?.email ?? "Admin"}) · 更新 ${new Date(data.generated_at).toLocaleString("zh-Hant")}`
      : mode === "json"
        ? `離線真實匯入（JSON）· 視窗 ${data.window_days} 天`
        : "目前未連線或無事件資料（所有欄位顯示「尚無數據」）";
  }

  // Panel 1: 新增玩家及活躍玩家
  const ov = data?.overview ?? {};
  $("kpi-new-players").textContent = formatCount(ov.new_players, hasEvents);
  $("kpi-active-players").textContent = formatCount(ov.active_players, hasEvents);
  $("kpi-dau").textContent = formatCount(ov.dau_today, hasEvents);
  $("kpi-wau").textContent = formatCount(ov.wau_7d, hasEvents);
  $("kpi-sessions").textContent = formatCount(ov.total_sessions, hasEvents);
  $("kpi-events").textContent = formatCount(ov.total_events, hasEvents);

  // Panel 2: 首場遊玩時間中位數
  const fs = data?.first_session ?? {};
  const hasFs = hasEvents && Number(fs.sample_size) > 0;
  $("kpi-first-session-median").textContent = hasFs ? formatDurationSeconds(fs.median_active_seconds) : NO_DATA_LABEL;
  $("kpi-first-session-sample").textContent = hasFs
    ? `樣本數：${fs.sample_size} 名新玩家 · 心跳／結束覆蓋率：${fs.heartbeat_coverage_rate !== null ? `${(fs.heartbeat_coverage_rate * 100).toFixed(1)}%` : NO_DATA_LABEL}`
    : NO_DATA_LABEL;

  // Panels 3, 4, 5: 新手教學、首次捕捉／進化／戰鬥、核心循環漏斗
  const fn = data?.funnel ?? {};
  const base = Number(fn.new_game_start) || Number(fn.new_players) || 0;
  $("kpi-tutorial-rate").textContent = hasEvents && base > 0 ? formatRate(fn.tutorial_complete, base) : NO_DATA_LABEL;
  $("kpi-capture-rate").textContent = hasEvents && base > 0 ? formatRate(fn.first_capture_success, base) : NO_DATA_LABEL;
  $("kpi-evolution-rate").textContent = hasEvents && base > 0 ? formatRate(fn.first_evolution, base) : NO_DATA_LABEL;
  $("kpi-battle-rate").textContent = hasEvents && base > 0 ? formatRate(fn.first_battle_complete, base) : NO_DATA_LABEL;
  $("kpi-core-loop-rate").textContent = hasEvents && base > 0 ? formatRate(fn.core_loop_complete, base) : NO_DATA_LABEL;

  const funnelEl = $("panel-funnel-bars");
  if (!hasEvents || base <= 0) {
    clearAndAppend(funnelEl, [emptyBlock()]);
  } else {
    const steps = [
      ["開始新遊戲 (new_game_start)", fn.new_game_start],
      ["選蛋完成 (egg_selected)", fn.egg_selected],
      ["首次孵化 (first_hatch)", fn.first_hatch],
      ["進入首次狩獵 (first_hunt_start)", fn.first_hunt_start],
      ["首次捕捉成功 (first_capture_success)", fn.first_capture_success],
      ["新手教學完成 (tutorial_complete)", fn.tutorial_complete],
      ["首次對戰開始 (first_battle_start)", fn.first_battle_start],
      ["首次對戰完成 (first_battle_complete)", fn.first_battle_complete],
      ["核心循環完成 (core_loop_complete)", fn.core_loop_complete],
      ["第二場對戰 (second_battle_start)", fn.second_battle_start],
      ["首次進化 (first_evolution)", fn.first_evolution]
    ];
    const rows = steps.map(([label, count]) => {
      const n = Number(count) || 0;
      const pct = base > 0 ? Math.min(100, (n / base) * 100) : 0;
      const row = el("div", "ops-bar-row");
      const meta = el("div", "ops-bar-meta");
      meta.append(el("span", "", label), el("strong", "", `${pct.toFixed(1)}% (${n}/${base})`));
      const track = el("div", "ops-bar-track");
      const fill = el("div", "ops-bar-fill");
      fill.style.width = `${pct.toFixed(1)}%`;
      track.append(fill);
      row.append(meta, track);
      return row;
    });
    clearAndAppend(funnelEl, rows);
  }

  // Panel 6: D1、D7 同批玩家留存率
  const cohorts = Array.isArray(data?.retention_cohorts) ? data.retention_cohorts : [];
  const retSum = summarizeRetention(cohorts);
  $("kpi-d1-retention").textContent = retSum.d1_base > 0 ? formatRate(retSum.d1_retained, retSum.d1_base) : NO_DATA_LABEL;
  $("kpi-d7-retention").textContent = retSum.d7_base > 0 ? formatRate(retSum.d7_retained, retSum.d7_base) : NO_DATA_LABEL;

  const cohortBody = $("panel-cohorts");
  if (!hasEvents || cohorts.length === 0) {
    clearAndAppend(cohortBody, [emptyBlock()]);
  } else {
    const table = el("table", "ops-table");
    const thead = document.createElement("thead");
    const hr = document.createElement("tr");
    for (const h of ["同批日期 (台北)", "新玩家數", "D1 留存", "D7 留存"]) hr.append(el("th", "", h));
    thead.append(hr);
    const tbody = document.createElement("tbody");
    for (const row of cohorts) {
      const tr = document.createElement("tr");
      tr.append(
        el("td", "", row.cohort_day),
        el("td", "ops-num", String(row.cohort_size)),
        el("td", "ops-num", row.d1_mature ? formatRate(row.d1_retained, row.cohort_size) : "未滿 1 日"),
        el("td", "ops-num", row.d7_mature ? formatRate(row.d7_retained, row.cohort_size) : "未滿 7 日")
      );
      tbody.append(tr);
    }
    table.append(thead, tbody);
    clearAndAppend(cohortBody, [table]);
  }

  // Panel 7: 各遊戲模式使用率
  const modes = Array.isArray(data?.mode_usage) ? data.mode_usage : [];
  const modeBody = $("panel-modes");
  if (!hasEvents || modes.length === 0) {
    clearAndAppend(modeBody, [emptyBlock()]);
  } else {
    const activeTotal = Math.max(1, Number(ov.active_players) || 0);
    const table = el("table", "ops-table");
    const thead = document.createElement("thead");
    const hr = document.createElement("tr");
    for (const h of ["遊戲模式", "使用玩家數", "佔活躍玩家比例", "工作階段數", "單次中位時長"]) hr.append(el("th", "", h));
    thead.append(hr);
    const tbody = document.createElement("tbody");
    for (const row of modes) {
      const tr = document.createElement("tr");
      tr.append(
        el("td", "", MODE_LABELS[row.game_mode] ?? row.game_mode),
        el("td", "ops-num", String(row.unique_players)),
        el("td", "ops-num", formatRate(row.unique_players, activeTotal)),
        el("td", "ops-num", String(row.sessions)),
        el("td", "ops-num", formatDurationSeconds(row.median_seconds))
      );
      tbody.append(tr);
    }
    table.append(thead, tbody);
    clearAndAppend(modeBody, [table]);
  }

  // Panel 8: 崩潰與存檔錯誤率
  const st = data?.stability ?? {};
  const totalSessions = Number(st.total_sessions) || 0;
  const saveTotal = (Number(st.save_success) || 0) + (Number(st.save_error) || 0);
  $("kpi-crash-rate").textContent = hasEvents && totalSessions > 0
    ? formatRate(Number(st.sessions_with_runtime_error) || 0, totalSessions)
    : NO_DATA_LABEL;
  $("kpi-save-error-rate").textContent = hasEvents && saveTotal > 0
    ? formatRate(Number(st.save_error) || 0, saveTotal)
    : NO_DATA_LABEL;

  const errBody = $("panel-errors");
  const topErrors = Array.isArray(st.top_errors) ? st.top_errors : [];
  if (!hasEvents || topErrors.length === 0) {
    clearAndAppend(errBody, [emptyBlock(hasEvents ? "觀察期間內無錯誤事件（0 筆）" : NO_DATA_LABEL)]);
  } else {
    const table = el("table", "ops-table");
    const thead = document.createElement("thead");
    const hr = document.createElement("tr");
    for (const h of ["事件類型", "區域", "錯誤代碼", "次數", "影響玩家"]) hr.append(el("th", "", h));
    thead.append(hr);
    const tbody = document.createElement("tbody");
    for (const row of topErrors) {
      const tr = document.createElement("tr");
      tr.append(
        el("td", "", row.event_name),
        el("td", "", row.area),
        el("td", "ops-code", row.error_code),
        el("td", "ops-num", String(row.hits)),
        el("td", "ops-num", String(row.affected_players))
      );
      tbody.append(tr);
    }
    table.append(thead, tbody);
    clearAndAppend(errBody, [table]);
  }

  // Panel 9: 付費意願及玩家回饋
  const offers = Array.isArray(data?.monetization_interest) ? data.monetization_interest : [];
  const offerEl = $("panel-monetization");
  if (!hasEvents || offers.length === 0) {
    clearAndAppend(offerEl, [emptyBlock()]);
  } else {
    const table = el("table", "ops-table");
    const thead = document.createElement("thead");
    const hr = document.createElement("tr");
    for (const h of ["意願項目（非真實付費）", "點擊次數", "不重複玩家", "佔活躍玩家比例"]) hr.append(el("th", "", h));
    thead.append(hr);
    const tbody = document.createElement("tbody");
    for (const row of offers) {
      const tr = document.createElement("tr");
      tr.append(
        el("td", "", OFFER_LABELS[row.offer_id] ?? row.offer_id),
        el("td", "ops-num", String(row.clicks)),
        el("td", "ops-num", String(row.unique_players)),
        el("td", "ops-num", formatRate(row.unique_players, Number(ov.active_players) || 0))
      );
      tbody.append(tr);
    }
    table.append(thead, tbody);
    clearAndAppend(offerEl, [table]);
  }

  const fb = data?.feedback ?? {};
  $("kpi-feedback-count").textContent = hasFeedback ? String(fb.total_count) : NO_DATA_LABEL;
  $("kpi-feedback-avg").textContent = hasFeedback && fb.avg_rating !== null ? `${Number(fb.avg_rating).toFixed(2)} / 5.0` : NO_DATA_LABEL;

  const fbEl = $("panel-feedback");
  const recentFb = Array.isArray(fb.recent) ? fb.recent : [];
  if (!hasFeedback || recentFb.length === 0) {
    clearAndAppend(fbEl, [emptyBlock()]);
  } else {
    const table = el("table", "ops-table");
    const thead = document.createElement("thead");
    const hr = document.createElement("tr");
    for (const h of ["日期", "評分", "主題", "版本", "語言", "匿名補充"]) hr.append(el("th", "", h));
    thead.append(hr);
    const tbody = document.createElement("tbody");
    for (const row of recentFb) {
      const tr = document.createElement("tr");
      tr.append(
        el("td", "", row.taipei_day ?? "-"),
        el("td", "ops-num", `${row.rating}★`),
        el("td", "", CATEGORY_LABELS[row.category] ?? row.category),
        el("td", "ops-code", row.app_version ?? "-"),
        el("td", "", row.locale ?? "-"),
        el("td", "ops-note-cell", row.note || "（未填補充文字）")
      );
      tbody.append(tr);
    }
    table.append(thead, tbody);
    clearAndAppend(fbEl, [table]);
  }

  // Panel 10: 各版本數據比較
  const versions = Array.isArray(data?.version_comparison) ? data.version_comparison : [];
  const verEl = $("panel-versions");
  if (!hasEvents || versions.length === 0) {
    clearAndAppend(verEl, [emptyBlock()]);
  } else {
    const table = el("table", "ops-table");
    const thead = document.createElement("thead");
    const hr = document.createElement("tr");
    for (const h of ["版本 (app_version)", "活躍玩家", "新玩家", "教學完成率", "核心循環率", "崩潰工作階段率", "存檔錯誤率"]) hr.append(el("th", "", h));
    thead.append(hr);
    const tbody = document.createElement("tbody");
    for (const row of versions) {
      const baseV = Number(row.new_players) || Number(row.active_players) || 0;
      const saveV = (Number(row.save_ok) || 0) + (Number(row.save_err) || 0);
      const tr = document.createElement("tr");
      tr.append(
        el("td", "ops-code", row.app_version),
        el("td", "ops-num", String(row.active_players)),
        el("td", "ops-num", String(row.new_players)),
        el("td", "ops-num", formatRate(row.tutorial_complete, baseV)),
        el("td", "ops-num", formatRate(row.core_loop_complete, baseV)),
        el("td", "ops-num", formatRate(row.error_sessions, Number(row.total_sessions) || 0)),
        el("td", "ops-num", saveV > 0 ? formatRate(row.save_err, saveV) : NO_DATA_LABEL)
      );
      tbody.append(tr);
    }
    table.append(thead, tbody);
    clearAndAppend(verEl, [table]);
  }
}

// Panel 11: the 36 main-line stages. A stage few players get past is one to look at.
const TIER_LABELS = { NORMAL: "普通", HARD: "困難", HELL: "地獄", APEX: "頂點" };
function renderStages(rows, emptyText = NO_DATA_LABEL) {
  const body = $("panel-stages");
  if (!Array.isArray(rows) || rows.length === 0) { clearAndAppend(body, [emptyBlock(emptyText)]); return; }
  const table = el("table", "ops-table"), thead = document.createElement("thead"), tbody = document.createElement("tbody"), hr = document.createElement("tr");
  for (const h of ["關卡", "難度", "場數", "勝率", "玩家數", "過關玩家", "單場中位時長"]) hr.append(el("th", "", h));
  thead.append(hr);
  for (const row of rows) {
    const tr = document.createElement("tr");
    tr.append(el("td", "", row.stage_id), el("td", "", TIER_LABELS[row.stage_tier] ?? row.stage_tier), el("td", "ops-num", String(row.fights)),
      el("td", "ops-num", formatRate(Number(row.wins) || 0, Number(row.fights) || 0)), el("td", "ops-num", String(row.players)),
      el("td", "ops-num", formatRate(Number(row.winners) || 0, Number(row.players) || 0)), el("td", "ops-num", formatDurationSeconds(row.median_seconds)));
    tbody.append(tr);
  }
  table.append(thead, tbody);
  clearAndAppend(body, [table]);
}

/** Why a table is empty: nothing yet, the database part is missing, or a real error (login, rights, network). */
export function stageTableNotice(res, body, migration = "009_stage_result_event.sql") {
  if (res?.ok) return NO_DATA_LABEL;
  if (res?.status === 404 || body?.code === "PGRST202") return `尚未開啟：資料庫還沒執行 ${migration}`;
  return `查詢失敗：${body?.message || (res ? `HTTP ${res.status}` : "無法連線")}`;
}

function table(heads, rows) {
  const node = el("table", "ops-table"), thead = document.createElement("thead"), tbody = document.createElement("tbody"), hr = document.createElement("tr");
  heads.forEach((head, i) => hr.append(el("th", typeof rows[0]?.[i] === "number" ? "ops-num" : "", head)));
  thead.append(hr);
  for (const cells of rows) {
    const tr = document.createElement("tr");
    for (const cell of cells) if (cell instanceof Node) { const td = el("td"); td.append(cell); tr.append(td); } else tr.append(typeof cell === "number" ? el("td", "ops-num", cell.toLocaleString("zh-Hant")) : el("td", "ops-note-cell", cell));
    tbody.append(tr);
  }
  node.append(thead, tbody);
  return node;
}

function renderHighlights() {
  const list = el("ul", "ops-highlights");
  for (const { tone, text } of buildHighlights({ dashboard: lastDashboard, ...found, trafficClass: lastDashboard?.traffic_class ?? getFilters().trafficClass, appVersion: lastDashboard?.app_version || "", days: getFilters().days })) { const li = el("li", "", text); li.dataset.tone = tone; list.append(li); }
  clearAndAppend($("panel-highlights"), [list]);
}

// Panel 12: who really plays. The kinds and their lines are in opsReport.js.
function renderPlayers(activity, emptyText = NO_DATA_LABEL) {
  const body = $("panel-players"), rows = activity?.players ?? [];
  if (!activity || (rows.length === 0 && !activity.accounts)) { clearAndAppend(body, [emptyBlock(emptyText)]); return; }
  const sum = summarizePlayers(rows), nodes = [];
  if (rows.length) {
    nodes.push(table(["玩家種類", "人數", "比例", "平均分鐘", "怎麼算"], PLAYER_KINDS.map(kind => {
      const own = rows.filter(row => playerKind(row) === kind.key);
      return [kind.label, own.length, formatRate(own.length, sum.total), own.length ? Math.round(own.reduce((all, row) => all + Number(row.minutes || 0), 0) / own.length) : "—", kind.rule];
    })));
    if (rows.some(row => row.code) && getFilters().trafficClass === "public_player") nodes.push(table(["玩家裝置（最近 50 台）", "種類", "分鐘", "天數", "最後來", ""],
      [...rows].sort((a, b) => String(b.last_day).localeCompare(String(a.last_day)) || Number(b.minutes) - Number(a.minutes)).slice(0, 50).map(row => [
        `${row.code}・${DEVICES[row.device] ?? row.device}${row.installed ? "（桌面 App）" : ""}${/github\.io$/.test(row.site ?? "") ? "・GitHub 舊網址" : ""}`, PLAYER_KINDS.find(kind => kind.key === playerKind(row)).label,
        Number(row.minutes) || 0, Number(row.days) || 0, String(row.last_day), ownKey(row.code, true, "標為測試")])));
  } else nodes.push(emptyBlock(emptyText));
  const acc = activity.accounts;
  if (acc) nodes.push(table(["這段期間新開的帳號（不看是否同意統計）", "數量"], [
    ["測試帳號（全部），不算進下面", Number(acc.own) || 0],
    ["已綁定登入", Number(acc.linked) || 0], ["訪客", Number(acc.guests) || 0], ["有雲端存檔", Number(acc.with_save) || 0],
    ["空帳號：訪客、沒有存檔、沒有對戰或好友", Number(acc.empty_guests) || 0]
  ]));
  clearAndAppend(body, nodes);
}

const DEVICES = { mobile: "手機", tablet: "平板", desktop: "電腦" };
function ownKey(code, own, label) {
  const key = el("button", "ops-btn", label);
  key.type = "button";
  key.addEventListener("click", () => { key.disabled = true; void markOwn(code, own).finally(() => { key.disabled = false; }); });
  return key;
}

/** The team's own browsers and accounts, each with a key that takes it off the list. */
function renderOwn(own, emptyText = NO_DATA_LABEL) {
  const rows = own?.list ?? [];
  if (!rows.length) { clearAndAppend($("panel-own"), [emptyBlock(own ? "還沒有標記" : emptyText)]); return; }
  clearAndAppend($("panel-own"), [table(["測試帳號", "代號", "怎麼加的", "加入時間", ""], rows.map(row => [
    row.kind === "account" ? "帳號" : "裝置", row.code ?? "—", row.note, new Date(row.added_at).toLocaleString("zh-Hant"), row.code ? ownKey(row.code, false, "移出") : ""]))]);
}

const OWN_ANSWERS = { TAMER_NOT_FOUND: "找不到這個馴獸師編號", BROWSER_NOT_FOUND: "找不到這個分析 ID，那台裝置可能沒有同意統計", MORE_THAN_ONE: "這個代碼對到兩台裝置，請貼完整的 ID", BAD_CODE: "請輸入 8 碼分析 ID 或 9 位數馴獸師編號" };
async function markOwn(code, own) {
  if (!authSession) { setStatus("請先登入。", "error"); return; }
  const { res, body, current } = await askDatabase("ops_mark_own", { p_code: code, p_own: own }, `ops_mark_own:${code}`);
  if (!current) return;
  if (!res?.ok || !body?.ok) { setStatus(OWN_ANSWERS[body?.reason] ?? stageTableNotice(res, body, "010_match_log_save_history.sql"), "error"); return; }
  if ($("own-code")) $("own-code").value = "";
  await fetchSupabaseDashboard();
  setStatus(own ? "已標為測試帳號，數字重新算過了。" : body.own ? "這是管理後台的帳號，一直算測試帳號。" : "已移出，之後算玩家。", "ok");
}

// Panel 13: online matches, found by the 9-digit tamer code or simply the latest ones.
let partnerName = id => id;
void import("../../src/championship/text/zhHant.js").then(text => {
  partnerName = id => { const name = text.speciesNameForId?.(String(id).replace(/^relay-/, "")); return typeof name === "string" && name ? name : id; };
}).catch(() => { /* the ids stay */ });
const seconds = value => (Number.isFinite(value) ? formatDurationSeconds(value) : "—");
function renderMatches(data, emptyText = NO_DATA_LABEL) {
  const body = $("panel-matches");
  if (!data?.matches?.length) { clearAndAppend(body, [emptyBlock(emptyText)]); return; }
  const side = row => (row ? `${row.tamer_name || "沒有帳號"}${row.tamer_code ? `（${row.tamer_code}）` : ""} ${OUTCOMES[row.outcome] ?? row.outcome}${row.team?.length ? `：${row.team.map(partnerName).join("、")}` : ""}` : "沒有回報");
  const nodes = [];
  if (Number(data.own_matches) > 0 && !data.tamer_code) nodes.push(el("p", "", `測試帳號互打 ${Number(data.own_matches)} 場，不算進場數和勝率。`));
  if (data.summary.length) nodes.push(
    table(["模式", "場數", "打完", "認輸", "斷線或離開", "載入失敗", "結果不一致", "一場中位時長", "玩家數"], data.summary.map(row => [MATCH_MODES[row.mode] ?? row.mode,
      Number(row.matches), Number(row.played_out), Number(row.given_up), Number(row.broken_off), Number(row.load_failed), Number(row.contradicting), seconds(row.median_seconds), Number(row.players)])));
  nodes.push(
    table(["時間", "模式", "結束", "時長", "一方", "另一方"], data.matches.map(row => [new Date(row.at).toLocaleString("zh-Hant"), MATCH_MODES[row.mode] ?? row.mode,
      `${END_REASONS[row.end_reason] ?? row.end_reason}${row.contradicts ? "（兩邊說法不同）" : ""}${row.own ? "・測試" : ""}`, seconds(row.seconds), side(row.sides.find(s => s.side === 0)), side(row.sides.find(s => s.side === 1))])));
  if (data.partners?.length) nodes.push(table(["夥伴（3v3）", "上場", "勝率"], data.partners.map(row => [partnerName(row.partner), Number(row.used), formatRate(Number(row.wins) || 0, (Number(row.wins) || 0) + (Number(row.losses) || 0))])));
  clearAndAppend(body, nodes);
}

/** One of the back office's read functions: { res, body }, res null when the line is down. */
const lastAsked = new Map();
/** `current` is false for an answer that a newer question of the same kind, or another login, has overtaken. */
async function askDatabase(name, args, kind = name) {
  const session = authSession, turn = (lastAsked.get(kind) ?? 0) + 1;
  lastAsked.set(kind, turn);
  const res = await fetch(`${session.url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: session.anonKey, Authorization: `Bearer ${session.accessToken}` },
    body: JSON.stringify(args)
  }).catch(() => null);
  const body = await res?.json().catch(() => null);
  return { res, body, current: session === authSession && lastAsked.get(kind) === turn };
}

async function fetchSupabaseStages({ trafficClass, appVersion, days }) {
  const { res, body, current } = await askDatabase("get_playtest_stage_results", { p_traffic_class: trafficClass, p_app_version: appVersion || null, p_days: days });
  if (!current) return;
  if (res?.ok) found.stages = body;
  renderStages(res?.ok ? body : null, stageTableNotice(res, body));
}

async function fetchSupabasePlayers({ trafficClass, appVersion, days }) {
  const { res, body, current } = await askDatabase("get_ops_player_activity", { p_traffic_class: trafficClass, p_app_version: appVersion || null, p_days: days });
  if (!current) return;
  if (res?.ok) found.activity = body;
  const missing = stageTableNotice(res, body, "010_match_log_save_history.sql");
  renderPlayers(res?.ok ? body : null, missing);
  renderOwn(res?.ok ? body.own : null, missing);
}

/** Without a code the figures feed the highlights; a search for one player only fills the table. */
async function fetchSupabaseMatches() {
  if (!authSession) { renderMatches(null, "請先登入"); return; }
  const code = ($("match-code")?.value ?? "").replace(/\D/g, ""), typed = ($("match-code")?.value ?? "").trim();
  if (typed && code.length !== 9) { renderMatches(null, "馴獸師編號是 9 位數字"); return; }
  const { res, body, current } = await askDatabase("get_ops_online_matches", { p_days: getFilters().days, p_mode: $("match-mode")?.value || null, p_tamer_code: code || null, p_limit: 50 });
  if (!current) return;
  const everything = !code && !$("match-mode")?.value;
  if (res?.ok && everything) found.matches = body;
  renderMatches(res?.ok ? body : null, res?.ok && body?.reason === "TAMER_NOT_FOUND" ? "找不到這個馴獸師編號" : stageTableNotice(res, body, "010_match_log_save_history.sql"));
  renderHighlights();
  if (everything || found.matches) return;
  // A search is open: the highlights and the text for the AI still speak about all matches.
  const shown = lastDashboard;
  const all = await askDatabase("get_ops_online_matches", { p_days: getFilters().days, p_mode: null, p_tamer_code: null, p_limit: 1 }, "all matches");
  if (!all.current || !all.res?.ok || found.matches || lastDashboard !== shown) return;
  found.matches = all.body;
  renderHighlights();
}

async function copyForAi() {
  if (!lastDashboard || !(Number(lastDashboard.overview?.total_events) > 0)) { setStatus("還沒有資料可以複製。", "error"); return; }
  const text = buildAiReport({ dashboard: lastDashboard, ...found });
  try { await navigator.clipboard.writeText(text); setStatus("已複製，貼給 AI 就能分析。不含玩家編號、名字和信箱。", "ok"); }
  catch { const area = $("ai-text"); if (area) { area.hidden = false; area.value = text; area.select(); } setStatus("瀏覽器不讓網頁直接複製，請從下面的框手動複製。", "info"); }
}

async function fetchSupabaseDashboard() {
  if (!authSession) return;
  const { trafficClass, appVersion, days } = getFilters();
  setStatus("正在向 Supabase 查詢即時營運指標…", "info");
  try {
    const { res, body, current } = await askDatabase("get_playtest_ops_dashboard", { p_traffic_class: trafficClass, p_app_version: appVersion || null, p_days: days });
    if (!current) return;
    if (!res) throw new Error("無法連線");
    if (!res.ok) {
      const msg = body?.message || body?.error_description || `HTTP ${res.status}`;
      setStatus(`查詢失敗：${msg}（請確認此帳號已加入 playtest_ops_admins）`, "error");
      return;
    }
    renderDashboard(body);
    setStatus("已載入 Supabase 即時營運指標。", "ok");
    await Promise.all([fetchSupabaseStages({ trafficClass, appVersion, days }), fetchSupabasePlayers({ trafficClass, appVersion, days }), fetchSupabaseMatches()]);
    renderHighlights();
  } catch (error) {
    setStatus(`連線錯誤：${error?.message ?? "無法連線"}`, "error");
  }
}

function refreshCurrentSource() {
  if (mode === "supabase") {
    void fetchSupabaseDashboard();
  } else if (mode === "json" && localDataset) {
    const { trafficClass, appVersion, days } = getFilters();
    const computed = aggregatePlaytestOpsMetrics({
      events: localDataset.events,
      feedbacks: localDataset.feedbacks,
      trafficClass,
      appVersion: appVersion || null,
      days
    });
    renderDashboard(computed);
    found.stages = computed.stage_results;
    found.activity = { players: playerRowsFromEvents(localDataset.events, { trafficClass, appVersion: appVersion || null, days }), accounts: null };
    renderPlayers(found.activity);
    renderHighlights();
    setStatus(`已依據篩選重算本地匯入資料（${computed.overview.total_events} 筆事件、${computed.feedback.total_count} 筆回饋）。`, "ok");
  } else {
    renderDashboard(aggregatePlaytestOpsMetrics({ events: [], feedbacks: [] }));
  }
}

async function handleSupabaseLogin(event) {
  event.preventDefault();
  const url = ($("sb-url")?.value ?? "").trim().replace(/\/+$/, "");
  const anonKey = ($("sb-key")?.value ?? "").trim();
  const email = ($("sb-email")?.value ?? "").trim();
  const password = $("sb-password")?.value ?? "";
  if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/i.test(url)) {
    setStatus("Supabase Project URL 格式不正確（應為 https://<ref>.supabase.co）。", "error");
    return;
  }
  if (!anonKey || /^sb_secret_/i.test(anonKey)) {
    setStatus("請輸入 Supabase Publishable / Anon Key（不可輸入 service_role 或 secret key）。", "error");
    return;
  }
  if (!email || !password) {
    setStatus("請輸入 Owner 管理員 Email 與密碼。", "error");
    return;
  }
  setStatus("正在驗證 Owner 管理員身分…", "info");
  try {
    const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: anonKey },
      body: JSON.stringify({ email, password })
    });
    const body = await res.json().catch(() => null);
    if (!res.ok || !body?.access_token) {
      setStatus(`管理員登入失敗：${body?.error_description || body?.msg || `HTTP ${res.status}`}`, "error");
      return;
    }
    authSession = { url, anonKey, accessToken: body.access_token, email };
    mode = "supabase";
    localDataset = null;
    if ($("sb-password")) $("sb-password").value = "";
    await fetchSupabaseDashboard();
  } catch (error) {
    setStatus(`登入連線失敗：${error?.message ?? "網路錯誤"}`, "error");
  }
}

async function handleJsonImport(event) {
  const file = event.target?.files?.[0];
  if (event.target) event.target.value = "";
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const events = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.events) ? parsed.events : [];
    const feedbacks = Array.isArray(parsed?.feedbacks) ? parsed.feedbacks : [];
    localDataset = { events, feedbacks };
    mode = "json";
    authSession = null;
    refreshCurrentSource();
  } catch (error) {
    setStatus(`JSON 解析失敗：${error?.message ?? "格式無效"}`, "error");
  }
}

function handleClear() {
  mode = "empty";
  authSession = null;
  localDataset = null;
  if ($("sb-password")) $("sb-password").value = "";
  syncVersionOptions([], "");
  renderDashboard(aggregatePlaytestOpsMetrics({ events: [], feedbacks: [] }));
  setStatus("已清除連線與資料，所有指標回到「尚無數據」。", "info");
}

async function prefillPublicSupabaseConfig() {
  try {
    const res = await fetch("./src/data/championship/online-service.v1.json", { cache: "no-store" });
    if (!res.ok) return;
    const cfg = await res.json();
    const urlInput = $("sb-url");
    const keyInput = $("sb-key");
    if (urlInput && !urlInput.value && typeof cfg?.supabaseUrl === "string" && /^https:\/\/[a-z0-9]{20}\.supabase\.co$/i.test(cfg.supabaseUrl.trim())) {
      urlInput.value = cfg.supabaseUrl.trim();
    }
    if (keyInput && !keyInput.value && typeof cfg?.supabaseAnonKey === "string" && cfg.supabaseAnonKey.trim() && !/^sb_secret_/i.test(cfg.supabaseAnonKey.trim())) {
      keyInput.value = cfg.supabaseAnonKey.trim();
    }
  } catch { /* standalone or file:// opening stays blank */ }
}

function bootOpsConsole() {
  $("sb-login-form")?.addEventListener("submit", handleSupabaseLogin);
  $("btn-refresh")?.addEventListener("click", refreshCurrentSource);
  $("btn-clear")?.addEventListener("click", handleClear);
  $("btn-copy-ai")?.addEventListener("click", () => { void copyForAi(); });
  $("own-form")?.addEventListener("submit", event => { event.preventDefault(); void markOwn($("own-code")?.value ?? "", true); });
  $("match-form")?.addEventListener("submit", event => { event.preventDefault(); void fetchSupabaseMatches(); });
  $("json-file-input")?.addEventListener("change", handleJsonImport);
  $("filter-traffic")?.addEventListener("change", refreshCurrentSource);
  $("filter-version")?.addEventListener("change", refreshCurrentSource);
  $("filter-days")?.addEventListener("change", refreshCurrentSource);
  void prefillPublicSupabaseConfig();

  // Initial state: zero fabricated numbers, every panel renders "尚無數據".
  renderDashboard(aggregatePlaytestOpsMetrics({ events: [], feedbacks: [] }));
  // Read-only test inspection seam (no mock data injection).
  window.__CHAMPIONSHIP_OPS_CONSOLE__ = Object.freeze({
    lastDashboard: () => lastDashboard,
    loadDataset: (dataset) => {
      localDataset = {
        events: Array.isArray(dataset?.events) ? dataset.events : [],
        feedbacks: Array.isArray(dataset?.feedbacks) ? dataset.feedbacks : []
      };
      mode = "json";
      refreshCurrentSource();
    },
    clear: handleClear
  });
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bootOpsConsole);
  else bootOpsConsole();
}
