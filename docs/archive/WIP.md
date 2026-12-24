# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

The full suite on 1.5.0-beta.30 and the correction of the faults that it finds (the last full suite was on beta.18; after it only the tests of the pages touched). It is also the trial of this way of working: a stop at any point must cost one block at most. No new function.

## Cause and decisions

- The 70 browser tests go in four blocks. After each block the result is written here and pushed.
  1. `map weapons squadron dtcpage kneeboard perf missiles`
  2. `aar agrules animations ato briefing busy bvrpage card cardaudit cardlook cas config csp datacardpick dca dead docs edit folder import int`
  3. `kneeboard-desktop l16 loadout mapcache mapoffs mapspeed mav mission missions motion msa notes objects oca okb pilotmenu qra remember roeag roesop satprovider`
  4. `sead seat seatdtc settings sitlines skypic smartcard squadron-scale tacref tasmo te terrain terrclear terrmax tgtpage theater tour training weather wez wpgroups`
- Command: `python3 tools/run-all.py -j 2 <names of the block>` (files of the project prepared by `tools/real/setup.py`).

## Results

- `npm run check`: 83 passed, 1 skipped, 0 failed

## Done

- the list of the blocks

## Next step

- run block 1
