# Reasoning audit

One entry per real-world figure (anchor) in the content. Each entry says why the source was chosen, how the figure is used, how it was read, and what it does not cover. The anchors themselves, with the quoted sentence and the access date, are in `content/SOURCES.md`.

Written in session 3.7 on 17 Dec 2026 by Claude Opus 5.5. Each page was fetched live on that date and the quoted sentence copied from the fetched text. No figure was taken from memory.

## Scope

- Cases and chart sets use invented clients and invented data. Every such figure is an input marked `assumption`, or a chart marked `assumption: true`. None is presented as a fact about the world.
- Estimations use anchors for the base population (people, households, births, cars, pupils) and assumptions for behaviour (how often, how many each). The assumptions are the candidate's to question; the lint shows them as assumptions.
- The lint (`scripts/lint-numbers.ts`) checks that every anchored input equals its anchor value within 0.5%, and that no estimation uses one anchor in both its tree and its check (REQ-179).

## Entries

### A-001 UK population, mid-2023: 68,265,209

- Source: Office for National Statistics (ONS) mid-year population estimates, the release for mid-2023. A later release exists; mid-2023 was chosen because it matches the household figures of A-002 and A-003, which are for 2023.
- Used in: `e-toothbrush-heads` (tree), `e-fuel-stations` (check), `e-kettles` (check).
- Read: the exact figure is given in brackets in the quoted sentence.
- Does not cover: people who are not usually resident, such as visitors. Not a concern at the precision of an estimation.

### A-002 UK households, 2023: 28.4 million

- Source: ONS Families and households in the UK: 2023.
- Used in: `c-cleaning-app` (market size), `e-kettles` (tree), `e-toothbrush-heads` (check).
- Read: the bulletin rounds to 0.1 million. The content uses 28,400,000; the true figure lies within 0.2% of it.
- Does not cover: people in communal establishments such as care homes and halls of residence.

### A-003 Average household size, UK, 2023: 2.36

- Source: the same ONS bulletin as A-002.
- Used in: `e-town-bread` (tree), to turn a town's people into households. The town and its population are invented.
- Read: as quoted. 68.3 million people over 28.4 million households is 2.40; the bulletin's 2.36 counts household residents only, which likely explains the gap. The content uses the published 2.36.
- Does not cover: variation between towns. A university town or a retirement town would differ.

### A-004 Live births, England and Wales, 2023: 591,072

- Source: ONS Births in England and Wales: 2023.
- Used in: `e-nappies` (tree), `e-school-shoes` (check, as the size of one year group).
- Read: the fetched sentence continues with a comparison with 2022; only its first part is quoted.
- Does not cover: Scotland and Northern Ireland. Both items are scoped to England and Wales, or to England with a stated share of births in England (an assumption of 0.94).

### A-005 Licensed cars, UK, end of 2024: 33,967 thousand

- Source: Department for Transport (DfT) Vehicle licensing statistics, United Kingdom: 2024.
- Used in: `e-mot-tests` (tree), `e-fuel-stations` (tree).
- Read: no sentence states the car total. The figure is the "Cars" row of Table 3 in the release, in thousands. The headline sentence of the release gives 41.7 million licensed vehicles of all kinds, which is not used.
- Does not cover: the age of the cars. The share of cars old enough to need an MOT test (0.85) is an assumption.

### A-006 Pupils in schools in England, January 2026: 8,920,227

- Source: Department for Education (DfE) Schools, pupils and their characteristics, academic year 2025/26.
- Used in: `e-school-shoes` (tree).
- Read: the quoted sentence says "just over 8.9 million"; the exact count is the page's headline figure for pupils of all ages. It includes independent schools, which matches the item's scope.
- Does not cover: pupils outside England.

## Not checked

- Each quote was read twice on 17 Dec 2026: once by a page fetch, then by a plain download of each page and an exact text match of the quote (for A-005, the table cell "Cars" with 33,967; for A-006, also the count 8,920,227). All seven matched.
- No anchor was checked against a second source.
- Later releases of A-001 to A-004 exist. They were not read, so how far the figures have moved is not known.
