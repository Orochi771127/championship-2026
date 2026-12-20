#!/usr/bin/env node
// Is every review comment on a pull request answered, and did anybody review it at all?
//   node scripts/review-gate.mjs <PR number>
// Exit 0: ready. Exit 1: something is open, listed below. Exit 2: GitHub could not be read.
//
// Who counts as a reviewer: the automatic one (REVIEW_BOTS), a collaborator other than the pull request's author, or an
// agent that had not seen the work. That agent has no account of its own, so its result is a comment from the author's
// account that starts with "Independent review of <commit>: <number> findings".
// What counts as answered: a thread that is resolved or where the author had the last word; for findings written as a
// comment or in the text of a review, a later comment that starts with "Review answers" and is not the reviewer's own.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const REVIEW_BOTS = Object.freeze(['chatgpt-codex-connector']);
const INDEPENDENT = /^[\s#*]*independent review of `?([0-9a-f]{7,40})`?\s*:\s*(\d+|no) findings?\b/i;
const ANSWERS = /^[\s#*]*review answers\b/i;
const BOT_FINDING = '<!-- codex-code-review-finding:v1 -->';
const BOT_STATE = /<!-- codex-review-state:v1 (\{.*?\}) -->/s;
const BOT_SINCE = /Running since <relative-time datetime="([^"]+)"/;
const TRUSTED = new Set(['OWNER', 'MEMBER', 'COLLABORATOR']);
const MINUTE = 60000, BOT_STARTS = 10 * MINUTE, BOT_STUCK = 60 * MINUTE;   // measured over 550 pull requests: first word within 7 minutes, longest finished run 56

const loginOf = item => item.author?.login ?? null;
const plain = text => text.replace(/<[^>]*>|!\[[^\]]*\]\([^)]*\)|https?:\/\/\S+/g, '').replace(/[*_`#]/g, '').replace(/\s+/g, ' ').trim().slice(0, 140);

/** pull: the GraphQL pullRequest node (QUERY below). Returns what still stands between it and a merge. */
export function reviewState(pull, now = Date.now()) {
  const author = loginOf(pull), comments = pull.comments.nodes, commits = pull.commits.nodes.map(node => node.commit), open = [], reviewed = [], waiting = [];
  const bot = item => REVIEW_BOTS.includes(loginOf(item)), ours = item => loginOf(item) === author || (TRUSTED.has(item.authorAssociation) && !bot(item));
  const answered = review => comments.some(comment => ours(comment) && loginOf(comment) !== loginOf(review) && ANSWERS.test(comment.body) && Date.parse(comment.createdAt) > Date.parse(review.submittedAt));
  const answeredAfter = at => comments.some((comment, index) => index > at && ours(comment) && ANSWERS.test(comment.body));

  for (const thread of pull.reviewThreads.nodes) {
    const said = thread.comments.nodes;
    if (!said.length || thread.isResolved || (said.length > 1 && loginOf(said.at(-1)) === author)) continue;
    const line = thread.line ?? thread.originalLine;
    open.push({ where: `${thread.path}${line ? `:${line}` : ''}`, text: plain(said[0].body), url: said[0].url });
  }
  comments.forEach((comment, at) => {
    if (bot(comment)) {
      const marker = comment.body.match(BOT_STATE)?.[1];
      if (marker) {
        let run = null; try { run = JSON.parse(marker).code_review; } catch { /* the bot changed its format: not a review we can read */ }
        // A run that hit the usage limit says "failed" and still claims findings: only a completed one is a review.
        if (run?.status === 'completed') reviewed.push({ by: loginOf(comment), commit: run.commit_sha, clean: run.has_any_findings === false });
        else if (run?.status && run.status !== 'failed') {
          // Some runs never finish and say "running" for good: after an hour it is a failed one.
          const since = Date.parse(comment.body.match(BOT_SINCE)?.[1] ?? comment.createdAt);
          if (!(now - since > BOT_STUCK)) waiting.push(`${loginOf(comment)} is still reviewing (${run.status})`);
        }
      }
      if (comment.body.includes(BOT_FINDING) && !answeredAfter(at)) open.push({ where: 'comment', text: plain(comment.body), url: comment.url });
      return;
    }
    // Only for a commit of this pull request, and only from an account that may write here: the repository is public.
    const independent = TRUSTED.has(comment.authorAssociation) && comment.body.match(INDEPENDENT);
    if (!independent || !commits.some(commit => commit.oid.startsWith(independent[1].toLowerCase()))) return;
    const found = Number(independent[2]) || 0;
    reviewed.push({ by: 'an independent reviewer', commit: independent[1].toLowerCase(), clean: found === 0 });
    if (found > 0 && !answeredAfter(at)) open.push({ where: 'independent review', text: `${found} findings without a "Review answers" comment`, url: comment.url });
  });
  const last = new Map();
  for (const review of pull.reviews.nodes) {
    if (loginOf(review) === author || !(bot(review) || ours(review))) continue;
    // The automatic reviewer's text only introduces its threads; a person's may hold the findings themselves.
    const inThreads = pull.reviewThreads.nodes.some(thread => thread.comments.nodes[0]?.pullRequestReview?.id === review.id);
    const inText = review.state === 'COMMENTED' && !bot(review) && Boolean(review.body?.trim());
    if (inText && !answered(review)) open.push({ where: 'review', text: plain(review.body), url: review.url });
    // A reply in a thread also arrives as a review, with no text and no thread of its own: that is not one.
    if (['APPROVED', 'CHANGES_REQUESTED'].includes(review.state) || (review.state === 'COMMENTED' && (bot(review) || inText || inThreads)))
      reviewed.push({ by: loginOf(review), commit: review.commit?.oid ?? null, clean: !inThreads && !inText && review.state !== 'CHANGES_REQUESTED' });
    if (review.state !== 'COMMENTED') last.set(loginOf(review), review);
  }
  for (const review of last.values()) if (review.state === 'CHANGES_REQUESTED') open.push({ where: 'changes requested', text: plain(review.body || `by ${loginOf(review)}`), url: review.url });

  // How far the newest review reaches. Commits that only answer it need no second round. A review that found nothing
  // has nothing to answer, so every commit after it is new work (REVIEW.md); bringing in main is not.
  const reachOf = one => commits.findIndex(commit => one.commit && commit.oid.startsWith(one.commit)), reach = Math.max(-1, ...reviewed.map(reachOf));
  const since = !reviewed.length ? [] : reach < 0 ? null : commits.slice(reach + 1).filter(commit => commit.parents.totalCount < 2).map(commit => `${commit.oid.slice(0, 9)} ${commit.messageHeadline}`);
  const unseen = since === null || (since.length > 0 && reviewed.filter(one => reachOf(one) === reach).every(one => one.clean));

  // The automatic review starts by itself a little after the pull request opens for review, and not on a draft.
  if (pull.isDraft) waiting.push('this is a draft: the automatic review starts when it is marked ready');
  const opened = Math.max(Date.parse(pull.createdAt), ...pull.timelineItems.nodes.map(item => Date.parse(item.createdAt)));
  if (!pull.isDraft && now - opened < BOT_STARTS && !comments.some(bot) && !pull.reviews.nodes.some(bot)) waiting.push('the automatic review may still start: look again 10 minutes after the pull request opened');
  return { open, waiting, unseen, since, reviewers: [...new Set(reviewed.map(one => one.by))], ready: !open.length && !waiting.length && reviewed.length > 0 && !unseen,
    truncated: [pull.reviewThreads, pull.reviews, pull.comments, ...pull.reviewThreads.nodes.map(thread => thread.comments)].some(list => list.pageInfo.hasNextPage) };
}

const PAGE = 'pageInfo{hasNextPage}';
const QUERY = `query($owner:String!,$name:String!,$number:Int!){repository(owner:$owner,name:$name){pullRequest(number:$number){
  author{login} isDraft createdAt timelineItems(last:1,itemTypes:READY_FOR_REVIEW_EVENT){nodes{... on ReadyForReviewEvent{createdAt}}}
  commits(last:100){nodes{commit{oid messageHeadline parents{totalCount}}}}
  reviews(first:100){${PAGE} nodes{id author{login} authorAssociation state body url submittedAt commit{oid}}}
  comments(first:100){${PAGE} nodes{author{login} authorAssociation body url createdAt}}
  reviewThreads(first:100){${PAGE} nodes{isResolved path line originalLine comments(first:50){${PAGE} nodes{author{login} authorAssociation body url pullRequestReview{id}}}}}}}}`;

function main(number) {
  if (!/^\d+$/.test(number ?? '')) { console.error('usage: node scripts/review-gate.mjs <PR number>'); return 2; }
  let pull;
  try {
    const gh = (...args) => JSON.parse(execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 64 << 20 }));
    const { owner, name } = gh('repo', 'view', '--json', 'owner,name');
    pull = gh('api', 'graphql', '-f', `query=${QUERY}`, '-F', `owner=${owner.login}`, '-F', `name=${name}`, '-F', `number=${number}`).data.repository.pullRequest;
  } catch (error) { console.error(`GitHub could not be read: ${String(error.message).split('\n')[0]}`); return 2; }
  const state = reviewState(pull);
  if (state.truncated) { console.error('Too many reviews, comments or threads to read at once: check this pull request by hand.'); return 2; }
  for (const item of state.open) console.log(`UNANSWERED ${item.where}\n  ${item.text}\n  ${item.url}`);
  for (const line of state.waiting) console.log(`WAIT ${line}`);
  if (!state.reviewers.length && !state.waiting.length) console.log('NOT REVIEWED: no finished automatic review and no comment that starts with "Independent review of <commit>: <number> findings".');
  if (state.since === null) console.log('NEW WORK the reviewed commit is no longer part of this pull request: the head needs a review.');
  else if (state.since.length) console.log(`${state.unseen ? 'NEW WORK after a review that found nothing: these commits need a review' : 'NOTE commits after the review. Any that does more than answer it needs a review'}\n  ${state.since.join('\n  ')}`);
  console.log(state.ready ? `READY: reviewed by ${state.reviewers.join(' and ')}, every comment answered.` : 'NOT READY');
  return state.ready ? 0 : 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exitCode = main(process.argv[2]);
