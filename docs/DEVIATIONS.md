# Deviations

Every departure from spec, numbered, with reason. Hand edits by the owner are logged here too.

| Id | Session | Spec | Departure | Reason |
| --- | --- | --- | --- | --- |
| DEV-001 | 3.1 | REQ-204 (draft) | CI matrix runs Node 22 and 24, not 20 and 22. | STANDARD.md says the two newest long-term releases; Node 20 is past end of life. Closed in session 3.2: REQ-204 adopted with Node 22 and 24. |
| DEV-002 | 3.2 | STANDARD.md R1 | The trace is `scripts/trace.ts`, run by Node, not `scripts/trace.py`. | The repository is TypeScript. Node 22 and 24 run the script directly, so the test job needs no Python. Spec section 2 names `trace.ts`. |
| DEV-003 | 3.2 | STANDARD.md R1 | Until release the trace fails only on an untested MUST that is not in `scripts/trace-pending.json`. | No feature code exists yet, so every MUST is untested. The list may only shrink: the trace fails when a pending id gains a test. The release check requires it empty (spec section 2). |
