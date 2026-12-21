#!/usr/bin/env node
/**
 * Claude Code deterministic guard for Championship 2026 (pure Node, no shell scripts).
 *
 * Mode 1 (default) — Write / Edit / MultiEdit, on PreToolUse and PostToolUse.
 *   The red-line rules are NOT written here. This file translates Claude's hook input
 *   into the Antigravity payload and runs `.agents/hooks/guard-vfx-ui.mjs`, so both
 *   agents share one rule source:
 *     - src/championship/presentation/vfx/**  : newly added setTimeout / setInterval /
 *       requestAnimationFrame
 *     - src/championship/app/**\/*.css         : backdrop-filter (non-none) and any edit
 *       touching #cm-title (unless ALLOW_TITLE_STYLE_EDIT=1)
 *   PreToolUse  -> permissionDecision "deny" (the write never happens).
 *   PostToolUse -> decision "block" (the write happened; Claude is told to revert it).
 *   If the shared guard cannot run, guarded paths fail closed; other paths pass.
 *   Sessions usually start in the workspace folder and edit a worktree somewhere else, so the
 *   shared guard is the one of the checkout the edited file is in, not of the start folder.
 *
 * Mode 2 (`readonly-bash`) — PreToolUse on Bash for read-only subagents.
 *   Allows only an allowlist of read-only commands; denies redirects, command
 *   substitution and git/find write operations.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = process.env.CLAUDE_PROJECT_DIR || path.resolve(HERE, "..", "..");
const SHARED_GUARD = path.join(".agents", "hooks", "guard-vfx-ui.mjs");

/** The shared guard of the checkout that holds `file`, or the start folder's, or null. */
function sharedGuardFor(file) {
  for (let dir = path.dirname(file); ; dir = path.dirname(dir)) {
    const candidate = path.join(dir, SHARED_GUARD);
    if (fs.existsSync(candidate)) return candidate;
    if (dir === path.dirname(dir)) break;
  }
  const own = path.join(PROJECT_DIR, SHARED_GUARD);
  return fs.existsSync(own) ? own : null;
}

const GUARDED_PATH = [
  /(?:^|\/)src\/championship\/presentation\/vfx\/.+\.(?:m?js|ts)$/i,
  /(?:^|\/)src\/championship\/app\/.+\.css$/i
];

function readInput() {
  try {
    const raw = fs.readFileSync(0, "utf8").trim();
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function emit(obj) {
  process.stdout.write(JSON.stringify(obj));
  process.exit(0);
}

function deny(event, reason) {
  if (event === "PostToolUse") {
    emit({
      decision: "block",
      reason: `${reason}\n（此次寫入已落地，請立刻把這段改動還原，再用合規寫法重做。）`
    });
  }
  emit({
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: reason
    }
  });
}

/* ------------------------------ mode 1: edits ----------------------------- */

function toSharedArgs(toolName, input) {
  const p = String(input.file_path || "");
  if (!p) return null;
  if (toolName === "Write") return { Path: p, Content: String(input.content ?? "") };
  if (toolName === "Edit") {
    return { Path: p, Target: String(input.old_string ?? ""), Replacement: String(input.new_string ?? "") };
  }
  if (toolName === "MultiEdit" && Array.isArray(input.edits)) {
    return {
      Path: p,
      ReplacementChunks: input.edits.map((e) => ({
        TargetContent: String(e?.old_string ?? ""),
        ReplacementContent: String(e?.new_string ?? "")
      }))
    };
  }
  return null;
}

function guardEdit(hook) {
  const event = hook.hook_event_name === "PostToolUse" ? "PostToolUse" : "PreToolUse";
  const args = toSharedArgs(hook.tool_name, hook.tool_input || {});
  if (!args) process.exit(0);

  args.Path = path.resolve(String(hook.cwd || PROJECT_DIR), args.Path);
  const normalized = args.Path.replaceAll("\\", "/");
  const guarded = GUARDED_PATH.some((re) => re.test(normalized));

  const sharedGuard = sharedGuardFor(args.Path);
  if (!sharedGuard) {
    if (guarded) deny(event, `[GUARD_UNAVAILABLE] 找不到共用紅線檢查 ${SHARED_GUARD}，受保護路徑一律阻斷。`);
    process.exit(0);
  }

  const run = spawnSync(process.execPath, [sharedGuard], {
    input: JSON.stringify({ toolCall: { args } }),
    encoding: "utf8",
    timeout: 8000,
    env: process.env
  });

  let verdict = null;
  try {
    verdict = JSON.parse(String(run.stdout || "").trim());
  } catch {
    verdict = null;
  }

  if (!verdict || run.status !== 0) {
    if (guarded) {
      deny(event, `[GUARD_ERROR] 共用紅線檢查執行失敗（exit ${run.status}）：${String(run.stderr || "").slice(0, 300)}`);
    }
    process.exit(0);
  }
  if (verdict.decision === "deny") deny(event, String(verdict.reason || "[UI_REDLINE_BLOCK]"));
  process.exit(0);
}

/* --------------------------- mode 2: readonly-bash ------------------------- */

const READ_COMMANDS = new Set([
  "ls", "cat", "head", "tail", "wc", "grep", "rg", "find", "pwd", "cd", "echo",
  "sort", "uniq", "cut", "tr", "basename", "dirname", "realpath", "stat", "file", "true"
]);
const GIT_READ = new Set([
  "status", "log", "diff", "show", "branch", "rev-parse", "ls-files", "ls-tree",
  "grep", "blame", "shortlog", "describe", "rev-list", "cat-file", "merge-base", "worktree"
]);

function tokenize(segment) {
  return (segment.match(/"[^"]*"|'[^']*'|\S+/g) || []).map((t) => t.replace(/^["']|["']$/g, ""));
}

function checkSegment(segment) {
  const tokens = tokenize(segment.trim());
  if (tokens.length === 0) return null;
  while (tokens.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[0])) tokens.shift(); // VAR=x prefix
  const cmd = path.basename(tokens[0] || "").replace(/\.exe$/i, "");
  const rest = tokens.slice(1);

  if (cmd === "git") {
    let i = 0;
    while (i < rest.length && rest[i].startsWith("-")) {
      if (rest[i] === "-C") { i += 2; continue; }
      if (rest[i] === "--no-pager") { i += 1; continue; }
      return `git 全域參數 ${rest[i]} 不在唯讀白名單`;
    }
    const sub = rest[i];
    const subArgs = rest.slice(i + 1);
    if (!GIT_READ.has(sub)) return `git ${sub ?? ""} 不是唯讀子指令`;
    if (subArgs.some((a) => /^--output(=|$)/.test(a))) return "git --output 會寫檔";
    if (sub === "worktree" && subArgs[0] !== "list") return "git worktree 只允許 list";
    if (sub === "branch") {
      const bad = subArgs.find((a) => /^(-[dDmMcCfu]|--(delete|move|copy|force|set-upstream-to|unset-upstream|edit-description))/.test(a));
      if (bad) return `git branch ${bad} 會修改分支`;
      if (!subArgs.includes("--list") && subArgs.some((a) => !a.startsWith("-"))) return "git branch 帶分支名稱會建立分支";
    }
    return null;
  }

  if (!READ_COMMANDS.has(cmd)) return `${cmd} 不在唯讀白名單`;
  if (cmd === "find" && rest.some((a) => /^-(delete|exec|execdir|ok|okdir|fprint|fprint0|fprintf|fls)$/.test(a))) {
    return "find 的 -delete / -exec / -fprint 會修改檔案或執行指令";
  }
  return null;
}

function guardReadonlyBash(hook) {
  if (hook.tool_name && hook.tool_name !== "Bash") process.exit(0);
  const command = String(hook.tool_input?.command ?? "");
  const cleaned = command
    .replace(/\d?>\s*&\s*\d/g, " ")          // 2>&1
    .replace(/\d?>\s*\/dev\/null/g, " ");     // >/dev/null, 2>/dev/null

  let problem = null;
  if (/[`]|\$\(|<\(|>\(/.test(cleaned)) problem = "不允許命令替換或程序替換";
  else if (/>/.test(cleaned)) problem = "不允許輸出重導向";
  else if (/\btee\b|\bxargs\b/.test(cleaned)) problem = "不允許 tee / xargs";
  else {
    for (const seg of cleaned.split(/&&|\|\||[;|\n&]/)) {
      problem = checkSegment(seg);
      if (problem) break;
    }
  }
  if (problem) {
    deny("PreToolUse", `[READONLY_BASH_BLOCK] 唯讀子代理不得執行：${command.slice(0, 200)}（${problem}）`);
  }
  process.exit(0);
}

/* ----------------------------------- main ---------------------------------- */

const hook = readInput();
if (process.argv[2] === "readonly-bash") guardReadonlyBash(hook);
else guardEdit(hook);
