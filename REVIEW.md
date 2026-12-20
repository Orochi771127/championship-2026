# Reviewing a pull request here

For every reviewer, human or agent. One round: report once, the author answers each point, done.

1. **Start from the worst thing that could happen to a player**: lost progress, a stuck screen, something spent or given twice, a fight or timer that never ends, wrong text in a language the author does not read. Then look at the code that could cause it.
2. **Evidence or it is not a finding**: file and line, the exact state or input that triggers it, and what goes wrong. Say whether you ran it or only read it.
3. **Check the tests, not just that they pass**: would this test fail without the change?
4. **At most five minor points**, in one list at the end. No style remarks that a tool already checks.
5. **Nothing serious found is a valid result.** Say what you checked.

Rules that decide a finding: `AGENTS.md`. Publishing lists, test registration and byte hashes are checked by CI.

## Posting it

- The automatic reviewer (Codex) posts by itself. It starts within minutes after a pull request opens or a draft is marked ready. A run that failed, hit its usage limit or hangs for an hour is no review.
- An agent that reviews has no account of its own. Its result is one pull request comment that starts with `Independent review of <commit>: <number> findings`, with the commit that was read.
- The author answers every point with a fix or a reason: in the thread, or, for findings written as a comment or in the text of a review, in a later comment that starts with `Review answers`.
- Commits that only answer the review need no second round. New work does, and after a review that found nothing every commit is new work.

Then `node scripts/review-gate.mjs <PR number>` must say READY.
