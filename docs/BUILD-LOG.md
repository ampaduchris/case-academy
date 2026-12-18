# Build log

Append-only. Read first, written last. One row per session.

| Date | Session | Model | Effort (source) | Minutes | Tiers passed | NOT VERIFIED | PR |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-12-17 | 3.1 | Sonnet 5.5 | medium (app session record) | 6 (timer hook start 19:09:01Z to 19:15Z by the machine clock) | V1-V3, V5, V6 PASS; V4 NOT VERIFIED (CI green on Node 22 and 24) | 3 | https://github.com/ampaduchris/case-academy/pull/1 |
| 2026-12-17 | 3.2 | Opus 5.5 | high (app session record) | 9 (timer hook start 19:25:25Z to 19:34Z by the machine clock) | V1-V6 PASS (CI on Node 22 and 24) | 5 | https://github.com/ampaduchris/case-academy/pull/3 (adopted draft: Fable 5.2, 15 Nov 2026) |
| 2026-12-17 | 3.3 | Sonnet 5.5 | high (app session record) | 45 for the first run (19:40:57Z to about 20:26Z); the retry after review is not separately timed, the machine clock shows under 5 more (timer start 20:25:21Z) | V1, V2, V3, V4, V5, V6 PASS after the independent review on Opus 5.5 / high (V2: hold-out 94.5% in band, mean -0.055, largest miss 1, result seen, DEV-015; V4: CI green on Node 22 and 24 at head 0b017dd, DEV-016) | 4 | https://github.com/ampaduchris/case-academy/pull/4 (checkpoint, draft) |
| 2026-12-17 | 3.4 | Sonnet 5.5 | medium (app session record) | 11 (timer hook start 20:43:55Z to about 20:55Z by the machine clock) | V1-V6 PASS (CI on Node 22 and 24 green, linked in the PR) | 4 | https://github.com/ampaduchris/case-academy/pull/5 |
| 2026-12-17 | 3.5 | Sonnet 5.5 | medium (app session record) | 18 (timer hook start 21:03:40Z to about 21:21Z by the machine clock) | V1-V6 PASS (CI on Node 22 and 24 green, linked in the PR) | 6 | https://github.com/ampaduchris/case-academy/pull/6 |
| 2026-12-17 | 3.6 | Sonnet 5.5 | medium (app session record) | 11 (timer hook start 21:27:36Z to about 21:39Z by the machine clock) | V1-V6 PASS (CI on Node 22 and 24 linked in the PR) | 5 | https://github.com/ampaduchris/case-academy/pull/7 |
| 2026-12-17 | 3.7 | Opus 5.5 | medium (app session record) | 13 (timer hook start 21:46:04Z to about 21:59Z by the machine clock) | V1-V6 PASS (CI on Node 22 and 24 linked in the PR) | 3 | https://github.com/ampaduchris/case-academy/pull/8 |
| 2026-12-18 | 3.7b | Sonnet 5.5 | medium (app session record) | 10 (timer hook start 23:57:43Z on 17 Dec to about 00:07Z by the machine clock) | V1-V6 PASS (CI on Node 22 and 24 linked in the PR; the first run failed on e2e flow 10, fixed in the third commit) | 3 | https://github.com/ampaduchris/case-academy/pull/9 |
| 2026-12-18 | 3.8 | Opus 5.5 (cases) then Sonnet 5.5 (build) | xhigh then medium (app session record, both halves) | 25 (Opus half from timer start 00:43:46Z, Sonnet half from 00:57:52Z, to about 01:08Z by the machine clock) | V1-V6 PASS (CI on Node 22 and 24 linked in the PR) | 3 | https://github.com/ampaduchris/case-academy/pull/10 |
| 2026-12-18 | 3.8b | Sonnet 5.5 | medium (app session record) | 4 (timer hook start 01:28:42Z to about 01:32Z by the machine clock) | V1-V6 PASS (CI on Node 22 and 24 linked in the PR) | 1 | https://github.com/ampaduchris/case-academy/pull/11 |
