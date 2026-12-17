# case-academy: rules for an agent in this repo

- `docs/spec.md` is the sole authority once adopted. Prompts never override it. If the spec and a request disagree, stop and say so.
- Name every test with the requirement ids it proves in square brackets, for example `test('[REQ-012] ...')`.
- Make no design decision. Take tokens, type and components from the design reference the session names. If something is missing, stop and ask.
- Never copy text, data, names or code from the private source apps. All content is original (REQ-185, REQ-189).
- CI never calls a model and the test job uses no secret. The visitor's model key stays in the browser.
- Run from the lockfile: `npm ci`, then `npm run check`, `npm test`, `npm run build`.
- One session, one pull request. Open it as a draft. Never merge or approve.
- Append one row to `docs/BUILD-LOG.md` per session. Log every departure from the spec in `docs/DEVIATIONS.md`.
- British English. Short declarative sentences. No em dashes.
