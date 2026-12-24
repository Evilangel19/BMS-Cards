# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

1. Map > Filters > Display (all but MSA and Enemy radar coverage): the drawings must be easy to read on the light maps with the BMS colours (user, 2026-12-24: "some are not very readable"). Before / after pictures for the user before it goes to `dev`.
2. Then the full browser suite (70 tests, on beta.31 with the correction of point 1), in four blocks; the result of each block is written here.

## Cause and decisions

- The blocks of the suite (`python3 tools/run-all.py -j 2 <names>`):
  1. `map weapons squadron dtcpage kneeboard perf missiles`
  2. `aar agrules animations ato briefing busy bvrpage card cardaudit cardlook cas config csp datacardpick dca dead docs edit folder import int`
  3. `kneeboard-desktop l16 loadout mapcache mapoffs mapspeed mav mission missions motion msa notes objects oca okb pilotmenu qra remember roeag roesop satprovider`
  4. `sead seat seatdtc settings sitlines skypic smartcard squadron-scale tacref tasmo te terrain terrclear terrmax tgtpage theater tour training weather wez wpgroups`

## Results

none

## Done

none

## Next step

- pictures of each Display filter on the light maps (real flights, `tools/real/realdesk.py`), before any change
