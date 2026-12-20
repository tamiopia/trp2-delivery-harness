# Trace: one change from issue to release

This file follows one change order through every record it made. Each
step names the file or URL where you can check it.

The change is the Halden Trail holiday policy, order
`ord-change-1797748113734`. It ran in the practice world with harness
1.6.0 and GitHub on (run `run-exam`, product `prod-ord-exam-1797748060776`).
It is a practice run, not a graded run. Why a practice run: the graded
Larkspur run used harness 1.5.0, which did not write these links (see the
end of this file).

Ledger: `evidence/practice/ledger-github-trace.jsonl`. Below, "row" means
a line of that file.

## 1. The order arrives (the issue)

- Row `order`, 06:28:33.847Z: `order_id: ord-change-1797748113734`,
  `order_kind: change`, `run_id: run-exam`.
- The change text: "Our holiday returns policy starts now. Orders delivered
  from November 15 to December 31 get 45 days for a full refund; … the
  approval limit drops to $150."

## 2. Mold: values learned from the change, with a reason for each

- Row `discovery_policy`, 06:28:33.864Z:
  `holiday_limit_cents 15000, holiday_refund_window_days 45, holiday_credit_bonus_pct 10, late_credit_pct 10, holiday_from 11-15, holiday_to 12-31`.
- Row `mold_kind`: `known_client: true, rules: 12`. Halden is a known
  client, so the R1–R12 rules stay and only these values change.
- `mold.json` in the app commit (step 4) has one `decisions` entry for
  each value. Each entry names the source and quotes the sentence:

| Key | Value | Source | Quoted sentence |
|---|---|---|---|
| `holiday_limit_cents` | 15000 | change order | "And finance wants to see more of the refunds: the approval limit drops to $150." |
| `holiday_refund_window_days` | 45 | change order | "Orders delivered from November 15 to December 31 get 45 days for a full refund; other orders keep 30." |
| `holiday_credit_bonus_pct` | 10 | change order | "Store credit for late returns gets a 10% bonus on the credit amount, after the label fee." |

  The values that did not change are listed as `published default`. Each
  has the reason "known client: nobody stated a different value, so the
  published policy applies".

## 3. Build and gate

- Row `stage` `build`: 31 ms, route `rules template (R1-R12)`, 0 model calls.
- Three rows `check`, examiner `harness/smoke.mjs`, brain `rules-template`:
  "in-window refund is price minus $8 label" ok; "final sale declines at $0" ok;
  "over-limit money defers with no money call" ok.
- Row `checks`: `total 3, passed 3, failed []`.

## 4. Issue, commit, push

- Issue: https://github.com/tamiopia/client-prod-ord-exam-1797748060776/issues/2
  "Change 1.1.0: ord-change-1797748113734". The body has the order, the run,
  the request text and "Gate: 3/3 checks passed".
- Commit `943794b42599fc0c598c790ee9f889160835f037`:
  `change: Halden Trail Run 1.1.0` / `Order: ord-change-1797748113734` /
  `Run: run-exam` / `Closes #2`.
- GitHub closed issue #2 by that commit at 06:28:51Z (issue events API).
- Row `build`, 06:28:50.682Z: `product_commit 943794b4…`,
  `issue_url …/issues/2`, `pushed true`.
- Row `stage` `publish`: 16,771 ms, route `github`.

## 5. Release

- `report_change_live` was called with `version 1.1.0` and `commit_sha 943794b4…`
  (row `stage` `deploy`, route `report_change_live`, 6 ms).
- Row `release`, 06:28:50.689Z: `version 1.1.0`, `from_version 1.0.0`,
  `change true`, `repo_url https://github.com/tamiopia/client-prod-ord-exam-1797748060776`,
  `commit_sha 943794b42599fc0c598c790ee9f889160835f037`, `issue_url …/issues/2`,
  `gate {total 3, passed 3, failed []}`, `harness_commit 9e77ad22…`.
- Row `order_cost`: 16,835 ms in total, 0 model calls. The five stage rows
  add up to this (`npm run ledger:report -- evidence/practice/ledger-github-trace.jsonl`).

So the issue, the commit, the build row and the release row all name the
same commit `943794b`. The commit closes the issue that names the order and the run.

## The same trace in the graded run (harness 1.5.0)

The graded change `larkspur-change-1` can be followed in
`evidence/real-run/ledger.jsonl`: row `order` 05:00:32 → `discovery_policy`
(learned `change_cutoff_time: Tuesday 12:00`) → `model_rejected` 05:01:24 →
`checks` 11/11 → `build` 05:01:42 → `release` 05:01:42. The chain breaks
in two places, and 1.6.0 fixes both:

1. There was no GitHub issue. The order existed only in Sim Hours.
2. The commit in the `build` row (`e3241081`) is not on GitHub. The pushed
   commit is `794e5931`, and the `release` row names the harness commit.
   `RELEASES.md` matches them by time and message.
