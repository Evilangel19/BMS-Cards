# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

Beta 36: pilots with different versions in one squadron (approved 2026-12-25). Then beta 37: no generic "kt" where the pilot must know KTAS or KCAS (HARM Launch speed, TASMO, A-A).

## Cause and decisions

`core/squadsync.js`: each part of the ROE / SOP has its own date (`roeTs`); an older program never empties one. The version travels in `me()` and in the roster row (`v`; '' = silent).

## Results

Beta 35 with a real 1.3.0: the pilot with the new version loses the rules (tools/sqversion-test.py). With the correction it keeps them.

## Done

Code, tests/run-squadsync.mjs, tools/sqversion-test.py, text of the ATO.

## Next step

Beta 36: squadron-test, squadron-scale-test, roesop-test, briefing-test, documents, publish. Then beta 37.
