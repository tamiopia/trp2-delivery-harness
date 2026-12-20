# Claims

Rules for this file:

- Every claim names the files that back it. Every named file is in this repo.
- Each claim says whether it was shown in the **real graded run**
  (Sim Hours, Larkspur Pantry, run `01a291c1-b44a-7678-b5fa-d61739bbcd0d`)
  or only in **practice** (`local-sim/`, on this PC).
- Weaknesses are listed in the claims and again at the end.
- Numbers match `RESULTS.md`. If they do not match, `RESULTS.md` and the
  ledgers are right.

## What we claim

| # | Claim | Shown in | Backed by | Limits |
|---|---|---|---|---|
| 1 | The front door follows Factory contract v1: it refuses a bad signature or a missing token, answers within the time limits, and the same order or request twice gives one result. | Practice; the real run reached `live` twice through the relay | `harness/server.mjs`, `harness/sign.mjs`, `evidence/practice/test-all.log` (practice exam 47/47), `evidence/real-run/ledger.jsonl` (two `release` rows) | The real contract-check report is not in this repo. |
| 2 | Discovery asked the client's people and logged every answer. | Real | `evidence/real-run/conversations.json` (23 questions, 0 errors), ledger rows `discovery_plan`, `discovery` | The people pick facts by word overlap, so many answers do not answer the question asked (`MOLDS.md`). |
| 3 | Each mold value is linked to a logged answer: the person, the question, the quoted sentence and the reason. Values not learned are recorded with what the desk does instead. | Practice (live); real (rebuilt from the logged answers) | `harness/mold.mjs`, `MOLDS.md`, `evidence/real-run/mold-decisions-v1.0.0-regenerated.json`, `evidence/practice/mold-template-route-exam.json` | The real run used 1.5.0, which stored no decisions; the real-run decisions were rebuilt afterwards by 1.6.0. |
| 4 | An unknown client gets only learned values. No number is guessed. | Real | `harness/server.mjs` (`base_policy` for unknown clients), ledger row `discovery_policy` (3 values, no defaults), `evidence/real-run/mold-v1.1.0-as-stored.json` | When no approval limit is learned, the learned desk pays without an approval step. |
| 5 | A model brain ships only if it passes the gate. Otherwise the learned desk is built from the same mold, gated, and shipped. | Real and practice | ledger rows `model_rejected` and `checks` at 04:43:30 and 05:01:24; `evidence/practice/ledger-model-route.jsonl` (3 of 3 rejected) | No model brain has passed the gate in any recorded run. |
| 6 | Each check writes a ledger row (name, brain, examiner, ok, skipped). A check that needs a value that was not learned is recorded as skipped, not passed. | Practice | `harness/smoke.mjs`, `harness/server.mjs`, `CHECKS.md`, `evidence/practice/ledger-*.jsonl` | The real run (1.5.0) reported 11/11; the true result was 9 passed and 2 skipped. The Halden gate covers 4 of the 12 rules. |
| 7 | One change can be traced from issue to run to release: the GitHub issue, the commit that closes it (with order and run), the `build` row, and the `release` row all name the same commit. | Practice | `TRACE.md`, `evidence/practice/ledger-github-trace.jsonl`, https://github.com/tamiopia/client-prod-ord-exam-1797748060776 (issues #1, #2) | In the real run the chain was broken: no issue, and the ledger had commit SHAs that are not on GitHub (`RELEASES.md` matches them by time). |
| 8 | Each client app is pushed to its own GitHub repo, and a change adds a new commit to the same repo. | Real | https://github.com/tamiopia/client-prod-larkspur-order-1, `evidence/real-run/client-repo-commits.txt` | – |
| 9 | Time and model cost are recorded per stage and per order, and the stage rows add up to the order total. | Practice | `harness/model.mjs`, `tools/ledger-report.mjs`, `COST.md`, `evidence/practice/report-*.md` ("do not add up: 0") | The real run (1.5.0) had no stage rows or token counts; `COST.md` rebuilds its times and marks its cost as an estimate. |
| 10 | Routing change, measured: the model route costs about $0.22 and about 85–110 s per order. The template route costs $0 and 0.5–1.5 s. | Practice | `COST.md`, `evidence/practice/report-template-route.md`, `evidence/practice/report-model-route.md` | Cost is API-equivalent; on the subscription the real extra cost is $0. |
| 11 | A change goes live beside the old version. The live pointer moves in one step after `report_change_live`, and each delivery records the version that served it. | Real | ledger: 149 deliveries on 1.0.0, then 150 on 1.1.0, release 1.1.0 at 05:01:42 | – |
| 12 | A repeated delivery returns the first answer and has no new effect. | Real | ledger: 12 rows `redelivery`, all with the same action as the first | No real delivery moved money, so exactly-once **payment** was shown only in practice (`evidence/practice/test-all.log`). |

## What we do not claim

- We do not claim the real run handled tickets correctly. All 298 tickets
  failed the order lookup and got "please send your order number". No money
  moved. The cause is not proven.
- We do not claim the helpdesk status updates worked. All 298
  `helpdesk_set_status` calls were refused with `invalid_args`.
- We do not claim the Larkspur rules are complete. Missed: the euro approval
  limit (fixed in 1.6.0, not used in the real run), per-day cutoffs, the
  rule for spoiled items (credit, photo needed), and the €20 limit for
  missing items only.
- We do not claim the practice numbers say anything about the real world.

## Known weaknesses (all of them)

1. Order lookup failed for every real ticket (open).
2. `helpdesk_set_status` was refused for every real ticket (open).
3. When no approval limit is learned, the learned desk pays without
   approval (open; the mold says so in `decisions`).
4. One cutoff time for all delivery days (open).
5. Rules that are not numbers (photo needed for spoiled items, refund to
   card or credit) are not parsed (open).
6. The Halden gate covers 4 of 12 rules. The Larkspur gate does not cover
   the photo rule, the packing report or the sign-off (open).
7. The model route turns a known client into an unknown one, and no model
   brain has passed the gate (open; the gate stops the damage).
8. The three "real world" test suites fail 4 discovery-wording checks
   that expect Halden-specific questions (open; the tests were not
   changed to pass).
9. Publishing to GitHub takes 15–17 s, which is longer than the practice
   exam waits (practice only; the real build budget is minutes).
10. Fixed in 1.6.0 but **not yet shown in a graded run**: app commit in the
    release row, a GitHub issue per order, ledger SHA = pushed SHA,
    decisions in the mold, stage and cost rows, skipped checks, euro
    amounts, and per-order cost scope.
