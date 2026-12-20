# Releases

## Real graded run `01a291c1-b44a-7678-b5fa-d61739bbcd0d` (Larkspur Pantry)

App repo: https://github.com/tamiopia/client-prod-larkspur-order-1

| Version | Order | Ledger `build` row: `product_commit` | Commit on GitHub (reconciled) | Ledger `release` row: `commit_sha` |
|---|---|---|---|---|
| 1.0.0 | `larkspur-order-1` | `f5e0a1c0476c…` at 04:43:45 | `225c55f07b81…` "build: Larkspur Pantry 1.0.0" at 04:43:41 | `9e77ad22d62c…` (harness commit) |
| 1.1.0 | `larkspur-change-1` | `e3241081ae4b…` at 05:01:42 | `794e5931f5b6…` "change: Larkspur Pantry 1.1.0" at 05:01:36 | `9e77ad22d62c…` (harness commit) |

Sources: `evidence/real-run/ledger.jsonl` (rows `build` and `release`) and
`evidence/real-run/client-repo-commits.txt` (from the GitHub API).

### How the commits were matched

The SHAs do not match, so the commits were matched by time and message.
Each GitHub commit was pushed 4–6 s before its ledger `build` row. Its
message names the same client and version.

### Why they did not match (fixed in 1.6.0)

- Harness 1.5.0 made a local commit and read its SHA. Then it deleted
  the folder, cloned the remote, and committed again. The second commit
  was the one pushed, so the ledger kept the SHA of a commit that was never pushed.
- The `release` row and `mark_build_complete` used the harness commit
  (`RELEASE_COMMIT` / `git rev-parse HEAD` of the harness), not the app commit.
- The 1.5.0 commit messages had no order ID or run ID.

In 1.6.0 (`harness/server.mjs`, `publishProductRepo`), the harness clones
first, commits once, and pushes that commit. It then reads the SHA of that
same commit. The `release` row has `repo_url` and `commit_sha` of the
**app** commit, `issue_url`, `run_id`, `gate`, and, in separate fields,
`harness_repo` and `harness_commit`. Release v1.1.0 of the practice run in
`TRACE.md` shows this working.

## Practice releases with harness 1.6.0

App repo: https://github.com/tamiopia/client-prod-ord-exam-1797748060776

| Version | Order | Issue | Commit (ledger `build` = `release` = GitHub) | Gate |
|---|---|---|---|---|
| 1.0.0 | `ord-exam-1797748060776` | #1, closed by the commit | `86462138227b2e29d30cc03f311027c1fcf2571d` | 3 of 3 |
| 1.1.0 | `ord-change-1797748113734` | #2, closed by the commit | `943794b42599fc0c598c790ee9f889160835f037` | 3 of 3 |

Source: `evidence/practice/ledger-github-trace.jsonl`. This is a practice
world (Halden Trail), run `run-exam`. It is not a graded run.
