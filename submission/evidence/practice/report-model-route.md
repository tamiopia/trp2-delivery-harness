| Order | Stage | Route | ms | Model calls | Tokens in/out | USD (API equiv.) |
|---|---|---|---|---|---|---|
| ord-exam-1797746443556 | discovery | core questions + model questions | 11054 | 1 | 519/386 | $0.0122 |
| ord-exam-1797746443556 | build | model brain | 96671 | 1 | 6809/7159 | $0.2130 |
| ord-exam-1797746443556 | checks | model brain rejected, learned-desk rebuilt and gated | 25 | 0 | 0/0 | $0.0000 |
| ord-exam-1797746443556 | publish | local git only | 779 | 0 | 0/0 | $0.0000 |
| ord-exam-1797746443556 | deploy | mark_build_complete | 11 | 0 | 0/0 | $0.0000 |
| **ord-exam-1797746443556 total** | | adds up | 108545 | 2 | 7328/7545 | $0.2253 |
| ord-contract | discovery | core questions + model questions | 11030 | 1 | 519/382 | $0.0121 |
| ord-contract | build | model brain | 98457 | 1 | 6499/7133 | $0.2108 |
| ord-contract | checks | model brain rejected, learned-desk rebuilt and gated | 25 | 0 | 0/0 | $0.0000 |
| ord-contract | publish | local git only | 633 | 0 | 0/0 | $0.0000 |
| ord-contract | deploy | mark_build_complete | 8 | 0 | 0/0 | $0.0000 |
| **ord-contract total** | | adds up | 110158 | 2 | 7018/7515 | $0.2230 |
| ord-change-1797746561446 | discovery | core questions only | 8 | 0 | 0/0 | $0.0000 |
| ord-change-1797746561446 | build | model brain | 85297 | 1 | 6424/7971 | $0.2314 |
| ord-change-1797746561446 | checks | model brain rejected, learned-desk rebuilt and gated | 8 | 0 | 0/0 | $0.0000 |
| ord-change-1797746561446 | publish | local git only | 542 | 0 | 0/0 | $0.0000 |
| ord-change-1797746561446 | deploy | report_change_live | 9 | 0 | 0/0 | $0.0000 |
| **ord-change-1797746561446 total** | | adds up | 85868 | 1 | 6424/7971 | $0.2314 |

| Deliveries by version (route) | Count | Total ms | Mean ms | Model calls | Money decided |
|---|---|---|---|---|---|
| 1.0.0 (desk) | 1 | 56 | 56 | 0 | $172.00 |
| 1.0.0 (learned-desk) | 18 | 357 | 20 | 0 | $110.00 |

Products: 2. Orders: 3. Order totals that do not add up: 0.
