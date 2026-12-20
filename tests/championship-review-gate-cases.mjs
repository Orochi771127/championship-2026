// Review answers, shared skill copies and the red-line guard for the checkout a file is in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { reviewState } from '../scripts/review-gate.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const list = (nodes, hasNextPage = false) => ({ pageInfo: { hasNextPage }, nodes });
const BOT = 'chatgpt-codex-connector', SHA = ['aaaaaaa1'.padEnd(40, '0'), 'bbbbbbb2'.padEnd(40, '0')];
const AT = Date.parse('2026-12-19T06:00:00Z'), minutes = n => new Date(AT - n * 60000).toISOString();
const say = (login, body, authorAssociation = login === 'owner' ? 'OWNER' : 'NONE') => ({ author: { login }, authorAssociation, body, url: 'https://example.test', createdAt: minutes(30) });
const thread = (isResolved, ...logins) => ({ isResolved, path: 'a.js', line: 3, originalLine: 3, comments: list(logins.map(login => ({ ...say(login, `said by ${login}`, login === 'friend' ? 'COLLABORATOR' : undefined), pullRequestReview: { id: `review by ${login}` } }))) });
const review = (login, state = 'COMMENTED', authorAssociation = 'NONE') => ({ ...say(login, 'text', authorAssociation), id: `review by ${login}`, submittedAt: minutes(40), state, commit: { oid: SHA[0] } });
// What the automatic reviewer writes, word for word where the gate reads it.
const botState = (status, has_any_findings = false) => say(BOT, `<!-- codex-pull-request-review-summary -->\n<!-- codex-review-state:v1 {"code_review":{"commit_sha":"${SHA[0]}","has_any_findings":${has_any_findings},"has_unresolved_findings":false,"status":"${status}"},"security_review":{"commit_sha":null,"has_any_findings":null,"has_unresolved_findings":null,"status":null}} -->\n\n<details>`);
const botFinding = say(BOT, '<!-- codex-code-review-finding:v1 -->\n\n\n### 💡 Codex Review\n\n**P1** Preserve the pose');
const pull = ({ threads = [], reviews = [], comments = [botState('completed')], commits = SHA.slice(0, 1), isDraft = false, opened = 300, readied = null, parents = 1 } = {}) => ({ author: { login: 'owner' }, isDraft, createdAt: minutes(opened),
  timelineItems: { nodes: readied === null ? [] : [{ createdAt: minutes(readied) }] }, commits: { nodes: commits.map(oid => ({ commit: { oid, messageHeadline: 'work', parents: { totalCount: parents } } })) }, reviewThreads: list(threads), reviews: list(reviews), comments: list(comments) });
const ready = parts => reviewState(pull(parts), AT).ready;
const independent = (count, login = 'owner') => say(login, `## Independent review of ${SHA[0].slice(0, 9)}: ${count} findings\n\ntext`);

test('a review comment nobody answered holds the merge', () => {
  assert.equal(ready({ threads: [thread(false, BOT)] }), false);
  assert.equal(ready({ threads: [thread(false, BOT, BOT)] }), false, 'the reviewer talking to itself is no answer');
  assert.equal(ready({ threads: [thread(false, BOT, 'stranger')] }), false, 'nor is somebody passing by');
  assert.equal(ready({ threads: [thread(false, BOT, 'owner', BOT)] }), false, 'the reviewer was not satisfied');
  assert.equal(ready({ threads: [thread(false, BOT, 'owner')] }), true);
  assert.equal(ready({ threads: [thread(false, 'owner', 'owner')] }), true, 'an agent has only the owner\'s account, as reviewer and as author');
  assert.equal(ready({ threads: [thread(false, 'friend', 'friend')] }), false, 'a reviewer who adds a detail has not been answered');
  assert.equal(ready({ threads: [thread(false, BOT, 'friend')] }), false, 'nor does a second reviewer answer for the author');
  assert.equal(ready({ threads: [thread(false, 'friend', 'friend', 'owner')] }), true);
  assert.equal(ready({ threads: [thread(true, BOT)] }), true);
  assert.deepEqual(reviewState(pull({ threads: [thread(true, BOT), thread(false, BOT)] })).open.map(item => item.where), ['a.js:3']);
});

test('findings written as a comment hold it too, until a later comment answers them', () => {
  const answer = say('owner', 'Review answers\n\n1. Fixed.');
  assert.equal(ready({ comments: [botState('completed', true), botFinding] }), false);
  assert.equal(ready({ comments: [botState('completed', true), answer, botFinding] }), false, 'an earlier answer is about something else');
  assert.equal(ready({ comments: [botState('completed', true), botFinding, { ...answer, ...say('stranger', answer.body) }] }), false);
  assert.equal(ready({ comments: [botState('completed', true), botFinding, answer] }), true);
  assert.equal(ready({ comments: [independent(2)] }), false);
  assert.equal(ready({ comments: [independent(2), answer] }), true);
  assert.equal(ready({ comments: [independent(0)] }), true);
});

test('findings written in the text of a review hold it until they are answered', () => {
  const friend = (state, body = 'This loses the save') => ({ ...review('friend', state, 'COLLABORATOR'), body }), answer = say('owner', 'Review answers\n\n1. Fixed.');
  assert.equal(ready({ reviews: [friend('COMMENTED')] }), false);
  assert.equal(ready({ reviews: [friend('COMMENTED')], comments: [botState('completed'), answer] }), true);
  assert.equal(ready({ reviews: [friend('COMMENTED')], comments: [botState('completed'), { ...answer, createdAt: minutes(50) }] }), false, 'written before the review');
  assert.equal(ready({ reviews: [friend('COMMENTED')], comments: [botState('completed'), { ...answer, author: { login: 'friend' }, authorAssociation: 'COLLABORATOR' }] }), false, 'the reviewer answers nobody');
  assert.equal(ready({ reviews: [friend('APPROVED', 'Looks right')] }), true);
  assert.equal(ready({ reviews: [friend('COMMENTED', '')], comments: [] }), false, 'a reply in a thread is no review');
});

test('only a finished review by somebody who may review counts', () => {
  assert.equal(ready({ comments: [] }), false);
  assert.equal(ready({ comments: [botState('completed')] }), true, 'the automatic reviewer found nothing');
  assert.equal(ready({ comments: [botState('running')] }), false);
  assert.equal(ready({ comments: [independent(0), botState('running')] }), false, 'its findings may still come');
  assert.equal(ready({ comments: [botState('failed', true), say(BOT, 'You have reached your Codex usage limits for code reviews.')] }), false);
  assert.equal(ready({ comments: [independent(0), botState('failed', true)] }), true, 'the usage limit does not hold a reviewed change');
  assert.equal(ready({ comments: [independent(0, 'stranger')] }), false);
  assert.equal(ready({ comments: [say('owner', 'Independent review pending, will post later')] }), false);
  assert.equal(ready({ comments: [], reviews: [review(BOT)] }), true);
  assert.equal(ready({ comments: [], reviews: [review(BOT, 'DISMISSED')] }), false);
  assert.equal(ready({ comments: [], reviews: [review('owner')] }), false, 'the author\'s own replies are no review');
  assert.equal(ready({ comments: [], reviews: [review('stranger', 'APPROVED')] }), false);
  assert.equal(ready({ reviews: [review('friend', 'CHANGES_REQUESTED', 'COLLABORATOR')] }), false);
  assert.equal(ready({ reviews: [review('friend', 'CHANGES_REQUESTED', 'COLLABORATOR'), review('friend', 'APPROVED', 'COLLABORATOR')] }), true);
});

test('it waits for the automatic review to start and to end, but not for one that is stuck', () => {
  const reviewed = [independent(0)], running = since => say(BOT, `${botState('running').body} Running since <relative-time datetime="${minutes(since)}">`);
  assert.equal(ready({ comments: reviewed, opened: 2 }), false, 'just opened: it starts within minutes');
  assert.equal(ready({ comments: reviewed, readied: 2 }), false, 'just marked ready');
  assert.equal(ready({ comments: reviewed, opened: 11 }), true, 'it did not come');
  assert.equal(ready({ comments: reviewed, isDraft: true }), false, 'a draft is never reviewed automatically');
  assert.equal(ready({ comments: [...reviewed, running(5)] }), false);
  assert.equal(ready({ comments: [...reviewed, running(61)] }), true);
  assert.equal(ready({ comments: [running(61)] }), false, 'a stuck run is no review');
});

test('new work after a review needs another; answering it and bringing in main do not', () => {
  assert.deepEqual(reviewState(pull(), AT).since, []);
  assert.deepEqual(reviewState(pull({ commits: SHA }), AT).since, [`${SHA[1].slice(0, 9)} work`]);
  assert.equal(ready({ commits: SHA }), false, 'the review found nothing, so this commit answers nothing');
  assert.equal(ready({ commits: SHA, parents: 2 }), true, 'a merge of main');
  assert.equal(ready({ commits: SHA, comments: [], reviews: [review(BOT)], threads: [thread(false, BOT, 'owner')] }), true, 'the review had findings');
  assert.equal(ready({ commits: SHA, comments: [], reviews: [review('friend', 'APPROVED', 'COLLABORATOR')] }), false, 'an approval without findings');
  assert.equal(ready({ commits: SHA, comments: [botState('completed'), say('owner', `**Independent review of \`${SHA[1].slice(0, 9)}\`: no findings**`)] }), true);
  assert.equal(ready({ commits: SHA.slice(1) }), false, 'the branch was rewritten');
  assert.equal(ready({ comments: [independent(0)], commits: SHA.slice(1) }), false, 'a commit that is not in here');
});

test('it says when it could not read everything', () => {
  assert.equal(reviewState(pull()).truncated, false);
  assert.equal(reviewState({ ...pull(), comments: list([], true) }).truncated, true);
});

test('shared skills have identical files and contents across .agents and .claude', () => {
  const agents = path.join(root, '.agents/skills'), claude = path.join(root, '.claude/skills');
  const folders = dir => readdirSync(dir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
  const copies = new Set(folders(claude));
  const shared = folders(agents).filter(name => copies.has(name));
  // Named, so that deleting or renaming one whole copy fails too.
  for (const name of ['championship-art-production', 'hd2d-cage-world', 'juicy-monster-ui']) assert.ok(shared.includes(name), `${name} is missing on one side`);
  const files = dir => readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile()).map(entry => path.relative(dir, path.join(entry.parentPath, entry.name))).sort();
  // Keep every byte except the CR in CRLF, even for non-UTF-8 references.
  const content = file => readFileSync(file, 'latin1').replaceAll('\r\n', '\n');
  for (const name of shared) {
    const a = path.join(agents, name), b = path.join(claude, name), paths = files(a);
    assert.deepEqual(paths, files(b), `${name} file list`);
    for (const file of paths) assert.equal(content(path.join(a, file)), content(path.join(b, file)), `${name}/${file}`);
  }
});

const GUARD = path.join(root, '.claude/hooks/guard.mjs');
function ask(start, tool_input, hook_event_name = 'PreToolUse') {
  const run = spawnSync(process.execPath, [GUARD], { input: JSON.stringify({ hook_event_name, tool_name: 'Edit', tool_input, cwd: start }), encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: start } });
  assert.equal(run.status, 0, run.stderr);
  const said = run.stdout ? JSON.parse(run.stdout) : null;
  return said?.hookSpecificOutput?.permissionDecision ?? said?.decision ?? 'pass';
}

test('the guard stops a red-line edit and lets a normal one pass, from inside the checkout and from a folder outside it', () => {
  const outside = mkdtempSync(path.join(tmpdir(), 'cp-guard-'));
  try {
    const vfx = path.join(root, 'src/championship/presentation/vfx/sample.js'), css = path.join(root, 'src/championship/app/sample.css');
    for (const start of [root, outside]) {
      assert.equal(ask(start, { file_path: vfx, old_string: 'a();', new_string: 'setTimeout(a, 5);' }), 'deny');
      assert.equal(ask(start, { file_path: vfx, old_string: 'a();', new_string: 'setTimeout(a, 5);' }, 'PostToolUse'), 'block');
      assert.equal(ask(start, { file_path: vfx, old_string: 'a();', new_string: 'b();' }), 'pass');
      assert.equal(ask(start, { file_path: css, old_string: '.a{}', new_string: '.a{backdrop-filter:blur(2px)}' }), 'deny');
      assert.equal(ask(start, { file_path: css, old_string: '.a{}', new_string: '.a{color:red}' }), 'pass');
    }
    assert.equal(ask(path.join(root, 'src/championship/presentation/vfx'), { file_path: 'sample.js', old_string: 'a();', new_string: 'setTimeout(a, 5);' }), 'deny', 'a short path is read from where the session stands');
    // No rules to be found: a guarded path stays shut.
    assert.equal(ask(outside, { file_path: path.join(outside, 'src/championship/presentation/vfx/x.js'), old_string: 'a', new_string: 'b' }), 'deny');
  } finally { rmSync(outside, { recursive: true, force: true }); }
});

test('the shared settings run that guard before and after every edit', () => {
  const { hooks } = JSON.parse(readFileSync(path.join(root, '.claude/settings.json'), 'utf8'));
  for (const event of ['PreToolUse', 'PostToolUse']) {
    const [{ matcher, hooks: [hook] }] = hooks[event];
    for (const tool of ['Write', 'Edit']) assert.ok(matcher.split('|').includes(tool));
    assert.deepEqual([hook.command, hook.args], ['node', ['${CLAUDE_PROJECT_DIR}/.claude/hooks/guard.mjs']]);
  }
});
