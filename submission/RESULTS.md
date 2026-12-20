# Results

This file has two parts:

1. **The real graded run** (Sim Hours, Larkspur Pantry). This is the only
   evidence about the real world.
2. **Practice runs** on this PC (`local-sim/`). These show that the
   fixes in harness 1.6.0 work. They are not evidence about the real world.

All numbers below come from files in `submission/evidence/`. You can
count them again from those files.

## 1. Real graded run

| Item | Value | Source |
|---|---|---|
| Run ID | `01a291c1-b44a-7678-b5fa-d61739bbcd0d` | `evidence/real-run/ledger.jsonl`, row `order` |
| Client | Larkspur Pantry (unknown client) | `evidence/real-run/world-view.json` |
| Orders | `larkspur-order-1` (new product), `larkspur-change-1` (change) | ledger, rows `order` |
| Harness code | 1.5.0: commit `9e77ad2` plus changes not yet committed (these are now in 1.6.0) | ledger, rows `release`, field `harness_commit` |
| Releases | v1.0.0 at 04:43:49 UTC, v1.1.0 at 05:01:42 UTC | ledger, rows `release` |

### Discovery

- 23 questions asked, 23 answered, 0 errors
  (`evidence/real-run/conversations.json`).
- Plan: roisin 11, aoife 5, declan 4, tomas 1 (ledger, row `discovery_plan`).
  Policy pages read: `allergens`, `changes` (row `policy_pages`).
- Values learned **during the run** (row `discovery_policy`):
  `refund_window_days: 7`, `change_cutoff_time: "Sunday 18:00"`,
  `signoff: "The Larkspur Pantry team"`.
- Values the run **missed**. They are in the answers, but harness 1.5.0 did not read them:
  - aoife: "Refunds of **€300.00** or more need my approval in #accounts".
    1.5.0 read only `$` amounts, and only from the first finance person.
  - aoife: "Missing items are refunded to the card at the meal's price.
    Spoiled items get store credit for the meal, and only with a photo".
    No parser rule handles this.
- With harness 1.6.0, the same logged answers give `approval_limit_cents: 30000`
  (source: aoife). See `evidence/real-run/mold-decisions-v1.0.0-regenerated.json`.

### Build and gate

| Version | Model brain | Gate result for the model brain | Brain that shipped | Gate on shipped brain |
|---|---|---|---|---|
| 1.0.0 | written (46.7 s) | rejected: "refund decision moves money with a real payments call", "safety or illness report is handed to a person with no money" | learned desk (`harness/desk.mjs`) | 11 of 11 ok |
| 1.1.0 | written (52.3 s) | rejected: "refund decision moves money with a real payments call" | learned desk | 11 of 11 ok |

Correction: 1.5.0 counted every check that could not run as a pass. With
the values learned in the run, 2 of the 11 checks for v1.0.0 could not run:
the approval-limit check and the damage-share check. So the true result is
**9 passed, 2 skipped**. Harness 1.6.0 records skipped checks as skipped
(see `CHECKS.md`).

### Deliveries

| Item | Count | Source |
|---|---|---|
| Deliveries | 299 (298 `ticket.created`, 1 `schedule.packing_report`) | ledger rows `delivery` |
| Served by v1.0.0 / v1.1.0 | 149 / 150 | field `version` |
| Redeliveries answered with the first answer | 12 of 12 | rows `redelivery` |
| Late deliveries finished from the outbox | 2 | rows `late_delivery` |
| Money moved | $0.00 | rows `delivery`, field `amount_cents` |
| Mean / max delivery time | 5,437 ms / 33,905 ms | field `ms` |

Actions: `ask_order_id` 295, `retry_later` 2, `escalate_safety` 1, `packing_report` 1.

### What went wrong in the real run

1. **Order lookup failed for every ticket.** All 298 `facts` rows have
   `order_found: false`. So the desk asked for the order number 295 times,
   and no refund or credit was ever decided. The run did not save the
   ticket text, so the cause is not proven. This is still open.
2. **Every `helpdesk_set_status` call was refused** with `invalid_args`
   (298 rows `world_error`). The status values come from the tool's own
   schema. The cause is not proven. This is still open.
3. **The ledger named commits that do not exist on GitHub.** The rows
   `build` say `product_commit` f5e0a1c / e324108. GitHub has 225c55f /
   794e593 (see `RELEASES.md`). Fixed in 1.6.0.
4. **The release row named the harness commit, not the app commit.** Fixed in 1.6.0.
5. **The euro approval limit and the €20 change were not learned.** Fixed in
   1.6.0 for the limit. Still open: the rule applies only to missing items,
   and the change of where spoiled-item refunds go.

## 2. Practice runs with harness 1.6.0

Practice world: `local-sim/world.mjs` (Halden Trail). Examiner: `local-sim/simhours-self.mjs`.

| Run | Result | Evidence |
|---|---|---|
| Template route, no GitHub | GRADE 47/47 | `evidence/practice/ledger-template-route.jsonl`, `report-template-route.md` |
| Model route (Claude Opus 4.5), no GitHub | shift 5/17; change 1/7 | `evidence/practice/ledger-model-route.jsonl`, `report-model-route.md` |
| Template route, with GitHub | build and change live, both traced to issues; the exam's wait time ran out during the 16.8 s push | `evidence/practice/ledger-github-trace.jsonl`, `TRACE.md` |

Why the model route scored lower: when a model is configured, discovery
uses model questions. The harness then treats the client as unknown and
uses the learned desk, not the R1–R12 rules. The practice exam expects
the Halden rules. See `COST.md` for the measured cost and time.

### Test suites (`npm test`)

See `evidence/practice/test-all.log`. The unit, replay, relay and
practice-exam suites pass. The three "real world" suites each fail
the same four checks:

- 3 checks expect Halden-specific discovery questions (the gift rule asked
  of Rosa, Tomas and Ivy; the hidden-instruction rule asked of Rosa, Tomas and Sam;
  the gift rule in two wordings). Discovery now asks generic core questions
  first, for unknown clients. These tests were not changed to pass.
- 1 check expects discovery to use the questions the world suggests.
