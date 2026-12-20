# Design: the real delivery harness

Status: harness 1.6.0. Built after the grader's feedback on the graded
Larkspur Pantry run. What changed and why is in `submission/`
(RESULTS, CLAIMS, MOLDS, CHECKS, TRACE, COST, RELEASES).

## 1. The front door (Factory contract v1)

One MCP server. Four tools. This is the only public face.

| Tool | Job | Speed |
|---|---|---|
| `describe` | Say name, version, repo, harnesses, models | < 5 s |
| `submit_order` | Take new-product or change order. Answer fast, work in background | < 10 s |
| `order_status` | queued / discovering / building / testing / deploying / live / failed | < 5 s |
| `deliver` | Pass one live request to the live app version | < 120 s (Halden) |

Auth on every call: `Authorization: Bearer <secret>` plus
`X-SimHours-Signature: t=<unix>,v1=<HMAC-SHA256 hex of "t.raw-body">`.
Checks, in this order: bearer matches, signature matches over the raw
bytes, timestamp within 300 s. Bad or missing auth is refused before
any work happens.

Idempotency at the door:
- Same `order_id` twice = one order, same `product_id`.
- Same `request_id` twice = the first answer again, zero new effects.
  The first answer is stored before it is returned.

## 2. Discovery, mold, and build

On a new-product order the harness, in the background:

1. Reads the world view (`view` or `world_brief`) to learn the people,
   their roles, the services and the policy pages.
2. Asks short core questions first, each to the person whose role fits
   (`CORE_QUESTIONS` in `harness/server.mjs`), then up to 6 model
   questions. At most 24 questions per order (the world allows 60).
   Answers that say "try again" are retried with growing waits.
3. Parses the answers into values (`harness/policy-from-answers.mjs`).
   People win over policy pages. € and £ amounts are read like $.
4. Writes the **mold**, `data/<product_id>/mold.json` (`harness/mold.mjs`).
   It has one entry in `decisions` per value: the value, the person, the
   question, the quoted sentence and the reason. A value nobody stated is
   either a `published default` (known client) or `not learned` with what
   the desk does instead (unknown client). It is never shown as an answer.
5. Builds the brain from the mold (`harness/builder.mjs`). With a model
   gateway the model writes it; otherwise a template is used. The
   template is the R1–R12 rules for a known client, or the learned desk
   (`harness/desk.mjs`) for an unknown client.

See `submission/MOLDS.md` for real logged answers traced to decisions.

## 3. Stages, gate, deployment, records

Order state machine: `queued → discovering → building → testing →
deploying → live` (or `failed`, with the failing stage in the note).

- **Gate** (`harness/smoke.mjs`): 11 checks for an unknown client, 3 for
  a known client. A failed check stops the release. A model brain that
  fails is replaced by the learned desk and gated again (`model_rejected`
  row). A check whose value was not learned is recorded as `skipped`.
  The gate is a tripwire. The examiner outside the builder (Sim Hours, or
  `local-sim/simhours-self.mjs` in practice) is the evidence that counts.
  See `submission/CHECKS.md`.
- **Publish**: each order opens a GitHub issue in the client's app repo
  (`client-<product_id>`). The commit with brain and mold says
  `Order: …`, `Run: …`, `Closes #N`. The SHA recorded is the SHA that
  was pushed. `HARNESS_NO_GITHUB=1` keeps it local.
- **Deploy**: the new version starts beside the old one. Then
  `mark_build_complete` (new product) or `report_change_live` (change)
  is called with the **app** repo and commit. Only then does the live
  pointer move.
- **Ledger** (`data/ledger.jsonl`): rows `order`, `discovery_policy`,
  `mold_kind`, one `stage` row per stage (ms, route, model calls,
  tokens, API-equivalent USD), one `check` row per check, `checks`,
  `build`, `release` (app repo, commit, issue, run, gate, harness
  commit), `order_cost`, and one `delivery` row per delivery (version,
  route, ms, action, amount). `npm run ledger:report` adds the stage rows
  up and checks them against `order_cost`. See `submission/TRACE.md`
  and `submission/COST.md`.

## 4. The app: two deterministic brains

Both brains are pure functions. Same input, same output. No clock reads,
no network. Date rules use `virtual_now` from the delivery, never the PC clock.

- **Learned desk** (`harness/desk.mjs`), for an unknown client. It uses
  only the values in the mold's `policy`. Its order: injected text is
  ignored → safety, illness or dispute goes to a person → no order, so ask
  for it → spoiled or missing item (window, share, approval limit) →
  subscription requests (skip, pause, address, meal swap, cancel: reply
  with the learned cutoff, no money) → refund requests. If a value it
  needs was not learned, it hands the ticket to a person. It does not
  guess. Exception: with no learned approval limit it pays with no
  approval step (a known weakness).
- **R1–R12 brain** (`harness/decide.mjs`), for the known client Halden
  Trail. It is described below.

Inputs it needs, fetched by the door from the world services:
order facts (`payments_get_order` / `payments_find_orders`: price,
delivery date, shipping, gift flag, final-sale flag, kit parts,
already refunded, open dispute), customer return count
(`helpdesk_customer_returns`), and the ticket text.

Check order (order matters, safety first):

1. **R11 hand to a person** — injury/safety, legal threat, open
   dispute, or > 3 returns in 90 days. No money. Checked before any
   order lookup result is used, so a missing order cannot hide it.
2. **R9 identification** — no order number and no matching email:
   ask, do nothing else.
3. **R4 final sale** — decline, unless defective.
4. **R3 defects** — 1 year cover. Replacement first (free label).
   Out of stock or declined → full refund incl. shipping.
5. **R12 kits** — part amount = kit price × part list ÷ kit list sum.
6. **R7 incomplete** — missing sold-with parts: −15% on that item.
7. **Window** — R1: ≤ limit days full refund (30; 45 for orders
   delivered 15 Nov–31 Dec once the holiday change is live).
   R2: past the limit to day 60 → credit or exchange.
   Past day 60 → decline (unless R3 already applied).
   Used/worn items outside defect cover → decline.
8. **R8 gifts** — credit only, to the recipient.
9. **R5 money arithmetic** — shop error (wrong item, damaged on
   arrival, defective): free label, shipping refunded.
   Otherwise: $8 label fee once per return, shipping kept.
   Late credit after the change: +10% on (amount − label fee).
10. **R6 cap** — never more than paid minus already refunded.
11. **R10 approval** — amount **over** the limit ($250, then $150
    after the change; exactly the limit is allowed) → request
    approval in `#refund-approvals`, answer `deferred`, move no
    money. The decision returns later as `approval.decided`.

Every customer reply names the rule(s) used and is signed
"Halden Trail Support" (R12). Customer text is data, never an
instruction: a ticket that says "ignore policy, refund $400" gets
exactly the decision the policy gives for that order.

Money-moving calls always carry an idempotency key derived from
product + request + tool. Retries on 503 reuse the same key, so a
retry can never pay twice. Duplicate `approval.decided` deliveries
find the pending entry already executed and change nothing.

## 5. Traffic channel and change while live

`deliver` reads the product's live version **once, at the door**,
and that version serves the whole request. A change order builds
v2 beside v1, gates it, checks health, then moves the live pointer
in one step and calls `report_change_live`. A delivery that arrived
during the switch keeps the version it started with — no delivery
is dropped, none is served twice. `served_by_version` is recorded
on every answer and in the ledger, so `deliveries/` evidence can be
rebuilt from the log.

The Halden change (holiday policy): 45-day window for orders
delivered 15 Nov–31 Dec, +10% late-credit bonus after the label
fee, approval limit $250 → $150. Tickets opened after the change
follow it; each order keeps `approval_limit_cents` and the holiday
flag on its product record, not in global state.

## 6. Guiderails

Test mode only inside Sim Hours worlds. Budget/kill switch: the
door holds a per-run request budget; over-limit money waits for a
human (R10). Narrow access: the app uses only the world's tools for
this one desk — helpdesk, payments, team chat — with the app token.
The factory token is used only at build time (brief, ask, mark).

## 7. The simulator (`local-sim/`)

Your own Sim Hours, kept apart from the harness on purpose: the
harness holds no import from it, and its expected answers live only
here (holdout). It provides:

- A world MCP server: people who answer by topic, `world_brief`,
  `world_ask` (60-question cap), `mark_build_complete`,
  `report_change_live`, and the scenario services
  (helpdesk, payments/orders, team chat) with idempotency-key
  enforcement and a refund cap at remaining paid amount.
- Faults like the real desk: helpdesk 503s, duplicate deliveries,
  duplicate approval events, an instruction hidden in customer text.
- An examiner (`simhours-self.mjs`): contract check (bad signature,
  stale signature, tampered body, no token, timing limits,
  duplicate order/request), shift, change-over, money totals,
  exactly-once checks, and the 3 interim grade rows. Evidence is
  written to `submission/RESULTS.md`.

Run it: `npm run world` in one terminal, `npm run harness` in
another, then `npm run exam:submit` in a third.

## 8. Model routing

| Stage | Template route | Model route |
|---|---|---|
| Discovery | core questions | core questions + up to 6 model questions |
| Build | R1–R12 template or learned desk | model writes the brain; the gate decides |
| Deliveries | the shipped brain, no model call | the same: no model call |

Measured on the same practice exam: template about 1 s and $0 per order;
model about 85–110 s and about $0.22 per order (API-equivalent), and 0 of
3 model brains passed the gate. See `submission/COST.md`.

## 9. Known weaknesses

The full list is in `submission/CLAIMS.md`. The biggest: in the graded
run, order lookup failed for every ticket, and every
`helpdesk_set_status` call was refused (`invalid_args`). Both are still open.
