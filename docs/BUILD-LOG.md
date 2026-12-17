# Build log

Append-only. Read first, written last. One row per session.

| Date | Session | Model | Effort (source) | Minutes | Tiers passed | NOT VERIFIED | PR |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-12-17 | 3.1 | Sonnet 5.5 | medium (app session record) | 6 (timer hook start 19:09:01Z to 19:15Z by the machine clock) | V1-V3, V5, V6 PASS; V4 NOT VERIFIED (CI green on Node 22 and 24) | 3 | https://github.com/ampaduchris/case-academy/pull/1 |
| 2026-12-17 | 3.2 | Opus 5.5 | high (app session record) | 9 (timer hook start 19:25:25Z to 19:34Z by the machine clock) | V1-V6 PASS (CI on Node 22 and 24) | 5 | https://github.com/ampaduchris/case-academy/pull/3 (adopted draft: Fable 5.2, 15 Nov 2026) |
| 2026-12-17 | 3.3 | Sonnet 5.5 | high (app session record) | 45 for the first run (19:40:57Z to about 20:26Z); the retry after review is not separately timed, the machine clock shows under 5 more (timer start 20:25:21Z) | V1, V3, V5, V6 PASS; V2 FAIL (hold-out REQ-102, largest miss 2, result seen); V4 FAIL on the first head (CI on the retry head pending) | 4 | https://github.com/ampaduchris/case-academy/pull/4 (checkpoint, draft) |
