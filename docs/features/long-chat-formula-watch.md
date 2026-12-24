# Long-chat formula watch

Guards the facts behind the planned long-chat light (not built yet): estimated
tokens = characters / 3.5, plus 1,500 per image; yellow from 100K, red from 200K.

## What it checks

`scripts/check-formula-sources.mjs` reads two official Claude help pages
(context window sizes, usage and length limits) and compares them with
`docs/formula-sources.json`: the context window sizes mentioned and a few key
sentences (automatic compaction, history preserved). A GitHub Action
(`.github/workflows/formula-watch.yml`) runs it every Monday and on demand.

## Results

| Exit | Meaning | What the Action does |
| --- | --- | --- |
| 0 | Nothing changed | Passes |
| 1 | The pages changed | Fails and opens an issue "official pages changed" |
| 2 | A page could not be read (network, HTTP error, no article text) | Fails and opens an issue "could not be read" |

The two failure kinds are kept apart on purpose: exit 2 says nothing about the
facts, only that the check did not run.

## What is automatic and what is not

Only the snapshot of window sizes can be refreshed by the script
(`node scripts/check-formula-sources.mjs --update`). The 3.5 characters per
token, the 1,500 per image and the 100K/200K thresholds are our own choices, so
a person must decide whether a change affects them.

## Not covered

Changes inside claude.ai itself (a different internal API or page structure).
That needs a signed-in session, which must never be stored in the repo. Options:
the e2e tests against local copies of the sites (`e2e/sites.ts`), refreshed by
hand, or a check that runs in the extension on the user's own machine and turns
the light gray when it cannot read a value.
