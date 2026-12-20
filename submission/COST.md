# Time and cost

## How the harness records it (1.6.0)

- `harness/model.mjs` counts every model call: calls, failed calls, input
  tokens, output tokens and ms. The counts are kept per order
  (`AsyncLocalStorage`), so two orders that build at the same time do not
  count each other's calls.
- `harness/server.mjs` writes one ledger row `stage` for each of
  `discovery`, `build`, `checks`, `publish` and `deploy`. Each row has `ms`,
  `route`, and `model {calls, input_tokens, output_tokens, ms, usd_api_equivalent}`.
  After the stages it writes one row `order_cost` with the order totals.
- Each `delivery` row has `ms`, `version`, `route` (which brain answered)
  and `model_calls: 0`. Deliveries never call a model.
- `tools/ledger-report.mjs` prints the stage rows, adds them up, and
  checks the sums against `order_cost`. It exits with code 1 if any order
  does not add up.
- Price: USD per million tokens, input $5 and output $25 (change it with
  `HARNESS_PRICE_IN` / `HARNESS_PRICE_OUT`). The model runs on a Claude
  subscription (OAuth), so the real extra cost is $0. The ledger records
  the cost the same tokens would have on the API.

## One routing change, measured

The same practice exam (Halden Trail world, 3 orders: contract check, new product, change) was run twice with harness 1.6.0. The only difference: whether a model gateway was configured.

| | Template route (no model) | Model route (Claude Opus 4.5) |
|---|---|---|
| Discovery | core questions only, 0.1–0.3 s | core + model questions, 11.0 s, 1 call |
| Build, new product | 10–16 ms | 96.7–98.5 s, 1 call, ~6.5–6.8k in / 7.1k out tokens |
| Build, change | 10 ms | 85.3 s, 1 call, 6.4k in / 8.0k out tokens |
| Model brain kept after the gate | not used | 0 of 3 (all 3 rejected, learned desk shipped) |
| Order total, new product | 1.2–1.5 s, $0 | 108.5–110.2 s, $0.223–$0.225 |
| Order total, change | 0.5–0.8 s, $0 | 85.9 s, $0.231 |
| Delivery time (mean) | 14–17 ms | 20 ms |
| Practice exam | 47/47 | shift 5/17, change 1/7 |

Sources: `evidence/practice/report-template-route.md`,
`evidence/practice/report-model-route.md`, and the ledgers next to them.
Every order total in both reports adds up from its stage rows ("Order
totals that do not add up: 0").

What this shows:

- The model route makes each order about 70–100 times slower and costs
  about $0.22 per order. In these runs the gate rejected every model
  brain, so the build time gave nothing back.
- The model route also changes which rules are used. Model discovery marks
  the client as unknown, so the learned desk answers instead of the R1–R12
  rules. That is why the practice score drops.
- Decision kept: the gate stays the judge. A model brain ships only if it
  passes every check; otherwise the learned desk ships. Deliveries always
  use a brain that makes no model calls, so the cost per delivery is $0.

## The real graded run (harness 1.5.0)

Harness 1.5.0 did not write `stage` rows and did not log tokens. The
figures below are rebuilt from the timestamps in
`evidence/real-run/ledger.jsonl` and from the model log lines of that window.

| Order | Stage | From → to (UTC) | Time | Model calls |
|---|---|---|---|---|
| larkspur-order-1 | discovery | 04:42:02.4 → 04:42:44.2 | 41.8 s | 1 (7.6 s) |
| | build (model brain) | 04:42:44.2 → 04:43:30.9 | 46.7 s | 1 (46.7 s) |
| | checks + learned-desk rebuild | 04:43:30.9 | < 0.1 s | 0 |
| | publish | 04:43:30.9 → 04:43:45.7 | 14.8 s | 0 |
| | deploy | 04:43:45.7 → 04:43:49.2 | 3.5 s | 0 |
| | **total** | | **106.8 s** | **2** |
| larkspur-change-1 | discovery | 05:00:32.2 → 05:00:32.3 | < 0.1 s | 0 |
| | build (model brain) | 05:00:32.3 → 05:01:24.6 | 52.3 s | 1 (52.3 s) |
| | checks | 05:01:24.6 | < 0.1 s | 0 |
| | publish | 05:01:24.6 → 05:01:42.5 | 17.9 s | 0 |
| | deploy | 05:01:42.5 → 05:01:43.0 | 0.5 s | 0 |
| | **total** | | **70.7 s** | **1** |

Deliveries: 299, mean 5,437 ms, max 33,905 ms, 0 model calls.

Cost: tokens were not logged. The 3 calls returned 943, 13,075 and
14,985 characters, which is about 7.3k output tokens. Using the
practice input sizes (about 0.5k tokens for discovery and 6.5k for each
build, so about 13.5k input tokens), the API-equivalent cost is about
13.5k × $5/M + 7.3k × $25/M ≈ **$0.25 for the whole run**. This is an
estimate, not a measurement. The real extra cost on the subscription was $0.
