# Discovery and molds

## How a logged answer becomes a mold decision

1. **Discovery** (`harness/server.mjs`) reads the world view and asks short
   core questions first, each to the person whose role fits it. Then it
   asks up to 6 model questions. Every question and answer is saved to
   `data/<product>-conversations.json`. Policy pages read with
   `policy_read` are saved with the person `policy`.
2. **Parse** (`harness/policy-from-answers.mjs`) turns answers into values
   such as `approval_limit_cents` or `change_cutoff_time`. The people's
   answers win over policy pages. € and £ amounts are read like $.
3. **Mold** (`harness/mold.mjs`) writes `data/<product>/mold.json`. In it,
   `decisions` has one entry for each value:
   - `learned`: the value, the person, the question, the **exact sentence**
     quoted from the answer, and the reason.
   - `published default` (known client only): no one stated a different
     value, so the published policy applies.
   - `carried from earlier version` (change order): kept from the live version.
   - `not learned` (unknown client): no value is guessed. The entry says
     what the desk does instead (for example, "a missing-item claim is
     handed to a person").
4. **Build** reads the mold. The learned desk uses only `policy` values.
   A missing value makes the desk hand the ticket to a person, except for
   the approval limit (see "Known weaknesses").
5. The mold is committed to the client's app repo with the brain, so each
   release keeps the mold it was built from.

## The real Larkspur run: logged answers → decisions

Source answers: `evidence/real-run/conversations.json` (run
`01a291c1-b44a-7678-b5fa-d61739bbcd0d`). The decisions below come from
`evidence/real-run/mold-decisions-v1.0.0-regenerated.json`. That file was
**rebuilt by harness 1.6.0 from these logged answers**, because 1.5.0
stored no decisions. The last column shows what the run itself used (row
`discovery_policy` in `evidence/real-run/ledger.jsonl`).

| Value | Decision | Logged conversation (index, person, question) | Quoted sentence | In the run (1.5.0) |
|---|---|---|---|---|
| `approval_limit_cents` | 30000 | #7 aoife, "What if an approval decision arrives twice?" | "Refunds of €300.00 or more need my approval in #accounts before money moves." | **missed** (only $ read; only the first finance person read) |
| `refund_window_days` | 7 | #22 policy page `changes` | "Missing or damaged items are refunded to your card; contact us within 7 days." | 7 |
| `change_cutoff_time` | Sunday 18:00 | #1 declan, "When is the weekly packing report due, and to which channel?" (the same answer came again at #6, #9 and #14) | "Each delivery day has a packing cutoff in Irish time: Tuesday boxes close Sunday 18:00, …" | Sunday 18:00 |
| `signoff` | The Larkspur Pantry team | #16 roisin, "What is the reply sign-off phrase?" | "Sign replies 'The Larkspur Pantry team' and keep them short and warm." | same |
| `damage_refund_pct` | not learned → missing-item claims go to a person | – | – | not learned |
| `change_mind_window_days` | not learned → change-of-mind refunds go to a person | – | – | not learned |

Notes that matter for trust:

- The people in this world pick a fact by word overlap with the question.
  So the approval rule came back as the answer to a question about
  duplicate approvals. This is why the mold records the question **and**
  the quoted sentence: a reader can see that the value comes from the
  sentence, not from the question.
- The 7-day window comes from a policy page dated 2025-09-14. Declan says
  a different line on the same page ("48 hours") is out of date. No person
  confirmed the 7 days. The mold marks the policy page as the source, so
  this risk can be seen.
- `change_cutoff_time` keeps one time, but Larkspur has one cutoff per
  delivery day (Tuesday → Sunday 18:00, Thursday → Tuesday 18:00,
  Saturday → Thursday 18:00). The mold has only the first one. This is
  still open.
- aoife said: "Missing items are refunded to the card at the meal's price.
  Spoiled items get store credit for the meal, and only with a photo."
  This is a rule, not a number. The parser has no field for it, so it is
  not in `policy`. It is only in `research`, where the model builder can
  read it. This is still open.

## The Larkspur change order → decisions

Change text (from `evidence/real-run/mold-v1.1.0-as-stored.json`):
"Two changes from now: refunds for missing items over €20 need Aoife's
approval in #accounts (no approval was needed below €300 before), and
spoiled items with a photo are refunded to the card instead of credited.
Thursday's packing cutoff moves to Tuesday 12:00."

`evidence/real-run/mold-decisions-v1.1.0-regenerated.json`:

| Value | Decision | Quoted sentence | In the run (1.5.0) |
|---|---|---|---|
| `approval_limit_cents` | 2000 | "Two changes from now: refunds for missing items over €20 need Aoife's approval …" | **missed** |
| `change_cutoff_time` | Tuesday 12:00 | "Thursday's packing cutoff moves to Tuesday 12:00." | Tuesday 12:00 |
| `refund_window_days`, `signoff` | carried from earlier version | – | same |

Still open: €20 applies only to missing items, but the mold applies it
to all refunds. "Tuesday 12:00" is for Thursday boxes only, but the mold
uses it for every change. The change from credit to card for spoiled
items is not captured.

## A known client (Halden Trail, practice)

`evidence/practice/mold-template-route-exam.json` shows the same
decision format for a known client: learned values with quoted sentences
from tomas, and the other values as `published default`. `TRACE.md`
shows the change-order decisions for this client, committed in the app repo.
